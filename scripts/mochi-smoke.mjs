// Run against a local Vite server with Node 22 and Chrome. Only sample fixtures are used.
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
const profile=await mkdtemp(tmpdir()+'/mochi-');
const chrome=spawn('google-chrome',['--headless','--disable-gpu','--remote-debugging-port=9222','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
try {
 let page;
 for(let i=0;i<60&&!page;i++){
  await delay(300);
  try {page=(await (await fetch('http://127.0.0.1:9222/json/list')).json()).find(x=>x.type==='page')}catch{}
 }
 if(!page)throw Error('No Chrome page');
 const ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise(resolve=>ws.onopen=resolve);
 let id=0, listeners=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);listeners.get(m.id)?.(m);listeners.delete(m.id)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{
  listeners.set(++id,m=>m.error?reject(Error(m.error.message)):resolve(m.result));
  ws.send(JSON.stringify({id,method,params}));
 });
 const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result?.value;
 let failed=0, tested=0;
 for(const [width,height,lang] of [[360,740,'tr'],[390,844,'en'],[360,740,'de'],[390,844,'es']]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for(const name of ['onboarding','how','login','home','connect','invite','waiting','game','game&variant=watch_drawing','judging','codraw','result','result&variant=full','premium','profile','album','achievements','leaderboard']){
   await send('Page.navigate',{url:'http://127.0.0.1:3000/?preview='+name+'&lang='+lang+'&sat=24&sab=16'});
   let ready=false;
   for(let i=0;i<80&&!ready;i++){
    await delay(100);
    ready=await evaluate('!!document.querySelector("[data-preview] .cc-surface, [data-preview] .cc-judging, [data-preview] .cc-welcome")').catch(()=>false);
   }
   if(!ready){console.error('Missing',lang,name);failed++;if(failed>=3)throw Error('Screens did not render');continue}
   await delay(200);
   const issues=await evaluate(`[...document.querySelectorAll('[data-preview] header,[data-preview] footer,[data-preview] button,.mochi')].filter(el=>{
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||el.closest('.cc-scroll,.cc-scroll-x,.overflow-y-auto,.overflow-x-auto')) return false;
    return r.bottom>innerHeight+2||r.left< -2||r.right>innerWidth+2||r.top< -2||el.matches('.mo-greeting .mochi')&&r.height<55;
   }).map(x=>x.tagName+':'+x.className.slice(0,22)+':'+Math.round(x.getBoundingClientRect().height))`);
   if(issues?.length) console.log('Review',lang,name,issues);
   tested++;
  }
 }
 console.log('Mochi rendered',tested,'missing',failed);
 ws.close();
 if(failed)process.exitCode=1;
}finally{chrome.kill()}
