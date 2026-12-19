import {explain,wingTest,renderTest} from './AeroLesson.js';
import { t, bindLabels, languagePicker, onLanguageChange } from './i18n.js';
import {fields, stock, tune, parts, fitAero, suspension} from './physics/Setup.js';
import {windTunnel} from './scene/WindTunnel.js';
import './garage.css';

export function createGarage(physics,kart,showcase,environment,cancelCountdown,course){
  const panel=document.getElementById('garage');
  const home=document.querySelector('.showcase-layout');
  const open=document.getElementById('open-garage');
  const meter=document.getElementById('nitro');
  let key='deskrace.setup.v1';
  const setups=new Map();
  let saved=tune(),draft,mode=0,wind=25,azimuth=1,elevation=2.4,draw,drag;
  try { saved=tune(JSON.parse(localStorage.getItem(key))); } catch {}
  function apply(){
    physics.state.setup=saved;
    fitAero(kart.kartRoot,saved);
    showcase.fitAero(saved);
  }
  saved.car=1;
  apply();
  function caption(){
    document.getElementById('car-class').textContent=t(saved.car===2?'GT Coupé':'Formula');
    // Keep numeric car IDs stable for existing setups and lap records.
    const badge=home.querySelector('[data-car="'+saved.car+'"]').textContent;
    document.getElementById('car-name').textContent=panel.querySelector('header b').textContent=badge;
    for(const b of document.querySelectorAll('[data-car]'))b.setAttribute('aria-pressed',String(+b.dataset.car===saved.car));
  }
  onLanguageChange(caption);
  function selectCar(car){
    setups.set(saved.car,saved);
    key=car===2?'gowhispe.gw02.setup.v1':'deskrace.setup.v1';
    let old;
    try{old=JSON.parse(localStorage.getItem(key))}catch{}
    saved=setups.get(car)??tune({...old,car});
    apply();
    caption();
  }
  panel.innerHTML=`
    <header><div><b></b>　Car tuning</div>${languagePicker()}<button id="discard">Back · Esc</button></header>
    <div class="lab-grid">
      <section class="lab-screen">
        <nav>${['Car','Velocity slice','Q vortices','Surface pressure'].map((v,i)=>`<button data-mode="${i}" ${i?'data-tip="'+["","speed","q","cp"][i]+'"':""}>${v}</button>`).join('')}<button id="run-test">Wing test · A/B</button></nav>
        <div class="lab-model"><span id="lab-hint"></span><div id="legend"></div></div>
        <label class="inlet"><span data-tip="wind">Inlet speed</span><input id="wind" type="range" min="10" max="35" value="25"><output></output></label>
        <label class="inlet" id="q-control"><span data-tip="cut">Q* threshold</span><input id="qcut" type="range" min="0.05" max="2" step="0.05" value="0.40"><output></output></label>
        <p id="q-note">Independent axisymmetric vortices · Q* = Q / (25 m·s⁻¹ / car length)² · Color shows core values</p>
        <p id="model-note">Illustrative model only. No CFD solve. Inlet speed affects the preview only.</p>
        <section id="test-report" aria-live="polite" hidden></section>
      </section>
      <section class="lab-form">
        <h2>Setup <button id="stock">Reset to stock</button></h2>
        <nav class="systems"><button data-part="0">Aerodynamics</button><button data-part="1">Chassis</button><button data-part="2">Power</button></nav>
        <section data-field="0" class="aero-kit">
          ${parts.map(([k,title,choices])=>`<div><span>${title}</span><div role="group" aria-label="${title}">${choices.map((name,i)=>`<button data-kit="${k}" data-choice="${i}">${name}</button>`).join('')}</div></div>`).join('')}
        </section>
        ${fields.map(([k,title,min,max,step],i)=>`
          <section data-field="${[0,1,1,2][i]}">
          ${['','Suspension','','Nitrous'][i]?`<h3>${['Aerodynamics','Suspension','','Nitrous'][i]}</h3>`:''}
          <label>${i===0?`<span data-tip="wing">${title}</span>`:title}<output id="out-${k}"></output>
            <input type="range" id="${k}" min="${min}" max="${max}" step="${step}">
          </label>
          ${['<div id="aero"><div><span>vs stock</span><span id="coeff"><button data-tip="cd" id="cd"></button><button data-tip="cl" id="cl"></button></span></div><div><span data-tip="top">Top speed</span><output id="straight"></output></div><div><span data-tip="grip">Fast corner grip</span><output id="grip"></output></div><p id="balance"></p></div>','','<canvas id="response" width="640" height="100"></canvas><p>Step response · 0–1 s · Dashed line shows stock setup</p>','<p id="shot-info"></p>'][i]}
          </section>
        `).join('')}
        <button id="save-setup">Apply and return</button>
        <p>Restarts the race and keeps your best lap.</p>
      </section>
    </div>`;
  bindLabels(panel);
  caption();
  const hideTip=explain(panel);
  onLanguageChange(()=>{hideTip();delete report.dataset.angle;if(!panel.hidden)refresh()});
  const get=id=>panel.querySelector('#'+id);
  const viewport=panel.querySelector('.lab-model');
  const tabs=panel.querySelectorAll('[data-mode]');
  const systems=panel.querySelectorAll('[data-part]');
  const report=get('test-report');
  let trial,request=0;
  function clearTest(){
    request++;
    trial=null;
    delete report.dataset.angle;
    report.hidden=true;
    get('run-test').disabled=false;
  }
  function signature(){
    return JSON.stringify([course().track.id,...Object.keys(stock).filter(k=>k!=='wing').map(k=>draft[k])]);
  }
  function showTest(){
    if(!trial)return;
    if(trial.signature!==signature()){clearTest();return}
    report.hidden=section!==0;
    if(!report.hidden&&report.dataset.angle!==String(draft.wing)){
      renderTest(report,trial.rows,course().title,draft.wing);
      report.dataset.angle=String(draft.wing);
    }
  }
  get('run-test').onclick=async()=>{
    const id=++request,base=signature();
    get('run-test').disabled=true;
    mode=2;azimuth=2.35;elevation=2.4;wind=25;get('qcut').value=.4;
    refresh();
    try{
      const rows=await wingTest(course(),draft);
      if(id!==request||base!==signature())return;
      delete report.dataset.angle;
      trial={rows,signature:base};
      refresh();
      report.scrollIntoView({block:'nearest'});
    }catch(error){
      console.error(error);
      if(id===request){report.hidden=false;report.textContent=t('Test failed. Please retry.')}
    }finally{if(id===request)get('run-test').disabled=false}
  };
  report.onclick=e=>{
    if(e.target.id==='end-test'){clearTest();return}
    const b=e.target.closest('[data-trial]');
    if(!b||!trial)return;
    draft=trial.rows[+b.dataset.trial].setup;
    refresh();
    report.querySelector('[data-trial="'+b.dataset.trial+'"]').focus({preventScroll:true});
  };
  let section=0;
  function setSection(index){
    section=index;
    for(const b of systems)b.setAttribute('aria-pressed',String(+b.dataset.part===index));
    for(const block of panel.querySelectorAll('[data-field]'))block.hidden=+block.dataset.field!==index;
    panel.querySelector('.lab-screen nav').hidden=index!==0;
    mode=0;
    refresh();
  }
  for(const b of systems)b.onclick=()=>setSection(+b.dataset.part);
  function graph(){
    const c=get('response').getContext('2d');
    c.clearRect(0,0,640,100);
    for(const params of [stock,draft]){
      const s={angle:0,rate:0};
      c.beginPath();c.moveTo(0,95);
      c.strokeStyle=params===stock?'#929ab8':'#46f4ff';
      c.setLineDash(params===stock?[10,8]:[]);
      c.lineWidth=3;
      for(let i=1;i<=240;i++){
        suspension(s,1/240,1,params);
        c.lineTo(i*640/240,95-42*s.angle);
      }
      c.stroke();
    }
  }
  function refresh(){
    const gt=[['Front splitter',['Short','Sport','Flicks']],['Side skirts',['Slim','Standard','Flared']],['Ducktail',['Low','Sport','Raised']]];
    panel.querySelectorAll('.aero-kit > div').forEach((row,i)=>{
      const [name,choices]=draft.car===2&&gt[i]?gt[i]:parts[i].slice(1);
      row.firstElementChild.textContent=t(name);
      row.lastElementChild.setAttribute('aria-label',t(name));
      row.querySelectorAll('button').forEach((button,j)=>button.textContent=t(choices[j]));
    });
    for(const [k,,,,,unit] of fields){
      get(k).value=draft[k];
      get('out-'+k).textContent=k==='damping'?(draft[k]/100).toFixed(2):draft[k]+unit;
    }
    for(const b of panel.querySelectorAll('[data-kit]'))
      b.setAttribute('aria-pressed',String(draft[b.dataset.kit]===+b.dataset.choice));
    get('cd').textContent='Cd '+draft.cd.toFixed(3);
    get('cl').textContent='−Cl '+draft.load.toFixed(3);
    showTest();
    for(const [id,v] of [['straight',draft.top],['grip',draft.grip]]){
      const change=Math.round((v-1)*1000)/10;
      get(id).textContent=(change>0?'+':'')+change.toFixed(1)+'%';
      get(id).style.color=change<0?'#ffa67e':'#54f8ff';
    }
    get('balance').textContent=t(draft.balance>.035?'Front bias · Sharper turn-in':draft.balance<-.035?'Rear bias · Slower turn-in':'Balanced · Neutral turn-in');
    get('shot-info').textContent=t('{n} s per bottle · One per race · Hold W + Shift',draft.duration.toFixed(2));
    graph();
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(+tab.dataset.mode===mode));
    panel.querySelector('.inlet').hidden=mode===0;
    get('model-note').hidden=mode===0;
    get('q-control').hidden=get('q-note').hidden=mode!==2;
    get('qcut').nextElementSibling.textContent=(+get('qcut').value).toFixed(2);
    get('wind').nextElementSibling.textContent=wind+' m/s';
    get('lab-hint').textContent=t(['Drag to rotate','Side view · Airflow →','Wingtip and wheel wakes · Drag to rotate','Pressure coefficient · Drag to rotate'][mode]);
    get('legend').innerHTML=(mode===2?'<div>'+t('Core Q*')+' <i></i> 0 — 6+</div>':'')+(mode===1?'<div>'+t('Speed m/s')+' <i></i> 0 — 36</div>':'')+
      (mode?'<div>'+t('Surface Cp')+' <i></i> −1 — +1</div>':'');
  }
  function close(){
    hideTip();
    clearTest();
    panel.hidden=true;
    home.hidden=false;
    open.focus({preventScroll:true});
  }
  open.onclick=()=>{
    draw??=windTunnel(showcase.preview,environment);
    draft={...saved};
    home.hidden=true;
    panel.hidden=false;
    panel.parentElement.scrollTop=0;
    setSection(section);
    get('discard').focus({preventScroll:true});
  };
  get('discard').onclick=close;
  get('stock').onclick=()=>{draft=tune({car:saved.car});refresh()};
  get('save-setup').onclick=()=>{
    saved=draft;
    try {localStorage.setItem(key,JSON.stringify(saved));}
    catch {open.textContent=t('Car tuning')+' · '+t('Session only');}
    apply();
    physics.setAutopilot(false);
    cancelCountdown();
    physics.resetToStart();
    close();
  };
  for(const [k] of fields)get(k).oninput=e=>{draft=tune({...draft,[k]:+e.target.value});refresh()};
  for(const b of panel.querySelectorAll('[data-kit]'))b.onclick=()=>{
    const part=b.dataset.kit;
    draft=tune({...draft,[part]:+b.dataset.choice});
    if(mode===0||mode===3){
      azimuth={nose:.61,pod:1.36,tail:2.48,floor:2.92}[part];
      elevation={nose:2.7,pod:2.8,tail:2.4,floor:.46}[part];
    }
    refresh();
  };
  get('qcut').oninput=refresh;
  get('wind').oninput=e=>{wind=+e.target.value;refresh()};
  for(const tab of tabs)tab.onclick=()=>{
    mode=+tab.dataset.mode;
    azimuth=mode===2?2.35:1;
    elevation=2.4;
    refresh();
  };
  viewport.onpointerdown=e=>{viewport.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
  viewport.onpointermove=e=>{
    if(!drag||mode===1)return;
    azimuth-=(e.clientX-drag[0])*.009;
    elevation=Math.max(.2,Math.min(10,elevation+(e.clientY-drag[1])*.03));
    drag=[e.clientX,e.clientY];
  };
  viewport.onlostpointercapture=()=>{drag=null};
  window.addEventListener('keydown',e=>{
    if(panel.hidden)return;
    e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();if(!hideTip())close();}
  },true);
  showcase.lab=(renderer,time)=>{
    if(panel.hidden)return false;
    draw(renderer,viewport.getBoundingClientRect(),time,mode,draft,wind,azimuth,elevation,+get('qcut').value);
    return true;
  };
  const update=s=>{
    meter.style.setProperty('--charge',s.nitro*100+'%');
    meter.textContent='SHIFT　N₂O　'+Math.ceil(s.nitro*100)+'%';
    meter.hidden=s.autopilot||s.raceFinished;
  };
  update.selectCar=selectCar;
  return update;
}
