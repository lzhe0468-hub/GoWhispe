import assert from 'node:assert/strict';
import {tune} from '../src/physics/Setup.js';
import {floorFlow,speedAt,STATIONS} from '../src/physics/Floor.js';
const near=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,a+' vs '+b);

// A straight channel at freestream speed has no pressure change.
const pipe=floorFlow(tune({floor:0}),{inflow:1,exit:1,inlet:1});
for(const cp of pipe.cp)near(cp,0);
near(pipe.suction,0);

// The paper exercise: 4.0 and 3.2 kg/s, rho 1.2, throat 0.05 m2, 50 m/s.
const cp=m=>1-(m/(1.2*.05)/50)**2;
near(cp(4),-.7778,1e-4);near(cp(3.2),-.1378,1e-4);
near(floorFlow(tune(),{inflow:4/3,exit:1}).throatCp,cp(4));

const rows=[];
for(let car=1;car<4;car++)for(let nose=0;nose<3;nose++)for(let floor=0;floor<3;floor++){
  const f=floorFlow(tune({car,nose,floor}));
  assert.equal(f.cp.length,STATIONS);
  for(let i=0;i<STATIONS;i++){
    near(f.speed[i]*f.height[i],f.flow);        // mass
    near(f.cp[i]+f.speed[i]**2,1);              // Bernoulli
    near(speedAt(f,f.z[i]),f.speed[i],1e-6);    // arrows use the same speeds
  }
  // Independent integration of the displayed Cp reproduces the readout.
  let sum=0;for(let i=0;i<STATIONS;i++)sum-=f.cp[i]*(i&&i<STATIONS-1?1:.5)/(STATIONS-1);
  near(sum,f.suction);
  if(car===1)rows.push({nose,floor,throatV:+f.throatSpeed.toFixed(3),throatCp:+f.throatCp.toFixed(3),suction:+f.suction.toFixed(3)});
}
const s=(nose,floor)=>rows.find(r=>r.nose===nose&&r.floor===floor).suction;
for(let i=0;i<3;i++){
  assert(s(0,i)>s(1,i)&&s(1,i)>s(2,i));   // assumed trend: more wing, less floor air
  assert(s(i,2)>s(i,1)&&s(i,1)>s(i,0));   // longer diffuser, more suction, no stall yet
}
console.table(rows);
console.log('PASS mass, Bernoulli, straight channel, paper exercise, map integral = readout');
