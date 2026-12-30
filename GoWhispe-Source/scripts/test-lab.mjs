// The laboratory of G and H: every word has its Chinese, the skins are complete, and the drawings use the model's own numbers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const lab=readFileSync('src/AeroLab.js','utf8'),words=readFileSync('src/i18n.js','utf8'),{tune,parts}=await import('../src/physics/Setup.js'),{noses,tails}=await import('../src/physics/Wing.js');
const chinese=word=>new RegExp('"'+word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"\\s*:').test(words);
const markup=lab.slice(lab.indexOf('export const markup'),lab.indexOf('const SKIN ='));
const shown=[...markup.matchAll(/>([^<>${}]*[A-Za-z][^<>${}]*)</g)].map(m=>m[1].trim()).filter(Boolean);
const spoken=[...lab.matchAll(/\bt\(([^)]*)\)/g)].flatMap(m=>[...m[1].matchAll(/'([^']+)'/g)].map(x=>x[1]));
const names=[...lab.matchAll(/name: '([^']+)'/g)].map(m=>m[1]);
assert(shown.length>15&&names.length===4);
for(const word of new Set([...shown,...spoken,...names,...parts.flatMap(p=>[p[1],...p[2]])]))assert(chinese(word),'no Chinese for: '+word);
// The danger marks start where the wing really lets go.
for(let i=0;i<3;i++){
  assert.equal(tune({nose:i,pitch:noses[i].stall}).front.stall,0);if(noses[i].stall<12)assert(tune({nose:i,pitch:12}).front.stall>0);
  assert.equal(tune({tail:i,wing:tails[i].stall}).rear.stall,0);assert(tune({tail:i,wing:20}).rear.stall>0);
}
// The endplate hill has its top inside the range for the cascade, so there is a best angle to find.
const speed=[...Array(13).keys()].map(plate=>tune({nose:2,tail:2,wing:12,pitch:9,plate}).top),best=speed.indexOf(Math.max(...speed));
assert(best>=2&&best<=4,'best endplate angle '+best);
console.log('PASS laboratory: words in both languages, four skins, stall marks and the endplate hill follow the model');
