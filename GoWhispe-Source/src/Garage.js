import { drawFriction, bindFriction, drawFlow, bindFlow, drawJet, drawGauge, drawBrake, bindBrake, drawBend, drawBeam } from './BikeInstrument.js';
import { BEND, widest, sprayPoint, launch, topSpeed } from './physics/Preview.js';
import {explain} from './AeroLesson.js';
import { t, bindLabels, languagePicker, onLanguageChange } from './i18n.js';
import {fields, stock, tune, modeKit, fromSaved, parts, bike, fitAero, suspension, openWheel} from './physics/Setup.js';
import {floorFlow} from './physics/Floor.js';
import {windTunnel} from './scene/WindTunnel.js';
import {ramps,rampCss,ranges} from './scene/Ramps.js';
import { rearTyre, brakeTravel } from './physics/Drift.js';
import { drawMotor, createAeroLab, markup as wideLab } from './AeroLab.js';
import './garage.css';

// One step per wheel detent. Accumulate small trackpad deltas within a gesture.
function bindWheel(control,step,accept=()=>true){
  let last=-Infinity,previous=0,remainder=0;
  control.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!accept(e))return;
    e.preventDefault();
    const direction=-Math.sign(e.deltaY);
    const fresh=e.timeStamp-last>180||previous!==direction;
    last=e.timeStamp;previous=direction;
    if(fresh)remainder=0;
    if(e.deltaMode===0&&Math.abs(e.deltaY)<40){
      remainder+=Math.abs(e.deltaY);
      if(!fresh&&remainder<48)return;
    }
    remainder=0;
    step(direction);
  },{passive:false});
}

const scaleKey='gowhispe.lab.scale.v1';
export function createGarage(physics,kart,showcase,environment,cancelCountdown){
  const panel=document.getElementById('garage');
  const home=document.querySelector('.showcase-layout');
  const open=document.getElementById('open-lab');
  const meter=document.getElementById('nitro');
  let key='deskrace.setup.v1';
  const setups=new Map();
  let scale=[0,false];
  try{const [i,b]=JSON.parse(localStorage.getItem(scaleKey));if(ramps[i])scale=[i,!!b]}catch{}
  let saved=tune(),draft,mode=0,wind=25,azimuth=1,elevation=2.4,draw,drag;
  try { saved=tune(JSON.parse(localStorage.getItem(key))); } catch {}
  function apply(){
    physics.state.setup=saved;
    const visible=modeKit(saved,physics.state.basic);
    fitAero(kart.kartRoot,visible);
    showcase.fitAero(visible);
    document.dispatchEvent(new Event('homechange'));
  }
  saved.car=1;
  apply();
  const modelNames={G:'Gasoline',H:'Hybrid',O:'Onyx',S:'Shark',T:'Thread'};
  function caption(){
    const hybrid=saved.car===3;
    meter.classList.toggle('battery',hybrid);
    meter.setAttribute('aria-label',t(hybrid?'Battery':'Nitrous'));
    document.getElementById('energy-key').textContent=t(hybrid?'Electric boost':'Nitrous');
    document.getElementById('gauge-place-title').textContent=t(hybrid?'Speed and battery position':'Speed and nitrous position');
    // Keep numeric car IDs stable for existing setups and lap records.
    const badge=home.querySelector('[data-car="'+saved.car+'"]').textContent;
    document.getElementById('car-class').textContent=modelNames[badge];
    document.getElementById('car-name').textContent=panel.querySelector('header b').textContent=badge;
    for(const b of document.querySelectorAll('[data-car]'))b.setAttribute('aria-pressed',String(+b.dataset.car===saved.car));
  }
  onLanguageChange(caption);
  function selectCar(car){
    setups.set(saved.car,saved);
    key=car===1?'deskrace.setup.v1':`gowhispe.gw0${car}.setup.v1`;
    let old;
    try{old=JSON.parse(localStorage.getItem(key))}catch{}
    if(car===3 || saved.car===3){
      physics.state.nitro=car===3 ? 0 : bike(car) ? .3 : 1;
      physics.state.regenerating=physics.state.spraying=false;
    }
    saved=setups.get(car)??tune(fromSaved({...old,car}));
    apply();
    caption();
  }
  // Tab, heading, tip and what follows each slider.
  const layout={
    pitch:[0,'','pitch'],plate:[0,'','plate'],
    wing:[0,'','wing',`<div id="aero"><div><span>vs stock</span><span id="coeff"><button data-tip="cd" id="cd"></button><button data-tip="cl" id="cl"></button></span></div><div><span data-tip="top">Top speed</span><output id="straight"></output></div><div><span data-tip="grip">Fast corner grip</span><output id="grip"></output></div><p id="balance"></p></div>`],
    spring:[1,'Suspension'],
    damping:[1,'','',`<canvas id="response" width="640" height="100"></canvas><p>Step response · 0–1 s · Dashed line shows stock setup</p>`],
  };
  const [,,flowMin,flowMax,flowStep]=fields.find(([k])=>k==='shot');
  panel.innerHTML=`
    <header><div><b></b>　Laboratory</div>${languagePicker()}<button id="discard">Back · Esc</button></header>
    <div class="lab-grid">
      <section class="lab-screen">
        <nav>${[['Car',0],['Surface pressure',3,'cp'],['Underbody',4,'under'],['Velocity slice',1,'speed']].map(([v,i,tip])=>`<button data-mode="${i}" ${tip?`data-tip="${tip}"`:''}>${v}</button>`).join('')}<button id="peek"></button></nav>
        <div class="lab-model"><span id="lab-hint"></span><div id="lean-tag"><span>Leans up to</span><b></b></div><div id="scale-key"><div id="scales"><div role="group" aria-label="Colour scale">${ramps.map(([name],i)=>`<button data-ramp="${i}"><i style="background:${rampCss(i,false)};--up:${rampCss(i,false).replace('90deg','0deg')}"></i><span>${name}</span></button>`).join('')}<button data-bands>Bands</button></div></div><div id="legend" tabindex="0"></div></div></div>
        <label class="inlet"><span data-tip="wind">Inlet speed</span><input id="wind" type="range" min="10" max="35" value="25"><output></output></label>
        <label class="inlet" id="q-control"><span data-tip="cut">Q* threshold</span><input id="qcut" type="range" min="0.05" max="2" step="0.05" value="0.40"><output></output></label>
        <section id="floor-read" aria-live="polite" hidden>
          <div><span>Throat speed</span><output id="floor-speed"></output></div>
          <div><span>Throat Cp</span><output id="floor-cp"></output></div>
          <div><span>Floor suction · mean −Cp</span><output id="floor-suction"></output></div>
          <p id="floor-note"></p>
        </section>
        <p id="q-note">Independent axisymmetric vortices · Q* = Q / (25 m·s⁻¹ / car length)² · Color shows core values</p>
        <p id="model-note">Frictionless flow solved for this car, wake added by rule. Not CFD. Inlet speed affects the preview only.</p>
      </section>
      <section class="lab-form">
        <h2>Setup <button id="stock">Reset to stock</button></h2>
        <nav class="systems"><button data-part="0">Aerodynamics</button><button data-part="1">Chassis</button><button data-part="3"><span>Rear friction</span><output></output></button><button data-part="4"><span>Brake sensitivity</span><output></output></button><button data-part="2">Power</button><button data-part="5"><span>Nitrous</span><output></output></button></nav>
        <section data-field="0" class="aero-kit">
          ${parts.map(([k,title,choices])=>`<div><span>${title}</span><div role="group" aria-label="${title}">${choices.map((name,i)=>`<button data-kit="${k}" data-choice="${i}">${name}</button>`).join('')}</div></div>`).join('')}
        </section>
        <section data-field="3" class="bike-control"><h2 class="whole">Rear friction</h2>
          <div class="instrument friction-disc">
            <button class="disc-note earned-note" data-tip="earn">Earned</button>
            <button class="disc-note" data-tip="try">Try</button>
            <div class="disc-room"><div class="disc">
              <canvas id="rearFriction" width="600" height="572" tabindex="0" role="slider" aria-label="Rear friction" aria-valuemin="80" aria-valuemax="150" aria-valuenow="100"></canvas>
              <div class="charge-line"><b>N₂O</b><span>Charge rate</span><output id="charge-rate" data-live></output></div>
            </div></div>
            <div class="gauges">
              ${[['hold','Grip in bends'],['lost','Speed lost']].map(([k,name])=>`<div><canvas id="gauge-${k}" width="300" height="186" aria-hidden="true"></canvas><strong id="trade-${k}"></strong><span data-tip="${k}">${name}</span></div>`).join('')}</div>
          </div>
        </section>
        <section data-field="4" class="bike-control"><h2 class="whole">Brake sensitivity</h2>
          <div class="instrument brake-dial">
            <canvas id="brakeSensitivity" width="600" height="520" tabindex="0" role="slider" aria-label="Brake sensitivity" aria-valuemin="50" aria-valuemax="150" aria-valuenow="100" aria-describedby="hint-brakeSensitivity"></canvas>
            <div class="reading"><span>Full pressure</span><strong id="metric-brakeSensitivity"></strong></div>
          </div>
          <p id="hint-brakeSensitivity"></p>
        </section>
        <section class="bike-control power-panel" data-field="5"><h2 class="whole">Nitrous <output id="flow-now"></output></h2>
          <div class="pair">
            <strong id="tank-time" data-tip="tank"></strong>
            <figure>
              <canvas id="plot-flow" width="440" height="420" aria-hidden="true"></canvas>
              <figcaption><span data-tip="spray">Bend · spray from</span><strong id="fact-bend"></strong></figcaption>
            </figure>
            <figure>
              <canvas id="plot-launch" width="240" height="420" aria-hidden="true"></canvas>
              <figcaption><span data-tip="launch">Straight · 0–100</span><strong id="fact-launch"></strong></figcaption>
            </figure>
          </div>
          <div class="adjust">
            <input id="flow" type="range" min="${flowMin}" max="${flowMax}" step="${flowStep}" aria-label="Nitrous flow rate">
            <div class="marks"><span>Gentle</span><span>Stock</span><span>Fierce</span></div>
          </div>
          <div class="whole tank-facts">${[['launch','Straight · 0–100','launch'],['top','Top speed','fastest'],['bend','Bend · spray from','spray'],['time','Full tank','tank']].map(([k,name,tip])=>`<div><output id="tank-${k}-now"></output><span data-tip="${tip}">${name}</span></div>`).join('')}</div>
        </section>
        <section data-field="2" class="bike-control flow-page">
          <div class="instrument friction-disc">
            <button class="disc-note" data-tip="flow">Try</button>
            <div class="disc-room"><div class="disc">
              <canvas id="shot" width="600" height="572" tabindex="0" role="slider" aria-label="Nitrous flow rate" aria-valuemin="${flowMin}" aria-valuemax="${flowMax}" aria-valuenow="100"></canvas>
            </div></div>
            <div class="jet"><canvas id="plot-shot" aria-hidden="true"></canvas><p id="shot-info"></p></div>
          </div>
        </section>
        ${fields.filter(([k])=>k!=='shot').map(([k,title,min,max,step])=>{const [group,head,tip,after='']=layout[k];return `
          <section data-field="${group}">
          ${head?`<h3>${head}</h3>`:''}
          <label>${tip?`<span data-tip="${tip}">${title}</span>`:title}<output id="out-${k}"></output>
            <input type="range" id="${k}" min="${min}" max="${max}" step="${step}">
          </label>
          ${after}
          </section>
        `}).join('')}
        <button id="save-setup">Apply and return</button>

      </section>
    </div>${wideLab}`;
  bindLabels(panel);
  caption();
  const hideTip=explain(panel);
  onLanguageChange(()=>{hideTip();if(!panel.hidden)refresh()});
  const get=id=>panel.querySelector('#'+id);
  const viewport=panel.querySelector('.lab-model');
  const tabs=panel.querySelectorAll('[data-mode]');
  const systems=panel.querySelectorAll('[data-part]');
  let peek=null;
  // G and H have a page of their own: the car in the middle of the whole window. Small windows keep the old one.
  const wideRoom=window.matchMedia('(min-width:1080px) and (min-height:640px)'),header=panel.querySelector('header');
  let wide=false,whole=false; // whole: T with all three instruments round the bike
  const lab=createAeroLab(panel,{bindWheel,change(key,value){
    hold(false);
    if(draft[key]===value)return;
    draft=tune({...draft,[key]:value});
    if(parts.some(p=>p[0]===key))turnTo(key);
    refresh();
  }});
  onLanguageChange(()=>lab.language());
  for(const [name,click] of [['Reset to stock',()=>get('stock').click()],['Apply',()=>get('save-setup').click()]]){
    const b=document.createElement('button');b.className='wide-only'+(name==='Apply'?' go':'');b.onclick=click;
    const label=()=>{b.textContent=t(name)};onLanguageChange(label);label();
    header.insertBefore(b,name==='Apply'?null:get('discard'));
  }
  header.insertBefore(lab.dots,header.querySelector('.language-picker'));
  wideRoom.addEventListener('change',()=>{if(!panel.hidden)setSection(section)});
  let section=0,ghostUntil=0,discHeld=false,discAt=100,discTime=0,flowHeld=false,flowAt=100;
  const friction=get('rearFriction'),leanTag=get('lean-tag');
  function showGhost(){ghostUntil=performance.now()+2200}
  function setSection(index){
    // T has independent tyre, brake and nitrous instruments.
    const two=bike(draft.car),pages=two?[3,4,5]:[0,1,2];
    panel.classList.toggle('bike-lab',two);
    wide=openWheel(draft.car)&&wideRoom.matches;
    whole=two&&wideRoom.matches;
    panel.classList.toggle('wide-lab',wide||whole);panel.classList.toggle('whole-lab',whole);
    if(wide)index=0;
    if(whole)index=3;
    if(!pages.includes(index))index=pages[0];
    for(const b of systems)b.hidden=!pages.includes(+b.dataset.part);
    section=index;ghostUntil=0;discAt=draft.rearFriction;flowAt=draft.shot;
    for(const b of systems)b.setAttribute('aria-pressed',String(+b.dataset.part===index));
    for(const block of panel.querySelectorAll('[data-field]'))block.hidden=whole?!pages.includes(+block.dataset.field):+block.dataset.field!==index;
    panel.querySelector('.lab-screen nav').hidden=index!==0;
    mode=0;
    azimuth=two?-.56:1;elevation=two?2.25:2.4;
    refresh();
  }
  for(const b of systems)b.onclick=()=>setSection(+b.dataset.part);
  function graph(){
    const c=get('response').getContext('2d');
    c.clearRect(0,0,640,100);
    for(const params of [stock,draft]){
      const s={angle:0,rate:0};
      c.beginPath();c.moveTo(0,95);
      c.strokeStyle=params===stock?'#8d8f93':'#ff6a35';
      c.setLineDash(params===stock?[10,8]:[]);
      c.lineWidth=3;
      for(let i=1;i<=240;i++){
        suspension(s,1/240,1,params);
        c.lineTo(i*640/240,95-42*s.angle);
      }
      c.stroke();
    }
  }
  // Hold to see the stock aero kit from the same angle, with the same colours and wind. The draft is never touched.
  const peekButton=get('peek'),aeroKeys=[...parts.map(p=>p[0]),'pitch','plate','wing'];
  const changed=()=>aeroKeys.some(k=>draft[k]!==stock[k]);
  function hold(on){
    if(on===!!peek||on&&(section!==0||!changed()))return;
    peek=on?tune({...draft,...Object.fromEntries(aeroKeys.map(k=>[k,stock[k]]))}):null;
    viewport.classList.toggle('peeking',on);
    refresh();
  }
  const frictionKey=bindFriction(friction,(rearFriction,held)=>{
    showGhost();
    if(held!==undefined)discAt=held;
    draft=tune({...draft,rearFriction});
    showHandling();
  },bindWheel,on=>{discHeld=on;showGhost()});
  const percent=ratio=>{const p=Math.round((ratio-1)*100);return p?(p>0?'+':'−')+Math.abs(p)+'%':t('Stock')};
  const flowKey=bindFlow(get('shot'),(shot,held)=>{
    if(held!==undefined)flowAt=held;
    draft=tune({...draft,shot});
    showFlow();
  },bindWheel,on=>{flowHeld=on});
  function showFlow(){
    const hybrid=draft.car===3;
    panel.querySelector('.flow-page .disc-note').dataset.tip=hybrid?'motor':'flow';
    get('shot').setAttribute('aria-label',t(hybrid?'Motor output':'Nitrous flow rate'));
    drawFlow(get('shot'),{value:draft.shot,shown:flowAt,seconds:draft.duration,unit:t(hybrid?'s full':'s to empty'),words:['Longer','Stronger'].map(k=>t(k))});
    (hybrid?drawMotor:drawJet)(get('plot-shot'),draft.shot);
    get('shot-info').textContent=t(hybrid?'Brake to charge · W + Shift':'One bottle per race · Hold W + Shift');
  }
  function showDisc(){
    const earned=v=>rearTyre({rearFriction:v}).charge/rearTyre({rearFriction:100}).charge;
    const ratio=earned(draft.rearFriction);
    get('charge-rate').textContent=Math.round(100*ratio)+'%';
    drawFriction(friction,draft.rearFriction,discAt,['Slip','Grip','Drag'].map(k=>t(k)),{ratio:earned(Math.round(discAt)),figure:percent(ratio),unit:'N₂O'});
  }
  const dial=get('brakeSensitivity');
  for(const slider of panel.querySelectorAll('input[type=range]')){
    bindWheel(slider,direction=>{
      hold(false);
      const before=slider.value;
      if(direction>0)slider.stepUp();else slider.stepDown();
      if(slider.value!==before)slider.dispatchEvent(new Event('input',{bubbles:true}));
    },()=>!slider.disabled);
  }
  const brakeKey=bindBrake(dial,brakeSensitivity=>{
    draft=tune({...draft,brakeSensitivity});
    showHandling();
  },bindWheel);
  function showHandling(){
    const stockTyre=rearTyre({rearFriction:100}),tyreNow=rearTyre(draft);
    const brake=draft.brakeSensitivity;
    showDisc();
    // Against stock.
    for(const [k,ratio,full,more] of [['hold',tyreNow.grip/stockTyre.grip,1.5,true],['lost',tyreNow.scrub/stockTyre.scrub,2.7,false]]){
      const better=drawGauge(get('gauge-'+k),ratio,full,more),out=get('trade-'+k);
      out.textContent=percent(ratio);
      out.className=better===null?'':better?'better':'worse';
    }
    leanTag.lastElementChild.textContent=Math.round(tyreNow.lean*180/Math.PI)+'°';
    drawBrake(dial,brake,t('Stock 100%'));
    get('metric-brakeSensitivity').textContent=Math.round(brakeTravel(draft)*1000)+' ms';
    const response=['Gentler onset · same maximum force','Standard onset · same maximum force','Faster onset · same maximum force'];
    get('hint-brakeSensitivity').textContent=t(response[1+Math.sign(brake-100)]);
    // The whole setup stays in view, whichever page is open.
    for(const [part,v] of [[3,draft.rearFriction],[4,draft.brakeSensitivity],[5,draft.shot]]){
      const out=panel.querySelector(`[data-part="${part}"] output`);
      out.textContent=v+'%';out.classList.toggle('changed',v!==100);
    }
    const flow=get('flow');
    flow.value=draft.shot;
    flow.ariaValueText=draft.shot+'%';
    const power=flow.closest('.power-panel');
    power.style.setProperty('--fill',((draft.shot-flow.min)/(flow.max-flow.min)*100)+'%');
    power.style.setProperty('--at',(draft.shot-flow.min)/(flow.max-flow.min));
    get('tank-time').textContent=draft.duration.toFixed(1)+' s';
    // Both facts come from the race's own numbers, for the road width of the chosen circuit.
    const width=physics.trackWidth,plain=tune({car:draft.car}),from=sprayPoint(draft,width),path=[];
    widest(draft,width,from,path);
    // The line has the colour of the light on this T's own finish.
    const light=kart.kartRoot.getObjectByName('NitroLine')?.material.uniforms?.colour?.value,colour=light?'#'+light.getHexString():'#ff5a26';
    const push=draft.thrust/1.5,stockPush=plain.thrust/1.5;
    drawBend(get('plot-flow'),{...BEND,width,path,from,stock:sprayPoint(plain,width),push,colour,flat:whole});
    drawBeam(get('plot-launch'),{push,stock:stockPush,colour,flat:whole});
    get('fact-bend').textContent=Math.round(from*100)+'%';
    // The seconds go from white at the slowest flow to red at the quickest.
    const time=launch(draft),slow=launch(tune({...draft,shot:+flow.min})),quick=launch(tune({...draft,shot:+flow.max}));
    get('fact-launch').textContent=time.toFixed(2)+' s';
    if(whole){
      const say=(id,v,unit)=>{get(id).innerHTML=v+`<small>${unit}</small>`};
      say('tank-launch-now',time.toFixed(2),'s');say('tank-top-now',Math.round(topSpeed(draft)),'km/h');say('tank-bend-now',Math.round(from*100),'%');say('tank-time-now',draft.duration.toFixed(1),'s');get('flow-now').textContent=draft.shot+'%';
    }
    get('fact-launch').style.setProperty('--heat',(slow-time)/(slow-quick)*100+'%');
  }
  get('flow').oninput=e=>{
    draft=tune({...draft,shot:+e.target.value});
    showHandling();
  };
  let labKit;
  function refresh(){
    const shown=modeKit(peek??draft,physics.state.basic);
    labKit=shown;
    const own={2:[['Front splitter',['Short','Sport','Flicks']],['Side skirts',['Slim','Standard','Flared']],['Ducktail',['Low','Sport','Raised']]],
      4:[['Front splitter',['Short','Sport','Flicks']],['Side skirts',['Slim','Standard','Flared']],['Rear wing',['Tail lip','Low wing','Swan neck']]]}[draft.car];
    panel.querySelectorAll('.aero-kit:not(.drift-kit) > div').forEach((row,i)=>{
      const [name,choices]=own?.[i]??parts[i].slice(1);
      row.firstElementChild.textContent=t(name);
      row.lastElementChild.setAttribute('aria-label',t(name));
      row.querySelectorAll('button').forEach((button,j)=>button.textContent=t(choices[j]));
    });
    for(const [k,,,,,unit] of fields){
      if(k==='shot')continue;
      get(k).value=shown[k];
      get('out-'+k).textContent=k==='damping'?(shown[k]/100).toFixed(2):shown[k]+unit;
    }
    for(const b of panel.querySelectorAll('[data-kit]'))
      b.setAttribute('aria-pressed',String(shown[b.dataset.kit]===+b.dataset.choice));
    // Each mode reads its own numbers from the shared kit.
    const basic=physics.state.basic,aero=basic?shown.basic:shown;
    const lean=aero.turnIn??aero.balance;
    if(aero.rear.stall>.05)get('out-wing').textContent+=' · '+t('stall');
    if(!basic&&aero.front.stall>.05)get('out-pitch').textContent+=' · '+t('stall');
    // O, S and Basic keep fixed front wing values, so these two angles would do nothing there.
    for(const k of ['pitch','plate'])get(k).closest('section').classList.toggle('unused',basic||!openWheel(draft.car));
    get('cd').textContent='Cd '+aero.cd.toFixed(3);
    get('cl').textContent='−Cl '+aero.load.toFixed(3);
    for(const [id,v] of [['straight',aero.top],['grip',aero.grip]]){
      const change=Math.round((v-1)*1000)/10;
      get(id).textContent=(change>0?'+':'')+change.toFixed(1)+'%';
      get(id).style.color=change<0?'#ff9a80':change>0?'#8fd3a0':'';
    }
    // G and H in Pro: which end lets go first. The others keep their single balance number.
    const loose=aero.oversteer??0;
    get('balance').textContent=t(!basic&&openWheel(draft.car)?(loose>.15?'Rear lets go first · Tail slides':loose<-.15?'Front lets go first · Pushes wide':'Both ends hold together · Balanced')
      :lean>.035?'Front bias · Sharper turn-in':lean<-.035?'Rear bias · Slower turn-in':'Balanced · Neutral turn-in');
    if(wide)lab.show(shown,basic);
    if(bike(draft.car))showHandling();
    else showFlow();
    graph();
    peekButton.disabled=!changed();
    peekButton.title=changed()?'':t('Change a part to compare');
    peekButton.setAttribute('aria-pressed',String(!!peek));
    peekButton.textContent=t(peek?'Showing stock':'Hold for stock · R');
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(+tab.dataset.mode===mode));
    panel.querySelector('.inlet').hidden=mode===0;
    panel.classList.toggle('mapped',mode===1||mode===4);panel.classList.toggle('clouds',mode!==0);
    get('model-note').hidden=mode===0||mode===4;
    get('floor-read').hidden=mode!==4;
    if(mode===4){
      const now=floorFlow(shown),base=floorFlow(tune({car:draft.car}));
      const show=(id,v,b,unit='')=>{
        get(id).innerHTML=`${v}${unit}<small>${t('Stock')} ${b}${unit}</small>`;
      };
      get('floor-note').textContent=t(openWheel(draft.car)&&!basic
        ?'1D teaching model with assumed values, not CFD. The diffuser here sets your downforce, corner limits and lap time.'
        :'1D teaching model. Set by front wing and diffuser only. Assumed values, not used in lap times here.');
      show('floor-speed',(now.throatSpeed*wind).toFixed(1),(base.throatSpeed*wind).toFixed(1),' m/s');
      show('floor-cp',now.throatCp.toFixed(2),base.throatCp.toFixed(2));
      show('floor-suction',now.suction.toFixed(2),base.suction.toFixed(2));
    }
    get('q-control').hidden=get('q-note').hidden=mode!==2;
    get('qcut').nextElementSibling.textContent=(+get('qcut').value).toFixed(2);
    get('wind').nextElementSibling.textContent=wind+' m/s';
    get('lab-hint').textContent=t(['Drag to rotate','Side view · Airflow →','Wingtip and wheel wakes · Drag to rotate','Pressure coefficient · Drag to rotate','Seen from below · Streamlines'][mode]);
    get('legend').innerHTML=(mode===2?'<div>'+t('Core Q*')+' <i></i> 0 — 6+</div>':'')+(ranges[mode]?scaleLegend():'');
    get('scales').hidden=!ranges[mode];
    get('legend').tabIndex=ranges[mode]?0:-1;
    for(const b of get('scales').querySelectorAll('[data-ramp]'))b.setAttribute('aria-pressed',String(+b.dataset.ramp===scale[0]));
    get('scales').querySelector('[data-bands]').setAttribute('aria-pressed',String(scale[1]));
  }
  // Legend shares its stops and its end values with the shader. Cp scales also mark ambient pressure at 0.
  function scaleLegend(){
    const [low,high]=ranges[mode],num=v=>(v<0?'−':v>0&&mode!==1?'+':'')+Math.abs(v);
    const side=wide?'bottom':'left',zero=mode===1?'':`<span style="${side}:${-low/(high-low)*100}%">0</span>`; // on the wide page the scale stands
    return `<div>${t({1:'Speed m/s',3:'Surface Cp',4:'Floor Cp'}[mode])}</div><i class="scale" style="background:${rampCss(...scale).replace('90deg',wide?'0deg':'90deg')}"></i><div class="ticks"><span style="${side}:0">${num(low)}</span>${zero}<span style="${side}:100%">${num(high)}</span></div>`;
  }
  // Hover opens the picker. Touch and keyboard open it through focus, so a mouse press must not leave focus behind.
  let pointer='mouse';
  const scaleKeyBox=get('scale-key');
  scaleKeyBox.onpointerdown=e=>{pointer=e.pointerType;e.stopPropagation()};
  scaleKeyBox.onmousedown=e=>{if(pointer==='mouse')e.preventDefault()};
  get('scales').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    scale='bands' in b.dataset?[scale[0],!scale[1]]:[+b.dataset.ramp,scale[1]];
    try{localStorage.setItem(scaleKey,JSON.stringify(scale))}catch{}
    refresh();
  };
  function close(){
    hideTip();
    hold(false);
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
    lab.reset();
    setSection(section);
    get('discard').focus({preventScroll:true});
  };
  get('discard').onclick=close;
  get('stock').onclick=()=>{ghostUntil=0;draft=tune({car:saved.car});refresh()};
  get('save-setup').onclick=()=>{
    saved=draft;
    try {localStorage.setItem(key,JSON.stringify(saved));}
    catch {open.textContent=t('Laboratory')+' · '+t('Session only');}
    apply();
    physics.setAutopilot(false);
    cancelCountdown();
    physics.resetToStart();
    close();
  };
  // The first touch of a front wing angle turns the camera to it. After that the view stays where the user puts it.
  let looking='';
  for(const [k] of fields)if(k!=='shot')get(k).oninput=e=>{
    draft=tune({...draft,[k]:+e.target.value});
    if(looking!==k&&(k==='pitch'||k==='plate')&&(mode===0||mode===3)){
      // From above, the endplates' angle and the front tyres they shield are both in view.
      azimuth=k==='plate'?1.15:.95;elevation=k==='plate'?7:mode===3?-1.7:1.6;
    }
    looking=k;
    refresh();
  };
  for(const b of panel.querySelectorAll('[data-kit]'))b.onclick=()=>{
    draft=tune({...draft,[b.dataset.kit]:+b.dataset.choice});
    turnTo(b.dataset.kit);
    refresh();
  };
  function turnTo(part){
    looking='';
    // On the wide page the nose stays on the left and the tail on the right, beside their instruments.
    if(wide||mode!==0&&mode!==3)return;
    azimuth={nose:.61,pod:1.36,tail:2.48,floor:2.92,slip:2.5}[part];
    // Wings pull with their underside, so the pressure map looks up at them.
    elevation={nose:mode===3?-1.7:2.7,pod:2.8,tail:mode===3?-1.7:2.4,floor:.46,slip:1.4}[part];
  }
  get('qcut').oninput=refresh;
  get('wind').oninput=e=>{wind=+e.target.value;refresh()};
  for(const tab of tabs)tab.onclick=()=>{
    mode=+tab.dataset.mode;
    azimuth=mode===2?2.35:mode===4?1.57:1;
    elevation=mode===4?-11:2.4;
    refresh();
  };
  viewport.onpointerdown=e=>{viewport.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
  viewport.onpointermove=e=>{
    if(!drag||mode===1)return;
    azimuth-=(e.clientX-drag[0])*.009;
    const [low,high]=mode===4?[-20,-1.5]:mode===3?[-4,10]:[.2,10];
    elevation=Math.max(low,Math.min(high,elevation+(e.clientY-drag[1])*(mode===4?.06:.03)));
    drag=[e.clientX,e.clientY];
  };
  viewport.onlostpointercapture=()=>{drag=null};
  window.addEventListener('keydown',e=>{
    if(panel.hidden)return;
    e.stopImmediatePropagation();
    if(e.target===dial)brakeKey(e);
    if(e.target===friction)frictionKey(e);
    if(e.target===get('shot'))flowKey(e);
    if(wide)lab.key(e);
    if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey&&!e.altKey||e.target===peekButton&&(e.key===' '||e.key==='Enter')){e.preventDefault();hold(true)}
    if(e.key==='Escape'){e.preventDefault();if(!hideTip())close();}
  },true);
  window.addEventListener('keyup',e=>{if(e.code==='KeyR'||e.key===' '||e.key==='Enter')hold(false)},true);
  window.addEventListener('blur',()=>hold(false));
  // Any other control ends the comparison first, so a click always changes the own kit.
  panel.addEventListener('pointerdown',e=>{if(e.target!==peekButton&&e.target.closest('button,input,[data-control]'))hold(false)},true);
  peekButton.onpointerdown=e=>{peekButton.setPointerCapture(e.pointerId);hold(true)};
  peekButton.onlostpointercapture=()=>hold(false);
  peekButton.oncontextmenu=e=>e.preventDefault();
  // The bike between its three instruments, on the same endless plane as G and H.
  function lookAtBike(){
    const at=n=>panel.querySelector(`[data-field="${n}"]`).getBoundingClientRect(),head=header.getBoundingClientRect();
    return {background:0x060708,lines:[0x55585c,0x2a2c2f],glass:false,room:{left:at(3).right+20,right:at(4).left-20,top:head.bottom+10,bottom:at(5).top-14}};
  }
  showcase.lab=(renderer,time)=>{
    if(panel.hidden)return false;
    const opacity=section===3&&ghostUntil ? (discHeld?1:Math.max(0,Math.min(1,(ghostUntil-performance.now())/420))) : 0;
    leanTag.style.opacity=opacity;
    // The disc glides to its value after a step of the wheel, a key or a reset.
    const now=performance.now(),passed=now-discTime;discTime=now;
    if(wide)lab.tick(now);
    if(section===2&&!flowHeld&&flowAt!==draft.shot){
      const left=(draft.shot-flowAt)*Math.exp(-passed/55);
      flowAt=draft.shot-(Math.abs(left)<.04?0:left);
      showFlow();
    }
    if(section===3&&!discHeld&&discAt!==draft.rearFriction){
      const left=(draft.rearFriction-discAt)*Math.exp(-passed/55);
      discAt=draft.rearFriction-(Math.abs(left)<.04?0:left);
      showDisc();
    }
    draw(renderer,viewport.getBoundingClientRect(),time,mode,labKit,wind,azimuth,elevation,+get('qcut').value,scale,physics.state.basic?(peek??draft).basic:peek??draft,section===3?-rearTyre(draft).lean:0,opacity,wide?lab.look():whole?lookAtBike():null);
    return true;
  };
  // T: what the last slide earned, shown beside the bottle for a moment.
  const note=document.createElement('em');note.className='earned';note.setAttribute('aria-live','polite');meter.append(note);
  let noteTimer;
  function earned(d){
    note.textContent=d.result>0?(Math.round(d.last*100)?'+'+Math.round(d.last*100):t('Tank full')):t('Lost');
    note.classList.toggle('lost',d.result<0);note.classList.add('on');
    clearTimeout(noteTimer);noteTimer=setTimeout(()=>note.classList.remove('on'),1100);
  }
  const update=s=>{
    if(s.drift?.result){if(s.drift.result>0||s.railHitCooldown>0)earned(s.drift);s.drift.result=0}
    const hybrid=s.setup.car===3;
    const status=hybrid?t(s.regenerating?'Regen':s.spraying?'Assist':'Battery'):'N₂O';
    const tag=meter.querySelector('span');
    if(tag.textContent!==status)tag.textContent=status;
    meter.classList.toggle('recovering',hybrid && !!s.regenerating);
    const left=Math.ceil(s.nitro*100);
    meter.style.setProperty('--charge',s.nitro);
    meter.classList.toggle('spraying',!!s.spraying);
    if(meter.ariaValueNow!==String(left)){meter.ariaValueNow=left;meter.querySelector('b').textContent=left}
    meter.hidden=s.autopilot||s.raceFinished;
  };
  update.selectCar=selectCar;
  update.refreshMode=apply;
  return update;
}
