package com.brewspace.cache;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RedisCacheClientTest {

    @Test
    void fallsBackGracefullyWhenRedisIsOffline() {
        RedisCacheClient client = new RedisCacheClient("127.0.0.1", 1, 60, true);
        assertFalse(client.ping());
        assertNull(client.get("missing"));
        RedisCacheClient.Status status = client.status();
        assertFalse(status.connected());
        assertEquals("POSTGRES_DIRECT_FALLBACK", status.mode());
    }

    @Test
    void speaksResp2OverTcpForPingGetSetExAndCatalogVersionBump() throws Exception {
        Map<String, String> store = new ConcurrentHashMap<>();
        AtomicLong counter = new AtomicLong(1L);

        try (ServerSocket server = new ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"))) {
            Thread worker = new Thread(() -> {
                while (!server.isClosed()) {
                    try (Socket conn = server.accept()) {
                        BufferedReader in = new BufferedReader(
                            new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8)
                        );
                        OutputStream out = conn.getOutputStream();
                        String header = in.readLine();
                        if (header == null || !header.startsWith("*")) continue;
                        int argc = Integer.parseInt(header.substring(1));
                        String[] args = new String[argc];
                        for (int i = 0; i < argc; i++) {
                            in.readLine(); // $len
                            args[i] = in.readLine();
                        }
                        String cmd = args[0].toUpperCase();
                        switch (cmd) {
                            case "PING" -> out.write("+PONG\r\n".getBytes(StandardCharsets.UTF_8));
                            case "SETEX" -> {
                                store.put(args[1], args[3]);
                                out.write("+OK\r\n".getBytes(StandardCharsets.UTF_8));
                            }
                            case "GET" -> {
                                String val = store.get(args[1]);
                                if (val == null) {
                                    out.write("$-1\r\n".getBytes(StandardCharsets.UTF_8));
                                } else {
                                    byte[] b = val.getBytes(StandardCharsets.UTF_8);
                                    out.write(("$" + b.length + "\r\n").getBytes(StandardCharsets.UTF_8));
                                    out.write(b);
                                    out.write("\r\n".getBytes(StandardCharsets.UTF_8));
                                }
                            }
                            case "INCR" -> {
                                long next = counter.incrementAndGet();
                                store.put(args[1], Long.toString(next));
                                out.write((":" + next + "\r\n").getBytes(StandardCharsets.UTF_8));
                            }
                            default -> out.write("-ERR unknown\r\n".getBytes(StandardCharsets.UTF_8));
                        }
                        out.flush();
                    } catch (Exception ignored) {
                        break;
                    }
                }
            });
            worker.setDaemon(true);
            worker.start();

            RedisCacheClient client = new RedisCacheClient("127.0.0.1", server.getLocalPort(), 120, true);
            assertTrue(client.ping());
            assertTrue(client.setEx("brewspace:test", 120, "{\"hello\":\"ชาไทยเย็น\"}"));
            assertEquals("{\"hello\":\"ชาไทยเย็น\"}", client.get("brewspace:test"));

            client.bumpCatalogVersion();
            assertTrue(client.catalogVersion() >= 2L);
            RedisCacheClient.Status status = client.status();
            assertTrue(status.connected());
            assertEquals("REDIS_ACTIVE", status.mode());
        }
    }
}
