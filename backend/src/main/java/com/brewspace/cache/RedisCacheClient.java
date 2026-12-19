package com.brewspace.cache;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Lightweight RESP2 TCP Redis client with zero external dependencies and automatic
 * circuit-breaker fallback to PostgreSQL when no Redis instance is reachable.
 */
@Component
public class RedisCacheClient {
    public record Status(
        String provider,
        String endpoint,
        boolean connected,
        String mode,
        int ttlSeconds,
        long catalogVersion
    ) {}

    private static final String CATALOG_VERSION_KEY = "brewspace:catalog:ver";
    private static final long COOLDOWN_MS = 4000L;

    private final String host;
    private final int port;
    private final int ttlSeconds;
    private final boolean enabled;
    private final AtomicLong retryAfterEpochMs = new AtomicLong(0L);
    private final AtomicLong localVersionFallback = new AtomicLong(1L);

    public RedisCacheClient(
        @Value("${brewspace.redis.host:127.0.0.1}") String host,
        @Value("${brewspace.redis.port:6379}") int port,
        @Value("${brewspace.redis.ttl-seconds:120}") int ttlSeconds,
        @Value("${brewspace.redis.enabled:true}") boolean enabled
    ) {
        this.host = host == null || host.isBlank() ? "127.0.0.1" : host.strip();
        this.port = port > 0 ? port : 6379;
        this.ttlSeconds = ttlSeconds > 0 ? ttlSeconds : 120;
        this.enabled = enabled;
    }

    public int ttlSeconds() {
        return ttlSeconds;
    }

    public boolean ping() {
        if (!enabled) return false;
        try {
            Object reply = execute(false, "PING");
            retryAfterEpochMs.set(0L);
            return "PONG".equalsIgnoreCase(String.valueOf(reply));
        } catch (IOException ex) {
            markFailure();
            return false;
        }
    }

    public String get(String key) {
        if (!shouldAttempt()) return null;
        try {
            Object reply = execute(true, "GET", key);
            return reply instanceof String s ? s : null;
        } catch (IOException ex) {
            markFailure();
            return null;
        }
    }

    public boolean setEx(String key, int seconds, String value) {
        if (!shouldAttempt() || value == null) return false;
        int ttl = seconds > 0 ? seconds : ttlSeconds;
        try {
            Object reply = execute(true, "SETEX", key, Integer.toString(ttl), value);
            return "OK".equalsIgnoreCase(String.valueOf(reply));
        } catch (IOException ex) {
            markFailure();
            return false;
        }
    }

    public long incr(String key) {
        if (!shouldAttempt()) return -1L;
        try {
            Object reply = execute(true, "INCR", key);
            return reply instanceof Long n ? n : -1L;
        } catch (IOException ex) {
            markFailure();
            return -1L;
        }
    }

    public long catalogVersion() {
        String raw = get(CATALOG_VERSION_KEY);
        if (raw != null) {
            try {
                return Math.max(1L, Long.parseLong(raw.strip()));
            } catch (NumberFormatException ignored) {
                // ignore malformed version key
            }
        }
        return localVersionFallback.get();
    }

    public void bumpCatalogVersion() {
        localVersionFallback.incrementAndGet();
        incr(CATALOG_VERSION_KEY);
    }

    public Status status() {
        boolean ok = ping();
        long ver = ok ? catalogVersion() : localVersionFallback.get();
        return new Status(
            "REDIS",
            host + ":" + port,
            ok,
            ok ? "REDIS_ACTIVE" : "POSTGRES_DIRECT_FALLBACK",
            ttlSeconds,
            ver
        );
    }

    private boolean shouldAttempt() {
        return enabled && System.currentTimeMillis() >= retryAfterEpochMs.get();
    }

    private void markFailure() {
        retryAfterEpochMs.set(System.currentTimeMillis() + COOLDOWN_MS);
    }

    private Object execute(boolean respectCooldown, String... args) throws IOException {
        if (!enabled) throw new IOException("Redis disabled");
        if (respectCooldown && System.currentTimeMillis() < retryAfterEpochMs.get()) {
            throw new IOException("Redis in cooldown");
        }
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), 220);
            socket.setSoTimeout(320);
            try (
                OutputStream out = new BufferedOutputStream(socket.getOutputStream());
                InputStream in = new BufferedInputStream(socket.getInputStream())
            ) {
                writeCommand(out, args);
                out.flush();
                return readReply(in);
            }
        }
    }

    private static void writeCommand(OutputStream out, String... args) throws IOException {
        out.write(("*" + args.length + "\r\n").getBytes(StandardCharsets.UTF_8));
        for (String arg : args) {
            byte[] bytes = arg.getBytes(StandardCharsets.UTF_8);
            out.write(("$" + bytes.length + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(bytes);
            out.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }
    }

    private static Object readReply(InputStream in) throws IOException {
        int prefix = in.read();
        if (prefix < 0) throw new IOException("Unexpected EOF from Redis");
        String line = readLine(in);
        return switch ((char) prefix) {
            case '+' -> line;
            case '-' -> throw new IOException("Redis error: " + line);
            case ':' -> Long.parseLong(line);
            case '$' -> {
                int len = Integer.parseInt(line);
                if (len < 0) yield null;
                byte[] buf = in.readNBytes(len);
                if (buf.length < len) throw new IOException("Truncated bulk string");
                // consume trailing CRLF
                if (in.read() != '\r' || in.read() != '\n') {
                    throw new IOException("Invalid bulk string terminator");
                }
                yield new String(buf, StandardCharsets.UTF_8);
            }
            default -> throw new IOException("Unsupported RESP prefix: " + (char) prefix);
        };
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream(64);
        while (true) {
            int b = in.read();
            if (b < 0) throw new IOException("Unexpected EOF reading line");
            if (b == '\r') {
                int next = in.read();
                if (next == '\n') break;
                buffer.write(b);
                if (next >= 0) buffer.write(next);
            } else {
                buffer.write(b);
            }
        }
        return buffer.toString(StandardCharsets.UTF_8);
    }
}
