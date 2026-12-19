import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';

async function port() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const n = socket.address().port;
  socket.close();
  return n;
}

const dir = mkdtempSync('tests/api/pg-');
const db = await port();
const pg = (name, ...args) => execFileSync('C:/Program Files/PostgreSQL/16/bin/' + name + '.exe',
  args, { windowsHide: true, stdio: 'inherit' });
pg('initdb', '-D', dir, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-locale');
pg('pg_ctl', '-D', dir, '-l', dir + '/pg.log', '-o', '-h 127.0.0.1 -p ' + db, '-w', 'start');
let app;
try {
  const http = await port();
  const url = 'http://127.0.0.1:' + http + '/api/v1';
  app = spawn('java', ['-jar', 'backend/target/backend-0.1.0-SNAPSHOT.jar',
    '--server.address=127.0.0.1', '--server.port=' + http,
    '--spring.datasource.url=jdbc:postgresql://127.0.0.1:' + db + '/postgres',
    '--spring.datasource.username=postgres', '--spring.datasource.password=',
    '--spring.flyway.enabled=true', '--logging.level.root=ERROR'], { windowsHide: true, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 120 && app.exitCode === null; i++) {
    await delay(500);
    if ((await fetch(url + '/categories', {redirect:'error', signal:AbortSignal.timeout(3000)}).catch(()=>null))?.ok) {
      ready = true;
      break;
    }
  }
  if (!ready) throw Error('Backend startup failed');
  if (process.argv.includes('--preview')) {
    const { preview } = await import('../../frontend/node_modules/vite/dist/node/index.js');
    const server = await preview({root:'frontend',configFile:false,preview:{
      host:'127.0.0.1',port:5186,strictPort:false,
      proxy:{'/api':{target:'http://127.0.0.1:'+http,changeOrigin:true}}
    }});
    console.log('BREWSHOP_PREVIEW http://127.0.0.1:' + server.httpServer.address().port);
    await once(server.httpServer, 'close');
  } else {
  const password = randomUUID();
  const seed = await fetch(url + '/auth/register', {method:'POST', redirect:'error',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({
      email:'fixture@example.test', password, displayName:'Fixture'
    })});
  if (seed.status !== 201) throw Error('Fixture registration HTTP ' + seed.status);
  pg('psql','-X','-w','-h','127.0.0.1','-p',String(db),'-U','postgres','-v','ON_ERROR_STOP=1','-c',`
    with fixtures as (
      insert into users(email,password_hash,display_name)
      select lower(code)||'@example.test',password_hash,code from users cross join roles
      where email='fixture@example.test' and code in ('BARISTA','ADMIN','OWNER')
      returning id,display_name
    ) insert into user_roles select id,display_name from fixtures;
    insert into ingredients(name,unit) values ('fixture','g');
    insert into inventory_transactions(ingredient_id,kind,amount)
      select id,'RECEIVE',10 from ingredients where name='fixture';
    insert into recipes(variant_id) select id from product_variants;
    insert into recipe_items select r.id,i.id,2 from recipes r cross join ingredients i where i.name='fixture';
  `);
  const args = process.argv.includes('--browser') ? ['frontend/scripts/browser-order.mjs'] : ['--test','tests/api/catalog.test.mjs','tests/api/store.test.mjs'];
  const run = spawnSync(process.execPath,args,{
    stdio:'inherit',env:{...process.env,BREWSHOP_TEST_WRITES:'1',BREW_PORT:String(http),BREW_TEST_DB_PORT:String(db),BREW_FIXTURE:password}
  });
  process.exitCode = run.status ?? 1;
  }
} finally {
  if (app && app.exitCode === null) app.kill();
  pg('pg_ctl','-D',dir,'-m','fast','-w','stop');
  rmSync(dir,{recursive:true,maxRetries:3});
}

