const H=require('./hilfe.js');
const modus=process.argv[2];(async()=>{const srv=await H.server(),b=await H.browserStarten(),end=Date.now()+90000;let n=0,w=0,det=[];
while(Date.now()<end){const c=await H.kontext(b),p=await c.newPage();await H.starten(p,srv,H.lies('testdaten.json'));
 await p.evaluate(m=>{window.__l=[];const o=window.download;if(m==='spaet'){const rv=URL.revokeObjectURL;URL.revokeObjectURL=u=>setTimeout(()=>rv.call(URL,u),60000)}window.download=function(bl,na){__l.push([na,bl.size,Math.round(performance.now()),navigator.userActivation.isActive]);return o(bl,na)};window.addEventListener('error',e=>__l.push(e.message));},modus);
 const ids=await p.evaluate(()=>D.pruefungen.map(x=>x.id));
 for(let r=0;r<2;r++)for(const id of ids)for(const s of ['exportZip','exportStundenPruefung']){if(Date.now()>end)break;await p.evaluate(h=>{location.hash=h},'#/pruefung/'+id);await p.waitForTimeout(80);await H.fensterZu(p);const v=await p.evaluate(()=>__l.length);
  const sel='[data-a="'+s+'"]';n++;try{const[d]=await Promise.all([p.waitForEvent('download',{timeout:6000}),modus==='klick'?p.click(sel):p.$eval(sel,x=>x.click())]);await d.path()}catch(e){w++;det.push(s+' '+n+' '+e.message.split('\n')[0]+' '+JSON.stringify(await p.evaluate(v=>__l.slice(v),v)))}}
 await c.close()}
console.log(modus,n,'Downloads,',w,'verloren',det.slice(0,4));await b.close();srv.close()})()
