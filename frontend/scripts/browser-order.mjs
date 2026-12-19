import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { checkTeaCart, checkPaidOrder } from './verify-tea-order.mjs';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const http = Number(process.env.BREW_PORT);
if (!http || !process.env.BREW_FIXTURE) throw Error('Run via tests/api/isolated.mjs --browser');
process.chdir('frontend');
const vite = await createServer({server:{host:'127.0.0.1',port:0,proxy:{'/api':{target:'http://127.0.0.1:'+http}}}});
await vite.listen();
const origin='http://127.0.0.1:'+vite.httpServer.address().port;
const browsers=[]; let inspect;
let stage='open browser';
async function until(check) {
  for(let i=0;i<120;i++){const value=await check();if(value)return value;await sleep(150);}
  if(inspect) console.log(await inspect("document.body.innerText.slice(-1800)")); throw Error('Timed out at '+stage);
}
async function openBrowser(email){
  const profile=mkdtempSync(join(tmpdir(),'brew-ui-'));
  const browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
  browsers.push(browser);
  const port=await until(()=>{try{return readFileSync(join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0]}catch{return false}});
  const page=await until(async()=> (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
  let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};
  const call=(method,params)=>new Promise(resolve=>{pending.set(++id,resolve);ws.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true})).result?.result?.value;
  const mobile = email === 'fixture@example.test';
  await call('Emulation.setDeviceMetricsOverride', {
    width:mobile ? 390 : 1440, height:mobile ? 844 : 960, deviceScaleFactor:1, mobile
  });
  inspect=evaluate; const go=path=>call('Page.navigate',{url:origin+path});
  const click=expr=>until(()=>evaluate('(()=>{const el=('+expr+');if(!el||el.disabled)return false;el.click();return true})()'));
  const button=text=>click("[...document.querySelectorAll('button')].find(b=>b.textContent.includes("+JSON.stringify(text)+"))");
  await go('/login');
  await until(()=>evaluate("!!document.querySelector('#login-email')"));
  for(const [selector,value] of [['#login-email',email],['#login-password',process.env.BREW_FIXTURE]]){
    await evaluate('document.querySelector('+JSON.stringify(selector)+').focus()');
    await call('Input.insertText',{text:value});
  }
  await click("document.querySelector('button[type=submit]')");
  await until(()=>evaluate("location.pathname !== '/login'"));
  const checkWidth = async () => {
    if(!await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')) {
      throw Error('Horizontal overflow at '+stage);
    }
  };
  return {go,click,button,evaluate,checkWidth};
}
try{
  const customer=await openBrowser('fixture@example.test');
  stage='select Thai iced tea';await customer.click("[...document.querySelectorAll('a[href^=\"/menu/\"]')].find(a=>(a.textContent+' '+a.getAttribute('aria-label')).includes('ชาไทยเย็น'))");
  stage='choose large size and 25% sweetness';await customer.button('650');await customer.button('25%');await customer.checkWidth();
  await customer.button('เพิ่มลงตะกร้า');await customer.click("document.querySelector('[role=status] a[href=\"/cart\"]')");
  stage='quantity';await customer.click("document.querySelector('button[aria-label^=\"เพิ่มจำนวน\"]')");
  await until(()=>customer.evaluate("document.querySelector('[aria-label^=\"จำนวน \"]')?.textContent.trim()==='2'"));
  const expected = checkTeaCart();
  await customer.checkWidth();
  stage='checkout';await customer.button('ไปหน้าชำระเงิน');await customer.click("document.querySelector('button[type=submit]')");
  const path=await until(()=>customer.evaluate("location.pathname.startsWith('/orders/') && location.pathname"));
  console.log('PASS customer checkout',path);
  stage='staff login';const staff=await openBrowser('barista@example.test');
  await until(()=>staff.evaluate('!!document.querySelector('+JSON.stringify('a[href="'+path+'"]')+')'));
  await staff.checkWidth();
  for(const [action,status] of [['เริ่มจัดเตรียม','กำลังเตรียมเครื่องดื่ม'],['พร้อมรับแล้ว','พร้อมรับที่เคาน์เตอร์'],['ส่งมอบสำเร็จ','รับสินค้าสำเร็จ']]){
    stage=status;await staff.button(action);await sleep(450);await customer.evaluate('history.pushState({},'+JSON.stringify('')+','+JSON.stringify('/menu')+');dispatchEvent(new PopStateEvent('+JSON.stringify('popstate')+'))');await sleep(180);await customer.evaluate('history.back()');
    await until(()=>customer.evaluate("document.querySelector('main .brew-badge')?.textContent.includes("+JSON.stringify(status)+") || [...document.querySelectorAll('.brew-badge')].some(b=>b.textContent.includes("+JSON.stringify(status)+"))"));
    console.log('PASS customer sees',status);
  }
  stage='customer access denial';await customer.evaluate("history.pushState({},'', '/staff');dispatchEvent(new PopStateEvent('popstate'))");await until(()=>customer.evaluate("document.body.innerText.includes('ไม่มีสิทธิ์เข้าถึง')"));
  console.log('PASS customer denied staff queue');
  checkPaidOrder(path, expected);
}finally{for(const b of browsers)b.kill();await vite.close()}


