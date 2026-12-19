const path=require('path');process.chdir(process.argv[2]);
const { launch } = require(path.resolve('tests/browser.cjs'));
(async()=>{const b=await launch();const ctx=await b.newContext({viewport:{width:375,height:667}});const fs=require('fs');const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};await ctx.route('https://shred.local/**',r=>{let u=new URL(r.request().url()).pathname;if(u==='/')u='/index.html';const f=path.join(process.cwd(),u);if(!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':T[path.extname(f)]||'application/octet-stream'}});});await ctx.route(/supabase\.co|fonts\./,r=>r.fulfill({status:200,body:''}));const p=await ctx.newPage();
await p.goto('https://shred.local/');await p.waitForTimeout(1500);
await p.evaluate(()=>{document.querySelectorAll('#welcome').forEach(w=>w.hidden=true);});
for(const sel of ['#talkBtn','#chatFab','.tabs [data-tab=today]']){
 const r=await p.evaluate(s=>{const e=document.querySelector(s);if(!e)return 'missing';const st=getComputedStyle(e);return {vis:!!e.offsetParent||st.position==='fixed',disp:st.display,outline:st.outline,shadow:st.boxShadow};},sel);
 await p.evaluate(s=>document.querySelector(s)?.blur(),sel);
 // keyboard: focus previous element then Tab
 await p.evaluate(s=>{const e=document.querySelector(s);const all=[...document.querySelectorAll('button,a,input,select,summary,[tabindex]')].filter(x=>x.offsetParent||getComputedStyle(x).position==='fixed');const i=all.indexOf(e);(all[i-1]||document.body).focus();},sel);
 await p.keyboard.press('Tab');
 const f=await p.evaluate(s=>{const e=document.querySelector(s);const st=getComputedStyle(e);return {focused:document.activeElement===e,fv:e.matches(':focus-visible'),outline:st.outline};},sel);
 console.log(sel,JSON.stringify(r),'->',JSON.stringify(f));}
await b.close();})();
