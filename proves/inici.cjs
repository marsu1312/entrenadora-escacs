const ARREL=require('path').resolve(__dirname,'..')+'/',FOTOS=require('path').join(require('os').tmpdir(),'gambit-fotos')+'/';require('fs').mkdirSync(FOTOS,{recursive:true});
const {chromium}=require('playwright');const fs=require('fs');const U=process.argv[2]||'file://'+ARREL+'dist/index.html',O=FOTOS+'g';
(async()=>{const b=await chromium.launch();try{
const ctx=await b.newContext({viewport:{width:390,height:844},colorScheme:'dark',hasTouch:true,isMobile:true});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(U);await p.evaluate(()=>{sessionStorage.clear()});await p.reload({waitUntil:'commit'});await p.waitForSelector('#obre');
for(const [i,t] of [[0,180],[1,420],[2,1000],[3,1300]]){await p.evaluate(t=>document.querySelector('#obre')?.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t}),t);await p.screenshot({path:O+i+'.png'})}
await p.evaluate(()=>document.querySelector('#obre').getAnimations({subtree:true}).forEach(a=>a.play()));await p.waitForSelector('#obre',{state:'detached'});await p.screenshot({path:O+'4.png'});console.log('animació acaba i desapareix');
await p.reload();console.log('en recarregar surt:',!!await p.$('#obre'));
await p.evaluate(()=>sessionStorage.clear());await p.reload({waitUntil:'commit'});await p.waitForSelector('#obre');await p.click('#obre');console.log('tocant se salta:',!await p.$('#obre'));
// còpia amb el menú de compartir
await p.click('[data-a=demo]');await p.waitForSelector('.list');await p.screenshot({path:O+'5.png'});
await p.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async d=>{window.__f=[d.files[0].name,await d.files[0].text()]};location.hash='configuracio'});await p.click('[data-a=export]');await p.waitForFunction(()=>window.__f);const [n,t]=await p.evaluate(()=>window.__f);console.log('compartit:',n,t.length>1000);
await p.evaluate(()=>{window.__f=null;navigator.share=async()=>{throw new DOMException('x','AbortError')}});let d=0;p.on('download',()=>d++);await p.click('[data-a=export]');await p.waitForTimeout(400);console.log('cancel·lar no descarrega:',d===0);
await p.evaluate(()=>{navigator.share=async()=>{throw new DOMException('x','NotAllowedError')}});await p.click('[data-a=export]');await p.waitForTimeout(500);console.log('si falla, descarrega:',d===1);
// app nova i buida: restaura des de la primera pantalla
fs.writeFileSync('/tmp/copia-prova.json',t);const c2=await b.newContext({viewport:{width:390,height:844}});const q=await c2.newPage();q.setDefaultTimeout(8000);q.on('pageerror',e=>console.log('ERR',e.message));await q.goto(U);
await q.setInputFiles('#imp',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{}')});await q.waitForTimeout(300);console.log('fitxer dolent:',await q.textContent('#impm'));await q.setInputFiles('#imp','/tmp/copia-prova.json');await q.waitForSelector('.list');console.log('restaurada:',await q.textContent('h1'),'|',await q.title());
const c3=await b.newContext({reducedMotion:'reduce'});const z=await c3.newPage();await z.goto(U,{waitUntil:'commit'});await z.waitForSelector('#login');console.log('moviment reduït, visible:',await z.isVisible('#obre').catch(()=>false))}catch(e){console.log('FAIL',e.message.slice(0,300))}await b.close()})()
