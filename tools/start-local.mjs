import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer as createSocket } from 'node:net';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from '../frontend/node_modules/vite/dist/node/index.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = resolve(process.env.BREWSHOP_DATA_DIR || join(root, '.brewshop-data'));
const db = join(data, 'postgres');
const passwordFile = join(data, 'postgres-password');
const pgBin = process.env.BREWSHOP_PG_BIN || 'C:/Program Files/PostgreSQL/16/bin';
const webPort = Number(process.env.BREWSHOP_WEB_PORT || '5175');
const host = '127.0.0.1';
const jar = join(root, 'backend', 'target', 'backend-0.1.0-SNAPSHOT.jar');

function postgres(command, ...args) {
  execFileSync(join(pgBin, command + '.exe'), args, { stdio: 'inherit', windowsHide: true });
}

async function availablePort() {
  const socket = createSocket().listen(0, host);
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function waitForApi(apiPort, backendResult) {
  for (let attempt = 0; attempt < 120 && !backendResult.done; attempt++) {
    const response = await fetch(`http://${host}:${apiPort}/api/v1/categories`, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (response?.ok) return;
    await delay(500);
  }
  throw new Error('Brewshop API failed to start. Check the Spring Boot output above.');
}

async function main() {
  if (!existsSync(jar)) throw new Error('Backend JAR is missing. Build it from backend with mvnw.cmd package.');
  if (!existsSync(join(pgBin, 'pg_ctl.exe'))) {
    throw new Error('PostgreSQL was not found. Set BREWSHOP_PG_BIN to its bin directory.');
  }

  const input = createInterface({ input: process.stdin });
  let stopRequested = false;
  let signalStop;
  const stopped = new Promise(resolve => { signalStop = resolve; });
  function stop() {
    stopRequested = true;
    signalStop();
  }
  input.on('line', line => { if (line.trim().toLowerCase() === 'q') stop(); });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  let databaseStarted = false;
  let backend;
  let backendExit;
  let web;
  try {
    mkdirSync(data, { recursive: true });
    if (!existsSync(join(db, 'PG_VERSION'))) {
      if (!existsSync(passwordFile)) {
        writeFileSync(passwordFile, randomBytes(24).toString('hex') + '\n', { flag: 'wx', mode: 0o600 });
      }
      postgres('initdb', '-D', db, '-U', 'postgres', '-A', 'scram-sha-256',
        '--pwfile=' + passwordFile, '-E', 'UTF8', '--no-locale');
    }
    const password = readFileSync(passwordFile, 'utf8').trim();
    const dbPort = await availablePort();
    postgres('pg_ctl', '-D', db, '-l', join(data, 'postgres.log'), '-o', `-h ${host} -p ${dbPort}`, '-w', 'start');
    databaseStarted = true;

    const apiPort = await availablePort();
    backend = spawn('java', ['-jar', jar, '--server.address=' + host, '--server.port=' + apiPort,
      '--brewspace.redis.enabled=false', '--brewspace.upload.dir=' + join(data, 'uploads')], {
      cwd: root,
      stdio: ['ignore', 'inherit', 'inherit'],
      windowsHide: true,
      env: {
        ...process.env,
        SPRING_DATASOURCE_URL: `jdbc:postgresql://${host}:${dbPort}/postgres`,
        SPRING_DATASOURCE_USERNAME: 'postgres',
        SPRING_DATASOURCE_PASSWORD: password,
      },
    });
    const backendResult = { done: false };
    backendExit = new Promise(resolve => {
      backend.once('error', error => {
        console.error(error.message);
        backendResult.done = true;
        resolve();
      });
      backend.once('exit', () => {
        backendResult.done = true;
        resolve();
      });
    });

    await Promise.race([stopped, waitForApi(apiPort, backendResult)]);
    if (stopRequested) return;
    web = await createServer({
      root: join(root, 'frontend'),
      server: {
        host,
        port: webPort,
        strictPort: false,
        proxy: { '/api': { target: `http://${host}:${apiPort}`, changeOrigin: true } },
      },
    });
    await web.listen();
    const address = web.httpServer.address();
    console.log(`Brewshop ready at http://${host}:${address.port} (type q then Enter to stop)`);
    await Promise.race([stopped, backendExit]);
    if (!stopRequested) throw new Error('Brewshop API stopped unexpectedly.');
  } finally {
    input.close();
    process.stdin.destroy();
    try {
      await web?.close();
    } finally {
      try {
        if (backend?.pid && backend.exitCode === null && backend.signalCode === null) backend.kill();
        await backendExit;
      } finally {
        if (databaseStarted) postgres('pg_ctl', '-D', db, '-m', 'fast', '-w', 'stop');
        process.off('SIGINT', stop);
        process.off('SIGTERM', stop);
      }
    }
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
