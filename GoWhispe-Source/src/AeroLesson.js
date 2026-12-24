import {t} from './i18n.js';
import {tune} from './physics/Setup.js';
import {createKartPhysicsController} from './physics/KartPhysicsController.js';
import { drive } from './physics/Driver.js';

const say=(zh,en)=>document.documentElement.lang==='zh-CN'?zh:en;
const tips={
  q:['Q 准则 · 哪里有涡？','Q criterion · Where is the swirl?',
    '在不可压流动中，Q > 0 表示局部旋转强于变形。这里用无量纲 Q* 显示模拟涡核，蓝色较低，红色较高。固定风速和阈值，对比尾翼两端的颜色。红色多不能单独证明阻力更大。',
    'For incompressible flow, Q > 0 means rotation dominates strain. This preview colors modeled vortex cores by normalized Q*: blue is lower, red higher. Compare the wingtips at equal wind and threshold. Red alone cannot tell you drag.'],
  cut:['Q* 阈值 · 显示筛选','Q* threshold · Display filter',
    '调高阈值，弱涡会消失，保留的涡核会变细。调低可看到更多弱尾迹。试试从 0.40 调到 1.50，观察 Cd 和 −Cl 保持不变。这个滑块只改变显示。',
    'Raise the threshold to hide weak cores and narrow the remaining ones. Lower it to reveal more wake. Move from 0.40 to 1.50 and watch Cd and −Cl stay fixed. Only the display changes.'],
  cd:['Cd · 阻力系数','Cd · Drag coefficient',
    '相同空气密度、速度和参考面积下，Cd 越大，空气阻力越大。游戏里 Cd 增大会降低直道极速。把尾翼从 0° 调到 20°，对比极速降幅。',
    'At equal density, speed and reference area, higher Cd means more drag. In this game that reduces straight-line top speed. Raise the wing from 0° to 20° and check the speed loss.'],
  cl:['Cl · 为什么显示 −Cl？','Cl · Why show −Cl?',
    '这里向上为正升力，赛车向下的力对应负 Cl。面板显示 −Cl，数值越大，同速同条件下的下压力越大。高速弯通常更稳，但前后失衡会抵消部分收益。',
    'Lift is positive upward here, so downforce gives negative Cl. A larger displayed −Cl means more downforce at equal speed, density and area. This can improve fast-corner grip, but poor balance costs grip.'],
  cp:['Cp · 表面压力系数','Cp · Surface pressure coefficient',
    'Cp 是局部静压相对来流静压的差值除以来流动压。色条上的 0 就是来流压力，往左是低压，也就是吸力，往右是高压。转动车辆，比较翼面上下两侧。单个色块不能代表整车下压力。',
    'Cp is local static pressure minus freestream pressure, divided by freestream dynamic pressure. On the scale 0 is ambient, left is lower pressure (suction), right is higher. Rotate to compare wing surfaces. A single patch cannot measure total downforce.'],
  speed:['速度截面 · 看尾流','Velocity slice · Read the wake',
    '颜色表示局部速度大小，对照色条，左慢右快，单位 m/s。固定来流，对比尾翼后方低速区的宽度和位置。这里只是侧视示意，不能据此直接读出车辆极速。',
    'Read the scale: left is slow, right is fast, in m/s. Hold inlet speed fixed and compare the width and position of the slow wake behind the wing. This side-view illustration does not measure vehicle top speed.'],
  under:['车底气流 · 底板怎么吸住车？','Underbody · How does the floor pull?',
    '通道越窄，空气越快，压力越低。黄色气流沿流线前进，拉得越长、跑得越快就是流速越高。颜色越靠色条左端，吸力越强，0 表示和外界压力相同。试试把前翼从双层改成多层，看底板的颜色往哪边移。',
    'Air speeds up where the channel narrows, and its pressure drops. The yellow pulses stretch and run faster where the air is faster. The further left on the scale, the stronger the suction. 0 is ambient. Switch the front wing from Twin to Cascade and watch which way the colors move.'],
  wind:['来流速度 · 风洞条件','Inlet speed · Test conditions',
    '风洞里吹向赛车的空气速度。增大后，速度色带和车底流速会变化。对比两种空套时保持一致。它不会改变赛道上的车速。',
    'The air speed approaching the car. Increasing it changes the velocity colors and underbody speeds. Keep it fixed between setups. It does not change driving speed.'],
  wing:['尾翼攻角 · 直道还是弯道？','Wing angle · Straights or corners?',
    '提高攻角会同时增加阻力和下压力。直道可能损失时间，高速弯可能追回时间。先猜哪种更快，再运行左侧尾翼实验。',
    'Increasing angle adds both drag and downforce. You can lose time on straights and recover it in fast corners. Predict the winner, then run the wing test.'],
  grip:['高速弯抓地力 · 相对原厂','Fast corner grip · Relative to stock',
    '这是游戏的高速弯抓地指标，综合下压力和前后平衡。正数表示提升。它随实际速度和弯道曲率起作用，提升 10% 不等于圈速快 10%。',
    'A game estimate combining load and aero balance. Positive means more grip. Its effect depends on speed and curvature. A 10% gain does not mean a 10% faster lap.'],
  top:['极速 · 相对原厂','Top speed · Relative to stock',
    '这是游戏按阻力系数估算的直道极速变化。负数表示比原厂慢。直道过短时，车辆可能还没达到极速就进弯了。',
    'Estimated straight-line speed change from drag. Negative means slower than stock. A short straight may end before the car reaches top speed.']
};

export function explain(panel){
  const tip=document.createElement('aside');
  tip.id='aero-tip';
  tip.setAttribute('role','tooltip');
  tip.hidden=true;
  document.body.append(tip);
  let anchor;
  function hide(){
    if(!anchor)return false;
    anchor.removeAttribute('aria-describedby');
    anchor=null;
    tip.hidden=true;
    return true;
  }
  function show(el){
    hide();
    anchor=el;
    const [zh,en,z,e]=tips[el.dataset.tip];
    tip.innerHTML='<strong>'+say(zh,en)+'</strong>'+say(z,e);
    el.setAttribute('aria-describedby',tip.id);
    tip.hidden=false;
    const r=el.getBoundingClientRect();
    tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,r.left+r.width/2-tip.offsetWidth/2))+'px';
    tip.style.top=Math.max(8,r.bottom+tip.offsetHeight+16<innerHeight?r.bottom+8:r.top-tip.offsetHeight-8)+'px';
  }
  for(const el of panel.querySelectorAll('[data-tip]')){
    if(el.tagName!=='BUTTON')el.tabIndex=0;
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(el)});
    el.addEventListener('pointerleave',e=>{if(anchor===el&&e.pointerType==='mouse')hide()});
    el.addEventListener('focus',()=>show(el));
    el.addEventListener('blur',()=>{if(anchor===el)hide()});
    el.addEventListener('click',()=>show(el));
  }
  document.addEventListener('pointerdown',e=>{if(!anchor?.contains(e.target))hide()},true);
  window.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);
  return hide;
}

// A separate controller has no keyboard listeners, ghost recorder or race callbacks.
export async function wingTest({track,manifest,road},draft,basic=false){
  const game=await createKartPhysicsController(track,manifest,road,false);
  try{
    game.setBasic(basic);
    return [0,20].map(wing=>{
      game.resetToStart();
      const s=game.state;
      s.setup=tune({...draft,wing});
      game.notifyLightsOut();
      const marks=[0];
      for(let i=0;i<7200&&!s.lapTimes.length;i++){
        if(basic)game.setTouchKey('forward',true);else drive(game);
        game.stepPhysics(1/60);
        if(marks.length<3&&s.lapDistance>=track.total_length_m*marks.length/3)marks.push(s.currentLapTime);
      }
      if(!s.lastLapValid||marks.length!==3)throw Error('Incomplete test lap');
      return {setup:s.setup,values:[marks[1],marks[2]-marks[1],s.lastLapTime-marks[2],s.lastLapTime]};
    });
  }finally{game.world.free()}
}

export function renderTest(box,rows,title,angle,basic=false){
  const [a,b]=rows;
  const diff=b.values.map((v,i)=>v-a.values[i]);
  const delta=diff[3];
  const winner=delta<0?'B':'A';
  const gap=Math.abs(delta).toFixed(3);
  const summary=Math.abs(delta)<.0005?say('两组同速','Tie'):say(winner+' 快 '+gap+' 秒',winner+' faster by '+gap+' s');
  const splitNames=say(['前段','中段','后段'],['first','middle','last']);
  const insight=diff.slice(0,3).map((d,i)=>{
    const name=splitNames[i];
    if(Math.abs(d)<.0005)return name+say('持平',' tied');
    const value=Math.abs(d).toFixed(3);
    return name+say((d<0?'快 ':'慢 ')+value+' 秒',(d<0?' gained ':' lost ')+value+' s');
  }).join(say('，',', '));
  const cell=(v,i)=>'<td class="'+(Math.abs(diff[i])<.0005?'':(diff[i]<0)===(v===b)?'win':'')+'">'+v.values[i].toFixed(3)+'</td>';
  box.innerHTML='<div class="test-line"><strong>'+t(title)+' · '+t(basic?'Basic':'Pro')+'　·　'+summary+'</strong><button id="end-test">'+say('收起','Close')+'</button></div>'+
    '<table><thead><tr><th>'+say('试装','Preview')+'</th><th>Cd</th><th>−Cl</th>'+say('<th>前段</th><th>中段</th><th>后段</th><th>整圈 / 秒</th>','<th>First</th><th>Middle</th><th>Last</th><th>Lap / s</th>')+'</tr></thead><tbody>'+
    rows.map((v,i)=>'<tr><th><button data-trial="'+i+'" aria-pressed="'+(v.setup.wing===angle)+'">'+(i?'B · 20°':'A · 0°')+'</button></th><td>'+v.setup.cd.toFixed(3)+'</td><td>'+v.setup.load.toFixed(3)+'</td>'+v.values.map((_,j)=>cell(v,j)).join('')+'</tr>').join('')+
    '</tbody></table><div class="test-insight">'+say('B 相对 A　','B vs A　')+insight+'</div><p>'+(basic?say('基础模式：仅改变尾翼攻角，静止起步只按 W，按里程三等分，青色更快。这个模式没有过弯限速。不转向时，下压力让车少往外漂；转向熟练后，差别主要来自阻力。结果不计入纪录。','Basic mode. Only wing angle changes. Standing start, W only, equal distance thirds. Cyan wins each column. There is no corner limit here. Without steering, downforce keeps the car from drifting wide. Steered well, the difference is mostly drag. No records saved.'):say('进阶模式：仅改变尾翼攻角，静止起步，模拟车手按弯道限速收油和刹车，按里程三等分，青色更快。点 A / B 试装，比较云图和系数，再换赛道复测。结果不计入纪录。','Pro mode. Only wing angle changes. Standing start. A simulated driver lifts and brakes for the corner limits. Equal distance thirds. Cyan wins each column. Preview A / B, compare the map and coefficients, then try another track. No records saved.'))+'</p>';
}