import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('src/audio/RaceMusic.js','utf8').replace(/^import .*$/gm,'').replace(/\{ beat: beatURL.*?\}/,'{}');
const {mixFor}=await import('data:text/javascript,'+encodeURIComponent(src));
const at=(speed,more={})=>mixFor({speed,lapCount:1,...more});
assert.equal(at(0).heat,0);
assert(at(0).cutoff<1500&&at(.2).cutoff>19000);
assert(at(.15).heat<at(.18).heat&&at(.2).heat===1);
assert(at(0,{lapCount:3}).heat>.5);
assert.equal(at(.05,{spraying:true}).heat,1);
assert.deepEqual(at(.2,{raceFinished:true}).beat,0);
// The loop length must stay a whole number of bars at the gantry tempo, and the lamps must keep that tempo.
const loop=+src.match(/suzuka_gp: \{ loop: ([\d.]+)/)[1],step=+readFileSync('src/main.js','utf8').match(/stepDuration: ([\d.]+)/)[1];
assert(Math.abs(loop/(step*2)-32)<1e-9);
// 02: the five lamps are two bars of its own tempo, it loops after two bars, and the loop is 32 of them.
const apex=src.match(/apex_gp: \{ loop: ([\d.]+), start: ([\d.]+)/).slice(1).map(Number),bar=step*5/2;
assert(Math.abs(apex[0]/bar-32)<1e-9&&Math.abs(apex[1]/bar-2)<1e-9);
console.log('PASS music mix, loop length and lamp tempo');
