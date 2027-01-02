const say=(zh,en)=>document.documentElement.lang==='zh-CN'?zh:en;
const tips={
  motor:['混动 · 制动回收','Hybrid · Regenerative braking',
    '每场从 0% 起步。前进时踩刹车回收电量，松油不充电。按住 W + Shift 用电助推。电机输出越高，加速越强，满电能用的时间越短。',
    'Start each race at 0%. Brake while moving forward to charge. Coasting earns nothing. Hold W + Shift for electric assist. Higher output delivers more acceleration for less time.'],
  flow:['喷射率 · 同一罐，猛一点还是久一点','Flow rate · The same bottle, stronger or longer',
    '往右转，每一下推得更猛，但很快喷完。往左转，推得轻一些，能喷更久。一罐的总量不变：下面那束光，越粗就越短。先用 60 和 150 各跑一场，感受两头的区别。',
    'Turn right and it pushes harder but is soon empty. Turn left and it pushes less for longer. The bottle holds the same either way: the thicker the jet below, the shorter it is. Drive a race at 60 and one at 150 to feel both ends.'],
  try:['自己试一试 · 80 和 150','Try it yourself · 80 and 150',
    '先调到 80 跑一场：车尾容易滑，弯里容易冲出去，但氮气攒得快。再调到 150 跑一场：抓得住，可是一漂减速就很明显，弯里的速度留不住。这两头最好分辨，亲手感受过，再回中间找自己顺手的位置。',
    'Drive a race at 80 first: the rear slips, the bike wants to leave the bend, but nitrous comes quickly. Then one at 150: it holds, yet every drift slows it down and the speed is gone by the exit. These two ends are the easiest to tell apart. Once you have felt both, look for your own place in between.'],
  hold:['弯里抓地 · 和原厂比','Grip in bends · Against stock',
    '抓得越牢，弯里越不容易滑出去。120 到顶，再往上抓地不变，漂移时减速更多，氮气也攒得更慢。',
    'The better it holds, the less it slides out of a bend. It peaks at 120. Beyond that the grip stays the same, while a drift slows the bike more and earns less nitrous.'],
  lost:['漂移掉速 · 和原厂比','Speed lost · Against stock',
    '漂移的时候，速度丢得多快。负数是好事，说明车更滑、更能保住速度。超过 120 以后抓地不再涨，它还会继续变大。',
    'How quickly a drift eats speed. Below zero is good: the bike glides and keeps its speed. Beyond 120 the grip stops rising, but this goes on growing.'],
  earn:['蓄氮速度 · 和原厂比','Nitrous earned · Against stock',
    '漂移的时候，氮气攒得多快。后轮越滑，车尾甩得越开，攒得越快，代价是过弯要更慢。',
    'How quickly a drift fills the tank. A looser rear steps out further and earns faster. The price is a slower bend.'],
  tank:['满罐能够喷射的秒数','Seconds a full tank lasts',
    '一直按住 Shift，从满罐喷到空要多久。喷射率越大，空得越快。',
    'How long a full tank lasts with Shift held down. The bigger the flow, the sooner it is empty.'],
  spray:['弯道 · 喷射率越高，越难在漂移时用上氮气','Bends · A big flow is hard to use while drifting',
    '喷得越猛，弯里剩下的抓地力越少，只能更晚喷，这是高喷射率的代价。满罐时，过了这个位置再喷，车能干净地出弯，再早就会被推到外侧护栏。空心圆是原厂的位置。这里按 90 度弯、从中线入弯来算，路宽用现在选的赛道。真实的弯有长有短，适合拿来比较喷射率，不是每个弯的准确位置。',
    'The harder it pushes, the less grip is left for the bend, so you have to wait longer. That is the price of a big flow. With a full tank, spray from this point on and the bike comes out clean. Any earlier and it is pushed into the outer rail. The empty ring is the factory setup. Worked out for a 90 degree bend entered on the centre line, with the road width of the chosen circuit. Real bends differ, so use it to compare flows, not as the exact spot in every bend.'],
  fastest:['极速 · 满罐喷完能到多快','Top speed · What a full tank gives',
    '平地直道上跑到最快，再把满罐氮气一口气喷完，能冲到的最高速度。不喷的时候是 205 km/h。喷射率越高冲得越快，但罐也空得越快。上下坡和弯道会不一样。',
    'Flat out on a level straight, then a full tank opened until it is empty. Without nitrous it is 205 km/h. A bigger flow goes faster but empties the tank sooner. Slopes and bends change it.'],
  launch:['直道 · 喷射率越低，直线加速越弱','Straights · A small flow is weak in a straight line',
    '低喷射率在弯里好用，代价是直道上推得不够猛。这里是从起步加速到 100 km/h 的时间：灯灭后按住 W 和 Shift，用开局自带的 30% 氮气，越短，喷出来那一下越猛。光条旁的短线是原厂的长度。',
    'A small flow is handy in bends. The price is a softer push on the straights. This is the time from the grid to 100 km/h, holding W and Shift from lights out with the 30% of nitrous you start with. The shorter it is, the harder the kick. The short mark beside the light is the factory length.'],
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
    'Cp 是局部静压相对来流静压的差值除以来流动压。色条上的 0 就是来流压力，负数是低压，也就是吸力，正数是高压。转动车辆，比较翼面上下两侧。车身的颜色来自按这台车形状算出的无粘气流，机翼用面元法算，大小对上面板里的下压力。摩擦没有算，车尾和轮子后面按实测的低压补上。单个色块不能代表整车下压力。',
    'Cp is local static pressure minus freestream pressure, divided by freestream dynamic pressure. On the scale 0 is ambient, negative is lower pressure (suction), positive is higher. Rotate to compare wing surfaces. The body shows frictionless flow solved for the shape of this car. The wings use a panel method, sized to the downforce on the panel. Friction is not solved: behind the car and the wheels the pressure is set from measurements. A single patch cannot measure total downforce.'],
  speed:['速度截面 · 看尾流','Velocity slice · Read the wake',
    '颜色表示局部速度大小，对照色条，数字越大越快，单位 m/s。固定来流，对比尾翼后方低速区的宽度和位置。这里只是侧视示意，不能据此直接读出车辆极速。',
    'Read the scale in m/s: higher numbers are faster. Hold inlet speed fixed and compare the width and position of the slow wake behind the wing. This side-view illustration does not measure vehicle top speed.'],
  under:['车底气流 · 底板怎么吸住车？','Underbody · How does the floor pull?',
    '通道越窄，空气越快，压力越低。黄色气流沿流线前进，拉得越长、跑得越快就是流速越高。颜色越靠色条的负数一头，吸力越强，0 表示和外界压力相同。试试把前翼从双层改成三层，看底板的颜色往哪边移。',
    'Air speeds up where the channel narrows, and its pressure drops. The yellow pulses stretch and run faster where the air is faster. The more negative on the scale, the stronger the suction. 0 is ambient. Switch the front wing from Twin to Cascade and watch which way the colors move.'],
  wind:['来流速度 · 风洞条件','Inlet speed · Test conditions',
    '风洞里吹向赛车的空气速度。增大后，速度色带和车底流速会变化。对比两种空套时保持一致。它不会改变赛道上的车速。',
    'The air speed approaching the car. Increasing it changes the velocity colors and underbody speeds. Keep it fixed between setups. It does not change driving speed.'],
  wing:['尾翼攻角 · 直道还是弯道？','Wing angle · Straights or corners?',
    '层数决定这片尾翼能给多少下压力，攻角在范围内微调。攻角越大，下压力和阻力都越大。太陡时气流贴不住翼面，下压力反而减少，阻力继续增加，这叫失速：单层约 10°、双层约 12°、三层约 17° 开始。零度也有下压力，因为翼型本身是弯的。只加大尾翼，前轮会先撑不住，快弯推头，过弯不会更快，要配大一点的前翼。下压力随攻角和层数怎么变，是用面元法算的，赛道上和压力图里是同一个结果。失速角和阻力是游戏设定，不是 CFD。',
    'Elements set how much downforce the wing can give. The angle tunes within that range and adds drag too. Too steep and the flow lets go: downforce falls while drag keeps rising. That is stall, from about 10° with one element, 12° with two, 17° with three. The wing still presses at 0°, because its section is curved. With a bigger rear wing alone the front lets go first: the car pushes wide and corners no faster. Give it a bigger front wing too. How downforce follows angle and elements is solved with a panel method, the same result on the track and on the pressure map. Stall angles and drag are game tuning, not CFD.'],
  pitch:['前翼俯仰角 · 车头听不听话','Front wing angle · Does the nose obey?',
    '角度越大，前翼下压力越大，车头越容易转进弯，阻力也越大，进车底的空气越少。用它微调：快弯里推头就加一点，车尾滑出去就减一点。太陡会失速：单层约 9°、双层约 11°、三层约 12° 开始。下压力用面元法算，贴近地面的影响也在里面，赛道上用的就是它。失速角和阻力是游戏设定，不是 CFD。',
    'More angle gives more front downforce and a nose that turns in more easily, but adds drag and leaves less air for the floor. Use it to fine-tune: in fast bends, add a little if the car pushes wide, take some off if the tail slides. Too steep and it stalls, from about 9° with one element, 11° with two, 12° with a cascade. Downforce is solved with a panel method, the nearby road included, and the track uses that result. Stall angles and drag are game tuning, not CFD.'],
  plate:['端板外扩角 · 用涡推开前轮的乱流','Endplate outwash · A vortex against tyre wake',
    '端板后缘往外张，会卷起一股涡，把前轮的乱流推到车外：前轮阻力变小，进车底的空气更干净。但涡自己也要消耗能量，这就是诱导阻力，角度越大涨得越快，前翼自己的下压力也会少一点。翼片越多，涡越强，需要的角度越小。在表面压力里看前轮的红色：越淡，阻力越小。这是 G、H 进阶模式的游戏设定，不是 CFD。',
    'Turning the rear edge of the endplate outward rolls up a vortex that pushes the front tyre wake away from the car: less tyre drag and cleaner air for the floor. The vortex itself costs energy, which is induced drag. That cost grows quickly with angle, and the wing loses a little downforce. More elements make a stronger vortex and need less angle. In the pressure view, watch the red on the front tyres: paler means less drag. Game tuning for G and H in Pro, not CFD.'],
  wingdrag:['翼片的风阻 · 下压力的代价','Air drag of the wing · What downforce costs',
    '这片翼带来的风阻，和下压力用同一把刻度，前后翼也用同一把，可以直接比。彩色的针走得远、深色的针走得近，说明这片翼划算。端板把前轮的乱流推开，省下的风阻也算在前翼里，所以小翼片可能低于 0。这是 G、H 的游戏设定，不是 CFD。',
    'The drag this wing brings, on the same scale as its downforce. Both wings share the scale, so they can be compared. A coloured needle far along with the dark one close to zero is a wing that pays. Drag saved by pushing the front tyre wake aside counts for the front wing, so a small one can fall below 0. Game tuning for G and H, not CFD.'],
  grip:['高速弯抓地力 · 相对原厂','Fast corner grip · Relative to stock',
    '这是游戏的高速弯抓地指标。G、H 进阶模式里，前轮和后轮谁先撑不住，就由谁决定。前轮先撑不住是推头，后轮先撑不住是甩尾：车头先往里扎，车尾再甩向外侧，点一下刹车就能收回来。正数表示提升。它随实际速度和弯道曲率起作用，提升 10% 不等于圈速快 10%。',
    'A game estimate. For G and H in Pro the end that lets go first decides: front first pushes wide, rear first slides the tail: the nose tucks in, then the tail swings wide, and a tap on the brake catches it. Positive means more grip. Its effect depends on speed and curvature. A 10% gain does not mean a 10% faster lap.'],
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
