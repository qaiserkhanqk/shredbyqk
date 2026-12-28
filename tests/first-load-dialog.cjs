// 20 Dec 2026 (kit patch 03, QK Studio brief §06): the first-set Keep / Accept / Edit dialog, isolated.
// Isolated browser fixture. Runs the real dialog and policy, stubbing app context only.
// Playwright Chromium required. For distribution Chromium set CHROME_BIN=/usr/bin/chromium.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const code = f => fs.readFileSync('js/' + f + '.js', 'utf8');
const host = code('app');
// 28 Dec 2026: nextLoadPlan also asks the joint-pain rule (js/jointflag.js, 27 Dec). Without it here the real code refused every offer.
const jointKg = host.split('\n').find(l => l.startsWith('const jointKg = ')); assert.ok(jointKg, 'jointKg in js/app.js');
// 28 Dec 2026 (346, first weights): nextLoadPlan reads the lift through liftOf, which gives the split squat and the twist their own step.
const liftOf = host.slice(host.indexOf('function liftOf(k) {')).split(/\n}\n/)[0] + '\n}'; assert.ok(/^function liftOf/.test(liftOf), 'liftOf in js/app.js');
const helpers = host.slice(host.indexOf('function latestCalibration'), host.indexOf("$('#rirSeg').onclick"));
const inline = f => code(f).replace(/^import .*;$/gm, '').replace(/^export /gm,'');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  try {
    const p = await browser.newPage({ viewport:{ width:375,height:667 } });
    await p.setContent('<!doctype html><body></body>');
    await p.addScriptTag({ content: `
      const prog=(()=>{${inline('progression')}
        return { stepKg,roundLoad,floorLoad,fmtW,toUnit,fromUnit,liftClass };
      })();
      const { calibration, resolveCalibration, readCalibration, choiceKey } = (({ stepKg,roundLoad,floorLoad,fmtW,liftClass })=>{
        ${inline('set-coach')}
        return { calibration, resolveCalibration, readCalibration, choiceKey };
      })(prog);
      const todayKey=()=>new Date().toDateString(), unit=()=>'kg', LIB={squat:{ name:'Squat',equipment:'Barbell',pattern:'squat' }};
      const S={profile:{age:30},sessions:[]}, wlWho=()=>({}), readyLevelNow=()=>window.recover?'recover':'go';
      const gateNow=()=>({exercise:!window.recover,restricted:!!window.recover}), todayAdjust=()=>null;
      const lifestage={lifeStage:()=>({})}, lightWeek=()=>false, bpUI={holding:()=>false}, personal={hurts:()=>false};
      const memory={returningAreas:()=>[]}, adjustKg=(k,kg)=>({kg}),persist=()=>{},toast=()=>{};
      const JF={holds:()=>window.held!=null,heldKg:()=>window.held??null};
      ${jointKg}
      const SW={SPLIT:{id:'split'}}, FIRST_LIFTS={TWIST:{id:'twist'}};
      ${liftOf}
      ${helpers}
      window.begin = () => {
        window.recover=false;
        const s={kg:100,reps:8,rir:4,manual:true,at:Date.now(),ex:'squat'};
        S.sessions=[s]; askNextLoad(s,8,()=>{});
      };
      window.value=()=>selectedLoad('squat');
      window.restore=()=>{ S.sessions=JSON.parse(JSON.stringify(S.sessions)); };
      window.undo=()=>{ S.sessions=[]; };
      window.changeWorkout=()=>{ S.wl={identity:{workoutId:'new'},day:todayKey()}; };
    ` });
    const start=async()=>{await p.evaluate(()=>window.begin()); await p.waitForSelector('dialog[open]',{timeout:1800});};
    const tap=action=>p.click('[data-load='+action+']',{timeout:1800});
    const check=async kg=>{await p.waitForSelector('dialog',{state:'detached',timeout:1800});assert.equal(await p.evaluate(()=>window.value()),kg);};
    await start(); await p.keyboard.press('Escape'); await check(100);
    await start(); await tap('keep'); await check(100);
    await start(); await p.evaluate(()=>window.dispatchEvent(new Event('popstate'))); await check(100);
    await start(); await p.evaluate(()=>{window.recover=true;}); await tap('accept'); await check(100);
    await start(); await tap('edit'); await p.fill('input','125'); await tap('save');
    assert.equal(await p.evaluate(()=>window.value()),100); await p.fill('input','102.5'); await tap('save'); await check(102.5);
    await start(); await tap('accept'); await check(105); await p.evaluate(()=>window.restore()); await check(105);
    await p.evaluate(()=>{window.recover=true;}); await check(100);
    // A joint that hurt: no offer to go heavier, and the weight stays.
    await p.evaluate(()=>{window.held=100;window.begin();}); await p.waitForTimeout(300);
    assert.equal(await p.locator('dialog').count(),0); assert.equal(await p.evaluate(()=>window.value()),100);
    await p.evaluate(()=>{window.held=90;window.begin();}); await p.waitForTimeout(300); assert.equal(await p.evaluate(()=>window.value()),90); await p.evaluate(()=>{window.held=null;});
    await start(); await p.evaluate(()=>window.undo()); await tap('accept'); await check(null);
    await start(); await tap('accept'); await p.evaluate(()=>window.changeWorkout()); await check(null);
    console.log('Isolated dialog passed in Chromium at 375 x 667.');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
