const ARREL=require('path').resolve(__dirname,'..')+'/',FOTOS=require('path').join(require('os').tmpdir(),'gambit-fotos')+'/';require('fs').mkdirSync(FOTOS,{recursive:true});
const {chromium}=require('playwright');const fs=require('fs');const O=FOTOS+'';fs.mkdirSync(O,{recursive:true});
const {Chess}=require(ARREL+'node_modules/chess.js');
const demo=JSON.parse(fs.readFileSync(ARREL+'src/demo.json'));
const URL='file://'+ARREL+'dist/index.html';
const pgnOf=(u)=>{const c=new Chess();for(const m of 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#'.split(' '))c.move(m);return `[Event "Live Chess"]\n[White "${u}"]\n[Black "Rival"]\n[Result "0-1"]\n[UTCDate "2026.12.20"]\n[UTCTime "10:00:00"]\n[WhiteElo "900"]\n[BlackElo "910"]\n[TimeControl "600"]\n[Link "https://www.chess.com/game/live/9"]\n\n${c.pgn().split('\n\n').pop()}`};
async function A(b){ // demo mòbil
 const x=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});x.setDefaultTimeout(8000);const p=await x.newPage();p.on('pageerror',e=>console.log('A PAGEERR',e.message));p.on('console',m=>m.type()=='error'&&console.log('A console',m.text()));
 await p.goto(URL);await p.waitForSelector('cg-board');await p.screenshot({path:O+'0.png'});
 await p.click('[data-a=demo]');await p.waitForSelector('.list');await p.waitForTimeout(400);await p.screenshot({path:O+'1.png',fullPage:true});
 const tap=async(u,col)=>{const r=await p.locator('cg-board').boundingBox();const q=s=>{let f=s.charCodeAt(0)-97,k=+s[1]-1;if(col=='black'){f=7-f}else k=7-k;return[r.x+(f+.5)*r.width/8,r.y+(k+.5)*r.height/8]};await p.touchscreen.tap(...q(u.slice(0,2)));await p.waitForTimeout(60);await p.touchscreen.tap(...q(u.slice(2,4)));await p.waitForTimeout(350);if(u[4]&&await p.$('.promo'))await p.click(`[data-p=${u[4]}]`)};
 await p.click('.field [data-a=train]');await p.waitForSelector('#say');
 let n=0;
 while(await p.$('#say')){const t=await p.textContent('.two .mut.small:last-child');
  const cur=await p.evaluate(async()=>{const d=await new Promise(r=>{const q=indexedDB.open('entrenadora:exemple');q.onsuccess=()=>r(q.result)});const c=await new Promise(r=>{const q=d.transaction('cards').objectStore('cards').getAll();q.onsuccess=()=>r(q.result)});d.close();const ps=[...document.querySelectorAll('cg-board piece:not(.ghost)')].map(e=>e.cgKey+e.className.replace(/ (white|black)/,' $1')).sort().join();return {c,ps}});
  const L={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
  const card=cur.c.find(c=>{const g=new Chess(c.fen).board().flat().filter(Boolean).map(s=>s.square+(s.color=='w'?'white ':'black ')+L[s.type]).sort().join();return g==cur.ps});
  if(!card){console.log('A no card',cur.ps.slice(0,80));break}
  if(n==0){await tap(card.played,card.color);await p.screenshot({path:O+'2a.png'});}
  await tap(card.solutions[0],card.color);if(!await p.$('[data-a=next]')){console.log('A no next',card.id,card.solutions,await p.textContent('#say'));break}
  if(n==0)await p.screenshot({path:O+'2.png',fullPage:true});n++;await p.click('[data-a=next]');await p.waitForTimeout(80)}
 console.log('A exercicis',n,await p.textContent('h1'));await p.click('[data-a=done]');await p.waitForTimeout(200);
 console.log('A avui:',await p.textContent('h1'));await p.click('.field [data-a=review]');await p.waitForSelector('.moments');await p.screenshot({path:O+'3.png',fullPage:true});
 for(const i of (await p.$$eval('.moments button',b=>b.map(x=>x.dataset.ply))))await p.click(`.moments [data-ply="${i}"]`);
 await p.click('text=Continua el pla');await p.waitForTimeout(200);await p.click('[data-a=habit]');await p.waitForTimeout(200);console.log('A fi:',await p.textContent('h1'),'|',await p.textContent('.field .mut'));
 for(const v of ['partides','diagnostic','progres','configuracio']){await p.goto(URL+'#'+v);await p.waitForTimeout(350);await p.screenshot({path:O+v+'.png',fullPage:true});const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)console.log('A overflow',v,o)}
 await p.reload();await p.waitForTimeout(500);await p.goto(URL+'#avui');await p.waitForTimeout(400);console.log('A recarrega:',await p.textContent('h1'));
 await p.emulateMedia({colorScheme:'dark'});await p.setViewportSize({width:1000,height:800});await p.goto(URL+'#diagnostic');await p.waitForTimeout(300);await p.goto(URL+'#avui');await p.waitForTimeout(300);await p.screenshot({path:O+'dark.png'});
}
async function B(b){ // API simulada + Stockfish real al navegador
 const x=await b.newContext({viewport:{width:390,height:844}});const p=await x.newPage();p.on('pageerror',e=>console.log('B PAGEERR',e.message));let calls=[];
 await x.route('https://api.chess.com/**',r=>{const u=r.request().url();calls.push(u.split('/pub/')[1]);const h={'access-control-allow-origin':'*'};
  if(u.endsWith('archives'))return r.fulfill({headers:h,json:{archives:['2026/11','2026/12'].map(m=>'https://api.chess.com/pub/player/provador/games/'+m)}});
  if(u.endsWith('2026/12'))return r.fulfill({headers:h,json:{games:[{url:'https://www.chess.com/game/live/9',uuid:'z9',pgn:pgnOf('Provador'),end_time:Math.floor(Date.now()/1000)-86400,rules:'chess',time_class:'rapid',time_control:'600',white:{username:'Provador',rating:900,result:'checkmated'},black:{username:'Rival',rating:910,result:'win'}}]}});
  return r.fulfill({status:429,headers:h,body:'x'})});
 await p.goto(URL);await p.fill('#user','Provador');const t=Date.now();await p.click('#login button');await p.waitForFunction(()=>document.querySelector('.list'),null,{timeout:40000});
 console.log('B anàlisi real',Date.now()-t,'ms',calls);console.log('B',await p.textContent('h1'),'|',await p.textContent('#status'));
 await p.goto(URL+'#partides');await p.waitForTimeout(300);await p.click('[data-g]');await p.waitForTimeout(300);console.log('B',await p.textContent('.say'));
 await p.goto(URL+'#configuracio');await p.fill('#pgnt',pgnOf('Provador'));await p.click('[data-a=pgn]');await p.waitForTimeout(300);console.log('B dup:',await p.textContent('#pgnm'));
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-a=export]')]);const f=O+'copia.json';await d.saveAs(f);
 const y=await b.newContext();const q=await y.newPage();q.on('pageerror',e=>console.log('B2 PAGEERR',e.message));await q.goto(URL);await q.click('[data-a=demo]');await q.waitForSelector('.list');await q.goto(URL+'#configuracio');await q.setInputFiles('#imp',f);await q.waitForFunction(()=>/restaurada/.test(document.querySelector('#status').textContent));await q.waitForTimeout(300);await q.evaluate(()=>location.hash='configuracio');await q.waitForTimeout(150);console.log('B usuari:',await q.textContent('h2'));await q.evaluate(()=>location.hash='avui');await q.waitForTimeout(150);console.log('B restaurada:',await q.textContent('h1'),await q.textContent('#status'));
}
(async()=>{const b=await chromium.launch();await Promise.all([Promise.resolve().catch(e=>console.log('A FAIL',e.message.slice(0,600))),B(b).catch(e=>console.log('B FAIL',e.message.slice(0,600)))]);await b.close()})();
