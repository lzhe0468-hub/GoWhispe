// Dimensionless game tuning, calibrated around the original kart.
export const stock = { nose:1,pod:1,tail:1,floor:1,wing:8, spring:100, damping:70, shot:100 };
export const parts = [
  ['nose','Front wing',['Single','Twin','Cascade'],['Nose0','NoseWing','Nose2']],
  ['pod','Sidepods',['Slim','Standard','Outwash'],['Pod0','Pod1','Pod2']],
  ['tail','Rear wing',['Sprint','Standard','Dual'],['Tail0','Adjustable wing','Tail2']],
  ['floor','Diffuser',['Off','Standard','Extended'],[null,'Floor1','Floor2']]
];
export const fields = [
  ['wing','Rear wing angle',0,20,1,'°'],
  ['spring','Spring stiffness',60,150,5,'%'],
  ['damping','Damping ratio ζ',35,110,5,'%'],
  ['shot','Nitrous flow rate',60,150,5,'%']
];
export function tune(input = {}) {
  const setup = {car:[1,2,3].includes(input?.car)?input.car:1};
  for (const [key,,min,max,step] of fields) {
    const v = Number.isFinite(input?.[key]) ? input[key] : stock[key];
    setup[key] = Math.min(max, Math.max(min, step*Math.round(v/step)));
  }
  const {wing,spring,damping,shot} = setup;
  for(const [k] of parts) setup[k]=[0,1,2].includes(input?.[k])?input[k]:stock[k];
  // Relative to the original twin front, standard pods, rear and floor.
  const n=setup.nose-1,p=setup.pod-1,r=setup.tail-1,f=setup.floor-1;
  const rearEffect=1+.32*r;
  const cd=.54+.034*n+.021*p+.039*r+.026*f+.00048*wing**2*rearEffect;
  const load=.2+.035*wing*rearEffect+(.076*n+.041*p+.047*r+.082*f+.018*p*Math.max(0,f))*(.6+.4*Math.min(1,wing/8));
  const balance=.074*n-.028*f-.043*r-.006*(wing-8)*rearEffect;
  // A mismatched axle pair loses usable grip. Extra downforce helps less and less while its drag keeps growing,
  // so each circuit has its own best kit. Cars.js applies this same number to the corner limits.
  const grip=(load/.48)**.2*(1-.62*Math.abs(balance));
  // Basic mode keeps the grip curve of v2.0.
  const basicGrip=1+.26*Math.tanh((load-.48)*2.3)-.62*Math.abs(balance);
  return {...setup,cd,load,balance,grip,basicGrip,top:Math.cbrt(.57072/cd),
    response: Math.sqrt(spring/100)*(1-(damping-70)*.002),
    curb:1+(spring-100)*.006+Math.abs(damping-70)*.005,
    duration:450/shot, thrust:shot/100};
}
export function fitAero(root, setup){
  const formula=root.getObjectByName('GW-01'), prototype=root.getObjectByName('GW-02'), hybrid=root.getObjectByName('GW-03');
  if(formula||prototype||hybrid){
    if(formula)formula.visible=setup.car===1;
    if(prototype)prototype.visible=setup.car===2;
    if(hybrid)hybrid.visible=setup.car===3;
    root=setup.car===2?prototype:setup.car===3?hybrid:formula;
    if(!root)return;
  }
  for(const [key,,,names] of parts){
    // Models without alternate shapes keep their standard part on screen.
    const shown=names[setup[key]]===null||root.getObjectByName(names[setup[key]])?setup[key]:1;
    names.forEach((name,i)=>{
    if(!name)return;
    const node=root.getObjectByName(name);
    if(!node)return;
    node.visible=i===shown;
    if(key==='tail')node.rotation.x=setup.wing*Math.PI/180;
    });
  }
}
export function suspension(s,dt,target,setup) {
  const w=14*Math.sqrt(setup.spring/100);
  // Substep the damped spring for stable response at low frame rates.
  const n=Math.ceil(dt*120);
  for(let i=0;i<n;i++){
    s.rate+=((target*100/setup.spring-s.angle)*w*w-2*setup.damping/100*w*s.rate)*dt/n;
    s.angle+=s.rate*dt/n;
  }
}