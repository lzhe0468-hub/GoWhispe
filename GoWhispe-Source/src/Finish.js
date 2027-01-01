import * as T from 'three';
import {buildCaliper,classicWheelCount,coversStock,wheelGeometry,wheelIcon,wheelNames} from './Wheels.js';
import {createDial} from './Dial.js';
import violetRightURL from './textures/gw03-violet-phantom-right.jpg?url&inline';
import violetLeftURL from './textures/gw03-violet-phantom-left.jpg?url&inline';
import ninjagoRightURL from './textures/gw03-ninjago-legends-right.jpg?url&inline';
import ninjagoLeftURL from './textures/gw03-ninjago-legends-left.jpg?url&inline';
import carbonRightURL from './textures/gw01-carbon-drift-right.jpg?url&inline';
import carbonLeftURL from './textures/gw01-carbon-drift-left.jpg?url&inline';
import rossoRightURL from './textures/gw01-rosso-whisper-right.jpg?url&inline';
import rossoLeftURL from './textures/gw01-rosso-whisper-left.jpg?url&inline';
import violetPodURL from './textures/gw03-violet-pod.webp?url&inline';
import ninjagoPodRightURL from './textures/gw03-ninjago-pod-right.webp?url&inline';
import ninjagoPodLeftURL from './textures/gw03-ninjago-pod-left.webp?url&inline';
import carbonPodURL from './textures/gw01-carbon-pod.webp?url&inline';
import rossoPodURL from './textures/gw01-rosso-pod.webp?url&inline';
import {t} from './i18n.js';
import {stellarVector} from './StellarVector.js';
import {hybridLivery,gold} from './HybridLivery.js';
import {sharkPaints,setSharkPaint} from './scene/ChameleonPaint.js';
import {installCocoonFinish,cocoonPaints,cocoonWheels,cocoonRims,cocoonFrames,cocoonWheelIcon,numberFonts} from './scene/Cocoon.js';
import {drawNumber} from './scene/CocoonPaint.js';
import './finish.css';

const paints=[['Factory','Carbon Drift','Rosso Whisper','SUN CHASER'],['Factory','Graphite cheetah','Sandstorm copper'],['Factory','Violet phantom','NINJAGO LEGENDS','STELLAR VECTOR'],sharkPaints];
// Saved by index. Never reorder. Retired colours leave an empty place, and a car that wore one goes back to the factory finish.
// The optional last colour is the outer shroud on S.
// [name, face, accent, metalness, roughness, shroud]
const blackRed=['Black red','#15171c','#ff2a1c',.5,.3];
const retired=Array(8).fill(null);
const wheelColors={
  petrol:[['Factory'],...retired,
    ['Ember','#51525a','#ff692d',.55,.33],
    ['Cold cut','#666e7a','#edf1f6',.75,.26],
    ['Carbon mint','#35464b','#24d5ab',.51,.33],
    ['Pit red','#493940','#fa3542',.54,.32],
    ['Racing ivory','#c4bfb5','#8d151c',.37,.34],
  ],
  hybrid:[['Factory'],...retired,
    ['Alpine jade','#104442','#e5c47f',.55,.32],
    ['Porcelain','#c4cfc9','#177e79',.38,.35],
    ['Frost fern','#465960','#8dded0',.72,.28],
    ['Amethyst','#372444','#dfb665',.56,.32],
    ['Ion blue','#152542','#58baff',.52,.29],
    ['Pale brass','#978057','#fff1ce',.78,.33],
  ],
  coupe:[['Factory'],...retired,
    ['Palladium','#909398','#e9e8e2',.82,.23],
    ['Obsidian wine','#201c20','#b43444',.61,.28],
    ['Dark nickel','#36383d','#aab1ba',.74,.29],
    ['Saddle bronze','#674331','#dfb68a',.7,.34],
    ['Espresso','#2d2421','#c99c68',.54,.32],
  ],
  shark:[
    ['Factory'],
    ['Smoked titanium','#645f5a','#d7d1c5',.76,.32,'#494643'],
    ['Carbon','#23262f','#8b95a5',.55,.34],
    ['Onyx gold','#1e1c1b','#dbb87d',.55,.32,'#151517'],
    ['Midnight indigo','#37365d','#afa8f2',.61,.29,'#20203c'],
    ['Black jade','#173335','#6ed7c3',.54,.33,'#0d2024'],
    ['Burnished copper','#613e35','#de9675',.67,.36,'#231c1d'],
    blackRed,
    ['Frost edge','#272e38','#e2edf8',.64,.31,'#798695'],
  ],
};
const brakeColors=[['Factory'],['Ice','#f0f5ff'],['Carbon','#202331'],['Gold','#ffb323'],['Scarlet','#ff1924'],['Turquoise','#00ffcf'],['Orange','#ff6a1a'],['Cobalt','#1f62ff'],['Lime','#b4f52a']];
const setOf=id=>['petrol','coupe','hybrid','shark'][id];
const paletteFor=id=>wheelColors[setOf(id)];
// How the factory finish looks on the dial: rim, accent, caliper.
const factoryLook=[['#b9bec6','#ff7a1c','#4b515c'],['#8d9197','#e0212b','#dc0912'],['#98a7b8',gold,gold],['#7d848b','#aeb5b9','#b3121a']];
const tonesOf=(id,j)=>{if(!j)return factoryLook[id].slice(0,2);const [,face,accent,,,cover]=paletteFor(id)[j];return [face,accent,cover]};
const brakeTone=(id,j)=>j?brakeColors[j][1]:factoryLook[id][2];

// Sidepod emblems. The projection leans inboard, so a tall emblem runs up the flank and
// over the top edge without a seam. Units match the sheets in models/make_*_wraps.py.
const pods={
  0:[null,{z:-4.2,w:6.6,s:-1.2,h:2.7,lean:25,slope:0},{z:-4.2,w:6.6,s:-1.2,h:2.7,lean:25,slope:0},{z:-4.2,w:6.6,s:-1.2,h:2.7,lean:25,slope:0}],
  2:[null,{z:-4.55,w:7.02,s:-1.42,h:2.6,lean:28,slope:.06},{z:-4.75,w:7.3,s:-1.3,h:2.7,lean:28,slope:.06}],
};

// Load embedded high-res concept livery wraps cleanly for offline standalone use.
function loadWrap(url){
  const tex=new T.TextureLoader().load(url);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=8;
  tex.wrapS=T.ClampToEdgeWrapping;
  tex.wrapT=T.ClampToEdgeWrapping;
  return tex;
}
function loadDecal(url){
  const tex=loadWrap(url);
  tex.premultiplyAlpha=true;
  return tex;
}

// Bridge the foremost machined slit on each side of G only for Sun Chaser.
// Reuse the painted rim vertices, normals and decal coordinates of each pod.
function closedForwardGill(geo,coords,variant){
  const top=[2.62,2.92,3.02][variant],indices=Array.from(geo.index.array);
  const angle=.42,c=Math.cos(angle),s=Math.sin(angle);
  for(const side of [-1,1]){
    const rim=(height,width)=>{
      const y=top*.62+height*c-width*s,z=-.35+height*s+width*c;
      let best=.006,index=-1;
      for(let i=0;i<coords.length;i+=4){
        if(side*coords[i]<2.8)continue;
        const dist=Math.hypot(coords[i+1]-y,coords[i+2]-z);
        if(dist<best){best=dist;index=i/4}
      }
      return index;
    };
    const h=top*.15,a=rim(-h,-.065),b=rim(h,-.065),d=rim(-h,.065),e=rim(h,.065);
    if(Math.min(a,b,d,e)<0)return geo;
    indices.push(...(side>0?[a,b,d,d,b,e]:[a,d,b,d,e,b]));
  }
  return geo.clone().setIndex(indices);
}

// Symmetric delta wing silhouette. Local +Z points to the nose on both pods.
function sunChaser(){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=640;
  const c=canvas.getContext('2d');
  c.scale(1.5,1.5);
  c.translate(743,222);c.scale(.57,.68);c.rotate(-.08);
  c.fillStyle='#da762b';c.beginPath();c.arc(86,-8,105,0,2*Math.PI);c.fill();
  c.strokeStyle='#9e532d';c.lineWidth=6;
  c.beginPath();c.ellipse(12,0,363,68,-.21,0,2*Math.PI);c.stroke();
  c.fillStyle='#222e3a';
  c.fill(new Path2D('M-330 0 L-263 -13 L-248 -35 L-214 -35 L-203 -16 L-158 -19 L-174 -139 Q-41 -47 100 -24 Q226 -19 365 0 Q226 19 100 24 Q-41 47 -174 139 L-158 19 L-203 16 L-214 35 L-248 35 L-263 13Z'));
  c.fillStyle='#e5ecee';c.fill(new Path2D('M-255 0 L-75 -5 L262 0 L-75 5Z'));
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.premultiplyAlpha=true;tex.anisotropy=8;
  return tex;
}

// Side elevation in model units. Both flanks face the nose (+Z).
function flank(copper){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle=copper?'#ce905e':'#383e49';c.fillRect(0,0,2048,512);
  c.scale(2,2);
  const fill=(color,path)=>{c.fillStyle=color;c.fill(new Path2D(path))};
  if(copper){
    fill('#47291e','M0 99 L250 175 346 181 416 200 1024 200 V228 H0Z M0 91 L250 167 347 173 417 192 1024 192 V196 H416 L346 177 248 171 0 95Z');
  }else{
    c.translate(4,32);c.scale(.99,.84);
    // Broken silhouette, swept ears, tear mark and spotted cheek.
    fill('#aabcc7','M90 83 L368 65 454 86 Q462 43 505 60 L548 85 627 96 654 117 707 134 698 156 669 171 631 172 664 180 680 175 668 191 612 194 558 168 382 204 487 157 270 181 459 126 172 141 420 101Z');
    fill('#141b27','M234 82 L378 74 480 104 Q458 53 498 68 L541 96 622 103 647 125 696 139 690 153 658 162 600 151 628 178 650 186 611 184 561 155 443 185 525 145 366 164 505 121 307 129 463 101Z');
    fill('#aabcc7','M486 77 Q477 93 505 106 L524 97Z M548 106 L635 122 613 126 636 157 594 126Z M670 135 L700 138 689 150Z M514 129 L578 126 566 135Z');
    fill('#ffe597','M588 115 L619 121 604 125Z');
    for(const [x,y,r] of [[471,91,6],[449,86,5],[424,84,3],[533,112,5],[512,115,4],[554,143,4],[527,139,3],[490,136,4],[468,143,3],[570,110,3]]){
      c.beginPath();c.ellipse(x,y,r*1.5,r,.15,0,7);c.fillStyle='#8999ab';c.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Drop the triangles of a baked wheel part that a new design replaces.
// Radius r and outward offset x are measured from the wheel centre.
function without(mesh,wheel,test){
  const geo=mesh.geometry.clone(),p=geo.attributes.position,idx=geo.index.array,keep=[];
  const local=wheel.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const v=new T.Vector3(),d=Math.sign(wheel.position.x);
  for(let i=0;i<idx.length;i+=3){
    let drop=false;
    for(let j=i;j<i+3;j++){
      v.fromBufferAttribute(p,idx[j]).applyMatrix4(local);
      if(test(Math.hypot(v.y,v.z),v.x*d))drop=true;
    }
    if(!drop)keep.push(idx[i],idx[i+1],idx[i+2]);
  }
  geo.setIndex(keep);return geo;
}

function finishModel(model,kind,maps,decals){
  if(!model)return ()=>{};
  const gt=kind===1,hybrid=kind===2,shark=kind===3;
  model.updateWorldMatrix(true,true);
  const updates=[];
  const set=setOf(kind),palette=paletteFor(kind);
  const colorize=(m,index,stock)=>{
    m.color.copy(stock.color);m.metalness=stock.metalness;m.roughness=stock.roughness;
    if(index){m.color.set(palette[index][1]);m.metalness=palette[index][3];m.roughness=palette[index][4]}
  };
  const alloy=shark?'Wheel grey':hybrid?'Brushed Alloy':gt?'Bright smoked aluminium':'Machined titanium';
  const stockTrim=shark?'#aeb5b9':hybrid?gold:gt?'#e0212b':'#ff7a1c';
  const stockBrake=shark?'#b3121a':hybrid?gold:gt?'#dc0912':'#4b515c';
  for(const name of ['FrontL','FrontR','RearL','RearR']){
    const wheel=model.getObjectByName(name);
    if(!wheel)continue;
    const front=name.startsWith('Front'),d=Math.sign(wheel.position.x),radius=wheel.position.y;
    const h=shark ? (front?.74:.82) : gt ? .733 : hybrid ? (front?.82:1.13) : front ? .845 : 1.105;
    const R=shark?(radius-.33)/1.025:gt?1.375:radius*.585;
    const swap=(mesh,test)=>{
      const original=mesh.geometry,bare=without(mesh,wheel,test);
      updates.push(([,style])=>{mesh.geometry=style&&!coversStock(set,style)?bare:original});
    };
    const parts=[];
    wheel.traverse(mesh=>{if(mesh.material)parts.push(mesh)});
    let base;
    for(const mesh of parts){
      const n=mesh.material.name;
      if(n===alloy){
        const stock=base=mesh.material;
        mesh.material=stock.clone();
        if(hybrid){
          // H batches the disc and spokes. Keep bare metal behind the coloured spokes.
          const spokes=mesh.clone(false);
          spokes.geometry=without(mesh,wheel,(_,x)=>x<=h-.13);
          spokes.userData.finishOption=true;
          mesh.parent.add(spokes);
          mesh.geometry=without(mesh,wheel,(_,x)=>x>h-.13);
          mesh.material=stock;
          updates.push(([,style,color])=>{
            spokes.visible=!style;
            colorize(spokes.material,color,stock);
          });
        }else{
          updates.push(([,style,color])=>colorize(mesh.material,color,stock));
          swap(mesh,shark?r=>r>.32:gt?r=>r>.19&&r<1.38:r=>r>.19&&r<radius*.54);
        }
      }else if(kind===0&&n==='Solar flare'){
        const cap=mesh.material;
        mesh.material=cap.clone();
        updates.push(([paint,,color])=>{
          if(paint===3)mesh.material.color.set('#a8b2bc');
          else mesh.material.color.copy(cap.color);
          if(color)mesh.material.color.set(palette[color][2]);
        });
      }else if(shark&&n==='Brushed steel'){
        // The stock eight-spoke has no separate inlay. Pick up the accent on
        // the polished lip and cap, restoring the original steel for legacy slots.
        const steel=mesh.material;
        mesh.material=steel.clone();
        updates.push(([,style,color])=>{
          const [,,accent,,,cover]=palette[color];
          mesh.material.color.copy(steel.color);
          if(cover&&!style)mesh.material.color.set(accent);
        });
        swap(mesh,r=>r>.2&&r<radius-.375);
      }else if(hybrid&&n==='Forged Carbon'){
        swap(mesh,r=>r>.34&&r<radius*.61);
      }else if(hybrid&&n==='HV Copper'){
        const stock=mesh.material;
        mesh.material=stock.clone();
        updates.push(([,,,brake])=>mesh.material.color.set(brake?brakeColors[brake][1]:stockBrake));
        swap(mesh,r=>r>.24);
      }else if(hybrid&&n==='ERS Teal'){
        const stock=mesh.material;
        mesh.material=stock.clone();
        updates.push(([paint])=>{
          mesh.material.color.copy(stock.color);
          mesh.material.emissive.copy(stock.emissive);
          if(paint===3){mesh.material.color.set('#80dfff');mesh.material.emissive.set('#2776a4')}
          else if(paint===1){mesh.material.color.set('#ffd24c');mesh.material.emissive.set('#a87808')}
          else if(paint===2){mesh.material.color.set('#ff4e1c');mesh.material.emissive.set('#b82208')}
        });
      }
    }
    const face=new T.Mesh(new T.BufferGeometry(),base.clone());
    const trim=new T.Mesh(new T.BufferGeometry(),base.clone());
    for(const part of [face,trim]){part.userData.finishOption=true;part.visible=false;wheel.add(part)}
    if(hybrid||gt){
      // A fine pinstripe on H's carbon cover or O's machined lip, only on the stock rim.
      const edge=new T.Mesh(new T.TorusGeometry(hybrid ? .79*R : 1.411,hybrid ? .019 : .015,6,72),trim.material);
      edge.rotation.y=Math.PI/2;
      edge.position.x=d*(h+(hybrid ? .026 : .039));
      edge.userData.finishOption=true;
      wheel.add(edge);
      updates.push(([,style,color])=>{
        edge.visible=!style&&!!color;
        if(edge.visible)edge.material.color.set(palette[color][2]);
      });
    }
    updates.push(([,style,color])=>{
      face.visible=trim.visible=!!style;
      if(!style)return;
      const geo=wheelGeometry(set,style,R,h,d);
      face.geometry=geo.main;trim.geometry=geo.trim;
      colorize(face.material,color,base);
      const [,,accent,,,cover]=palette[color];
      if(coversStock(set,style)){
        if(!color){
          face.material.color.set('#262e41');
          face.material.metalness=.49;face.material.roughness=.35;
        }else if(cover)face.material.color.set(cover);
      }
      trim.material.color.set(accent??stockTrim);
      trim.material.metalness=.45;trim.material.roughness=.25;
    });
    if(shark)continue; // its own calipers stay visible behind every wheel and are painted below
    // The caliper belongs to the upright, so it stays still while the wheel turns.
    const paint=new T.MeshStandardMaterial({metalness:.25,roughness:.3});
    const caliper=buildCaliper(gt,R,h,d,front?-1:1,paint);
    caliper.position.copy(wheel.position);
    model.add(caliper);
    updates.push(([,style,,brake])=>{
      for(const part of caliper.children)part.visible=!!(style||brake);
      paint.color.set(brake?brakeColors[brake][1]:stockBrake);
    });
  }
  if(shark){
    updates.push(([paint])=>setSharkPaint(model,sharkPaints[paint]));
    const cover=model.getObjectByName('RearCover'),light=model.getObjectByName('RearCoverLight');
    // Under the covers the rear wheels stand further in. Left open, they move out to fill the arches.
    const sides=[['L',1],['R',-1]].map(([k,d])=>[model.getObjectByName('Rear'+k),model.getObjectByName('RearBrake'+k),d]);
    updates.push(([,,,,rear])=>{
      cover.visible=rear<2;light.visible=!rear;
      for(const [wheel,brake,d] of sides){wheel.position.x=d*(rear<2?3.92:4.20);brake.position.x=rear<2?0:d*.28}
    });
  }
  if(shark)model.traverse(mesh=>{
    if(mesh.material?.name!=='Caliper red')return;
    const paint=mesh.material=mesh.material.clone(),stock=paint.color.clone();
    updates.push(([,,,brake])=>brake?paint.color.set(brakeColors[brake][1]):paint.color.copy(stock));
  });
  // The cut corner of the G on the rear endplates has to stand out from the plate of each livery.
  if(kind===0)model.traverse(mesh=>{
    if(mesh.material?.name!=='Race accent')return;
    const accent=mesh.material=mesh.material.clone(),stock=accent.color.clone();
    updates.push(([paint])=>paint?accent.color.set(paint===3?'#435060':paint===1?'#1fc4a0':'#e0212b'):accent.color.copy(stock));
  });
  const inv=model.matrixWorld.clone().invert();
  model.traverse(mesh=>{
    if(!mesh.material)return;
    let parent=mesh;
    while(parent!==model){
      if(/^(Front|Rear)[LR]$/.test(parent.name))return;
      parent=parent.parent;
    }
    const stock=mesh.material,n=stock.name;
    const match=shark?[]:hybrid?['Titanium Mist','Forged Carbon','HV Copper','ERS Teal']:gt?['Torch red','Onyx black','Racing scarlet']:['Ice pearl','Solar flare'];
    if(!match.includes(n))return;
    const geo=mesh.geometry.clone(),p=geo.attributes.position;
    const local=inv.clone().multiply(mesh.matrixWorld),v=new T.Vector3(),coords=[],uv=[];
    const normal=new T.Matrix3().getNormalMatrix(local),nv=new T.Vector3();
    const lean=(pods[kind]?.[1].lean??0)*Math.PI/180,cos=Math.cos(lean),sin=Math.sin(lean);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(local);
      nv.fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(normal).normalize();
      // w: how squarely the surface faces the leaning emblem projection
      coords.push(v.x,v.y,v.z,Math.sign(v.x)*nv.x*cos+nv.y*sin);
      uv.push(hybrid?(v.z+11.2)/22.6:(v.z+11)/22,hybrid?v.y/5.6:v.y/5.5);
    }
    geo.setAttribute('finishPos',new T.Float32BufferAttribute(coords,4));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    mesh.geometry=geo;
    const pod=/Pod/.test(mesh.parent.parent?.name)||/Pod/.test(mesh.parent.name);
    const podGroup=mesh.parent.name.match(/^Pod([012])$/)??mesh.parent.parent?.name.match(/^Pod([012])$/);
    let closedPod;
    const wing=/Wing|Tail|Nose|Adjustable/.test(mesh.parent.parent?.name)||/Wing|Tail|Nose/.test(mesh.parent.name);
    const variants=new Map();
    updates.push(([paint,,,brake])=>{
      if(kind===0&&podGroup&&n==='Solar flare'){
        if(paint===3)closedPod??=closedForwardGill(geo,coords,Number(podGroup[1]));
        mesh.geometry=paint===3?closedPod:geo;
      }
      const key=n==='Torch red'?paint*10+brake:paint;
      // The factory finish of H: teal and gold on white. Wings keep their plain white, only their metal turns gold.
      let own=hybrid&&!key&&(!wing||n==='HV Copper')?hybridLivery(n):null;
      if(!key&&!own){mesh.material=stock;return}
      if(!variants.has(key)){
        const m=stock.clone();
        if(hybrid&&paint===3)own=stellarVector(m,pod,wing);
        if(!own){m.emissive.set(0);m.emissiveIntensity=1}
        let code='';
        if(own){code=own.code??'';if(own.tint)m.color.set(own.tint)}
        else if(hybrid){
          if(n==='Titanium Mist'){
            m.color.set(0xffffff);
            m.map=maps[paint===1?2:3];
            m.metalness=paint===1?.34:.38;
            m.roughness=paint===1?.24:.22;
          }else if(n==='Forged Carbon'){
            if(wing){
              m.map=maps[paint===1?2:3];
              m.color.set(0xffffff);
              m.metalness=.35;m.roughness=.26;
              code='if(q.z> -8.0 && q.y<3.2) diffuseColor.rgb=vec3('+new T.Color(paint===1?'#180d33':'#0b1d4a').toArray().join(',')+');'
                +'if(q.z< -8. && abs(q.x)>4.2) diffuseColor.rgb=diffuse*texture2D(map,vec2(.062,.884)).rgb;'; // plain endplate under the letter
            }else if(!pod){
              m.map=maps[paint===1?2:3];
              m.color.set(0xffffff);
              m.metalness=.36;m.roughness=.25;
              code='if(q.y<2.1 && q.z> -5.5 && q.z<4.0) diffuseColor.rgb=vec3('+new T.Color(paint===1?'#180d33':'#0b1d4a').toArray().join(',')+');';
            }else{
              m.color.set(paint===1?'#180d33':'#0b1d4a');
              m.metalness=.44;m.roughness=.30;
            }
          }else if(n==='HV Copper'){
            // Violet Phantom -> royal gold; NINJAGO LEGENDS -> blazing orange-red
            m.color.set(paint===1?'#ffd24c':'#ff4a1c');
            m.metalness=paint===1?.86:.62;
            m.roughness=.22;
          }else if(n==='ERS Teal'){
            if(paint===1){m.color.set('#00f5d4');m.emissive.set('#00a896');m.emissiveIntensity=.95}
            else{m.color.set('#ff621c');m.emissive.set('#cc2808');m.emissiveIntensity=1.05}
          }
        }else if(gt){
          if(n==='Torch red'){
            const accent=paint===2?'#47291e':paint?'#aabcc7':'#dc0912';
            m.color.set(accent);
            code='if(abs(q.z)>4.9 && abs(q.z)<8. && q.y>1.1) diffuseColor.rgb=vec3('+new T.Color(brakeColors[brake][1]||'#dc0912').toArray().join(',')+');';
          }else{
            m.color.set(0xffffff);m.map=maps[paint-1];
            m.roughness=paint===2?.79:.38;m.metalness=paint===2?.17:.34;
            code='if(abs(q.x)<3.7 || q.y>4.1) diffuseColor.rgb=vec3('+new T.Color(paint===2?'#ce905e':'#383e49').toArray().join(',')+');';
          }
        }else if(paint===3){
          m.map=null;m.color.set('#848e98');m.metalness=.94;m.roughness=.145;
        }else if(paint===1){
          if(n==='Ice pearl'){
            m.color.set('#a9b1ba');m.roughness=.26;m.metalness=.6;
          }else{
            m.color.set(0xffffff);
            m.map=maps[4];
            m.roughness=.30;m.metalness=.38;
          }
        }else{
          if(n==='Ice pearl'){
            m.color.set('#ecdfc4');m.roughness=.3;m.metalness=.2;
          }else{
            m.color.set(0xffffff);
            m.map=maps[5];
            m.roughness=.26;m.metalness=.36;
          }
        }
        // Lettering must read left to right on both flanks, so each side has its own map.
        const other=!gt&&m.map?maps[(hybrid?5:7)+paint]:null;
        const area=pods[kind]?.[paint];
        const emblem=pod&&area&&(['Titanium Mist','Forged Carbon','Solar flare'].includes(n)||(kind===0&&paint===3&&n==='Ice pearl'))?decals[kind]?.[paint]:null;
        const satinInk=emblem&&kind===0&&paint===3;
        if(emblem){
          if(satinInk)code+='float inkCoverage=0.;';
          const f=x=>x.toFixed(4);
          code+=`{vec2 e=vec2((q.z-(${f(area.z)}))/${f(area.w)},(q.y*${f(cos)}-abs(q.x)*${f(sin)}-q.z*${f(area.slope)}-(${f(area.s)}))/${f(area.h)});
            vec4 k=q.x>0.?texture2D(emblemLeft,e):texture2D(emblemRight,e);
            float on=smoothstep(.02,.22,q.w)*step(0.,e.x)*step(e.x,1.)*step(0.,e.y)*step(e.y,1.);
            ${satinInk?'inkCoverage=k.a*on;':''}
            diffuseColor.rgb=mix(diffuseColor.rgb,k.rgb/max(k.a,.004),k.a*on);}`;
        }
        if(other)code='if(q.x>0.) diffuseColor.rgb=diffuse*texture2D(otherSide,vMapUv).rgb;'+code;
        if(code){
          // Printed graphics stay legible in the dark reflections of the chrome body.
          const metal=satinInk?'metalnessFactor=mix(metalnessFactor,.24,inkCoverage);':own?.metal??'';
          m.customProgramCacheKey=()=>code;
          m.onBeforeCompile=s=>{
            for(const k in own?.maps)s.uniforms[k]={value:own.maps[k]};
            if(other)s.uniforms.otherSide={value:other};
            if(emblem){s.uniforms.emblemRight={value:emblem[0]};s.uniforms.emblemLeft={value:emblem[1]??emblem[0]}}
            s.vertexShader='attribute vec4 finishPos; varying vec4 q;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nq=finishPos;');
            s.fragmentShader='varying vec4 q;\n'+Object.keys(own?.maps??{}).map(k=>`uniform sampler2D ${k};\n`).join('')+(other?'uniform sampler2D otherSide;\n':'')+(emblem?'uniform sampler2D emblemRight,emblemLeft;\n':'')+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+code).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+metal);
          };
        }
        variants.set(key,m);
      }
      mesh.material=variants.get(key);
    });
  });
  return config=>updates.forEach(update=>update(config));
}

export function installFinish(kart,showcase){
  const maps=[flank(false),flank(true),loadWrap(violetRightURL),loadWrap(ninjagoRightURL),loadWrap(carbonRightURL),loadWrap(rossoRightURL),loadWrap(violetLeftURL),loadWrap(ninjagoLeftURL),loadWrap(carbonLeftURL),loadWrap(rossoLeftURL)];
  const ninjago=[loadDecal(ninjagoPodRightURL),loadDecal(ninjagoPodLeftURL)];
  const decals={0:[null,[loadDecal(carbonPodURL)],[loadDecal(rossoPodURL)],[sunChaser()]],2:[null,[loadDecal(violetPodURL)],ninjago]};
  const cars=['GW-01','GW-02','GW-03','GW-04'].map((name,i)=>{
    const apply=[kart,showcase.preview,showcase.reflection].map(root=>finishModel(root.getObjectByName(name),i,maps,decals));
    const key='gowhispe.finish.v1.'+(i+1);
    let stored;
    try{stored=JSON.parse(localStorage.getItem(key))}catch{}
    const names=list=>list.map(o=>o?.[0]);
    const groups=[paints[i],wheelNames(setOf(i)),names(paletteFor(i)),names(brakeColors),...(i===3?[['Light ring','Closed','Open']]:[])];
    const config=groups.map((g,k)=>Number.isInteger(stored?.[k])&&g[stored[k]]?stored[k]:0);
    const refresh=()=>apply.forEach(fn=>fn(config));
    refresh();
    return {groups,config,save(){
      refresh();
      try{localStorage.setItem(key,JSON.stringify(config))}catch{panel.querySelector('small').textContent=t('Session only')}
    }};
  });
  // T: paint, wheel, rim colour, frame colour, race number (0 = none, then 00 to 99) and its lettering.
  {
    const key='gowhispe.finish.v1.5',names=list=>list.map(o=>o[0]);
    const groups=[cocoonPaints,cocoonWheels,names(cocoonRims),names(cocoonFrames),['No number',...Array.from({length:100},(_,i)=>String(i).padStart(2,'0'))],numberFonts];
    let stored;try{stored=JSON.parse(localStorage.getItem(key))}catch{}
    const config=groups.map((g,k)=>Number.isInteger(stored?.[k])&&g[stored[k]]?stored[k]:0);
    const apply=installCocoonFinish([kart,showcase.preview,showcase.reflection]);
    // Its paint is large, so it is only made once the bike is chosen.
    const chosen=()=>document.querySelector('[data-car="5"]').getAttribute('aria-pressed')==='true';
    document.addEventListener('homechange',()=>queueMicrotask(()=>{if(chosen())apply(config)}));
    cars.push({groups,config,save(){apply(config);try{localStorage.setItem(key,JSON.stringify(config))}catch{/* this visit only */}}});
  }
  const home=document.querySelector('.showcase-layout'),open=document.querySelector('#open-garage');
  const panel=document.createElement('section');
  panel.id='finish';panel.hidden=true;panel.dataset.live='';
  home.before(panel);
  const slotToId=[0,2,1,3,4];
  const two=()=>id===4; // T has no calipers. The second ring colours its frame, and its shell carries a number.
  const tones=(id,j)=>id===4?[cocoonRims[j][1],cocoonRims[j][2]]:tonesOf(id,j),brake=(id,j)=>id===4?cocoonFrames[j][1]:brakeTone(id,j);
  const icon=(id,j)=>id===4?cocoonWheelIcon(j):wheelIcon(setOf(id),j);
  let id=0;
  let dial,part=2; // the dial turns through wheel colours (group 2) or caliper colours (group 3)
  const wheelTones=()=>{const {config}=cars[id],[face,trim]=tones(id,config[2]);return {face,trim,brake:two()?'transparent':brake(id,config[3])}};
  const option=(k,j,content)=>`<button data-group="${k}" data-option="${j}" aria-label="${t(cars[id].groups[k][j])}" title="${t(cars[id].groups[k][j])}" aria-pressed="${j===cars[id].config[k]}">${content}</button>`;
  const title=(k,j)=>t(cars[id].groups[k][j]);
  let lastNumber=27;
  function numberPage(show){
    if(!two())return;
    panel.querySelector('#number-tab').setAttribute('aria-pressed',String(show));
    panel.querySelector('.number-editor').hidden=!show;
    panel.querySelector('.wheel-editor').hidden=show;
    for(const b of panel.querySelectorAll('button[data-ring]'))
      b.setAttribute('aria-pressed',String(!show&&+b.dataset.ring===part));
  }
  function turnTo(k){
    numberPage(false);
    part=k;
    const labels=cars[id].groups[k],list=labels.flatMap((name,j)=>name?[{id:j,tones:k===2?tones(id,j):[brake(id,j)]}]:[]);
    dial.colours(list,cars[id].config[k],t(k===2?'Wheel color':two()?'Frame colour':'Caliper color'));
    for(const b of panel.querySelectorAll('button[data-ring]'))b.setAttribute('aria-pressed',String(+b.dataset.ring===k));
    panel.querySelector('#dial').dataset.ring=k;tell();
  }
  function tell(){
    const {config,groups}=cars[id],all=groups[part].map((n,j)=>n?j:-1).filter(j=>j>=0);
    panel.querySelector('#tone-name').textContent=title(part,config[part]);
    panel.querySelector('#tone-count').textContent=String(all.indexOf(config[part])+1).padStart(2,'0')+' / '+String(all.length).padStart(2,'0');
    panel.querySelector('#wheel-name').textContent=title(1,config[1]);
  }
  function choose(k,j){
    const car=cars[id],rolled=k===1&&car.config[1]!==j;
    car.config[k]=j;car.save();
    for(const b of panel.querySelectorAll('[data-group="'+k+'"]'))b.setAttribute('aria-pressed',String(+b.dataset.option===j));
    dial.wheel(icon(id,car.config[1]),wheelTones(),rolled);tell();digits();
  }
  // A continuous position keeps the reel moving in the same direction across 9/0.
  function installReel(el){
    const unit=+el.dataset.digit,wrap=n=>((n%10)+10)%10;
    const current=()=>Math.floor(lastNumber/unit)%10;
    let pos=current(),target=pos,drag=null,frame=0,previous=0,delta=0,when=0;
    const rows=Array.from({length:7},()=>{
      const row=el.appendChild(document.createElement('span'));
      const canvas=row.appendChild(document.createElement('canvas'));
      canvas.width=canvas.height=160;
      return row;
    });
    function paint(){
      const center=Math.round(pos);
      rows.forEach((row,i)=>{
        const value=center+i-3,d=value-pos,a=d*.49;
        // Use the shell's lettering, redrawing only when the glyph changes.
        const digit=wrap(value),font=cars[4].config[5],key=font*10+digit;
        if(row.glyph!==key){
          const canvas=row.firstElementChild;
          drawNumber(canvas.getContext('2d'),String(digit),font,'#f7f6f2',canvas.width,canvas.height);
          row.glyph=key;
        }
        row.style.transform='translateY('+ (Math.sin(a)*2.04*100) +'%) scale('+(.8+.2*Math.cos(a))+','+Math.max(.05,Math.cos(a))+')';
        row.style.opacity=String(Math.max(0,1-Math.abs(d)*.42));
      });
    }
    function tick(now){
      const dt=Math.min(50,now-previous);previous=now;
      pos+=(target-pos)*(1-Math.exp(-dt/58));
      if(Math.abs(target-pos)<.008){pos=target;frame=0}
      else frame=requestAnimationFrame(tick);
      paint();
    }
    function sync(){
      const d=current();
      paint();
      el.setAttribute('aria-valuenow',String(d));
      if(drag)return;
      target+=wrap(d-target+5)-5;
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){pos=target;paint()}
      else if(!frame&&pos!==target){previous=performance.now();frame=requestAnimationFrame(tick)}
    }
    function select(v){
      target=Math.round(v);
      const next=wrap(target);
      if(next!==current()||!cars[4].config[4])setNumber(lastNumber+(next-current())*unit);
      else sync();
    }
    el.onwheel=e=>{
      e.preventDefault();
      if(drag||!e.deltaY)return;
      if(e.timeStamp-when>160||delta*e.deltaY<0)delta=0;
      when=e.timeStamp;delta+=e.deltaMode?Math.sign(e.deltaY)*45:e.deltaY;
      if(Math.abs(delta)>=36){select(target+Math.sign(delta));delta=0}
    };
    el.stepDigit=step=>select(target+step);
    el.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      cancelAnimationFrame(frame);frame=0;
      el.setPointerCapture(e.pointerId);
      drag={y:e.clientY,start:pos,last:e.timeStamp,v:0,id:e.pointerId,h:rows[0].offsetHeight};
    };
    el.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const next=drag.start+(drag.y-e.clientY)/drag.h;
      drag.v=(next-pos)/Math.max(8,e.timeStamp-drag.last);
      drag.last=e.timeStamp;pos=next;paint();
    };
    el.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const r=el.getBoundingClientRect(),offset=(e.clientY-r.top-r.height/2)/drag.h;
      const tap=Math.abs(e.clientY-drag.y)<5;
      const glide=e.timeStamp-drag.last<80?Math.max(-3,Math.min(3,drag.v*95)):0;
      drag=null;
      select(pos+(tap?Math.asin(Math.max(-.94,Math.min(.94,offset/2.04)))/.49:glide));
    };
    el.onlostpointercapture=()=>{if(drag){drag=null;sync()}};
    el.sync=sync;
  }
  function digits(){
    if(!two())return;
    const [,,,,n,font]=cars[4].config;
    if(n)lastNumber=n-1;
    const text=String(lastNumber).padStart(2,'0');
    panel.querySelector('#number-name').textContent=n?text:t('No number');
    panel.querySelector('#number-toggle').setAttribute('aria-checked',String(!!n));
    panel.querySelector('#face-name').textContent=t(numberFonts[font]);
    panel.querySelectorAll('[data-digit]').forEach(el=>el.sync());
    panel.querySelectorAll('.faces canvas').forEach((c,j)=>
      drawNumber(c.getContext('2d'),text,j,j===font?'#f4f2ee':'#9b9c9e',c.width,c.height));
  }
  function setNumber(v){choose(4,v===null?0:((v%100)+100)%100+1)}
  function draw(){
    const {groups,config}=cars[id];
    const activeSlot=slotToId.indexOf(id);
    // The car's own wheels first, the shared ones after a hairline.
    const wheels=groups[1].map((_,j)=>j),shared=id>=3?[]:wheels.splice(1,classicWheelCount);
    const wheel=j=>option(1,j,icon(id,j));
    panel.innerHTML=`
      <header><b>${t('Garage')}</b><button id="leave">${t('Back · Esc')}</button></header>
      <nav>${[...'GHOST'].map((letter,i)=>`<button data-slot="${i}" aria-pressed="${i===activeSlot}" ${slotToId[i]>=0?'':`disabled title="${t('Coming soon')}"`}>${letter}</button>`).join('')}</nav>
      <div id="turntable"><small>${t('Drag to rotate')}</small><button id="angle">${t('Side view')}</button></div>
      <div class="livery" role="group" aria-label="${t('Livery')}">${groups[0].map((name,j)=>option(0,j,t(name))).join('')}</div>
      <aside ${two()?'class="bike"':''}>
        <div class="parts">${[[2,'Wheel'],[3,two()?'Frame':'Caliper']].map(([k,name])=>`<button data-ring="${k}">${t(name)}</button>`).join('')}
          ${two()?`<button id="number-tab" aria-controls="number-editor">${t('Number')}</button>`:''}</div>
        ${two()?'<div class="wheel-editor">':''}
        <div id="dial"></div>
        <p><strong id="tone-name"></strong><span id="tone-count"></span></p>
        <h3>${t('Wheel style')}<em id="wheel-name"></em></h3>
        <div class="wheel">${wheels.map(wheel).join('')}${shared.length?'<hr>'+shared.map(wheel).join(''):''}</div>
        ${two()?`</div>
          <div id="number-editor" class="number-editor" hidden>
            <button id="number-toggle" role="switch" aria-label="${t('Show number')}">
              ${t('Show number')}<i aria-hidden="true"></i>
            </button>
            <div class="number" role="group" aria-label="${t('Race number')}">
              ${[10,1].map(k=>`<div class="reel" tabindex="0" role="spinbutton" data-digit="${k}"
                aria-valuemin="0" aria-valuemax="9" aria-label="${t(k===10?'Tens':'Ones')}"></div>`).join('')}
            </div>
            <div class="number-hint"><output id="number-name"></output><span>${t('Scroll or type two digits')}</span></div>
            <h3>${t('Typeface')}<em id="face-name"></em></h3>
            <div class="faces">${numberFonts.map((name,j)=>option(5,j,'<canvas width="160" height="90"></canvas>')).join('')}</div>
          </div>`
        :groups[4]?`<h3>${t('Rear wheel cover')}</h3><div class="cover">${groups[4].map((name,j)=>option(4,j,t(name))).join('')}</div>`:''}
      </aside>`;
    dial=createDial(panel.querySelector('#dial'),{pick:j=>choose(part,j),label:j=>title(part,j)});
    dial.wheel(icon(id,config[1]),wheelTones());
    panel.querySelectorAll('[data-digit]').forEach(installReel);
    turnTo(part);digits();
    const view=panel.querySelector('#turntable');
    let start;
    view.onpointerdown=e=>{if(e.target!==view)return;view.setPointerCapture(e.pointerId);start=e.clientX};
    view.onpointermove=e=>{if(start!=null){view.angle+=(e.clientX-start)*.009;start=e.clientX}};
    view.onlostpointercapture=()=>start=null;
    view.angle=id===1?-.62:-.36;
    showcase.studio=view;
  }
  function close(){
    showcase.studio=null;panel.hidden=true;home.hidden=false;open.focus({preventScroll:true});
  }
  open.onclick=()=>{
    id=+home.querySelector('[data-car][aria-pressed=true]').dataset.car-1;
    home.hidden=true;panel.hidden=false;panel.parentElement.scrollTop=0;draw();
    panel.querySelector('#leave').focus({preventScroll:true});
  };
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.id==='leave')return close();
    if(b.dataset.ring)return turnTo(+b.dataset.ring);
    if(b.id==='number-tab')return numberPage(true);
    if(b.id==='number-toggle')return setNumber(cars[4].config[4]?null:lastNumber);
    if(b.id==='angle'){
      const v=showcase.studio;
      v.side=!v.side;v.angle=v.side?Math.atan2(3.4,4.35)-Math.PI/2:-.36;
      b.textContent=t(v.side?'Perspective':'Side view');return;
    }
    if(b.hasAttribute('data-slot')){
      const slot=+b.dataset.slot;
      id=slotToId[slot];
      home.querySelector('[data-car="'+(id+1)+'"]').click();
      draw();panel.querySelector('[data-slot="'+slot+'"]').focus({preventScroll:true});return;
    }
    choose(+b.dataset.group,+b.dataset.option);
  };
  window.addEventListener('keydown',e=>{
    if(panel.hidden)return;
    e.stopImmediatePropagation();
    if(e.target?.stepDigit&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();return e.target.stepDigit(e.key==='ArrowUp'?-1:1);
    }
    if(e.key==='Escape'){e.preventDefault();close()}
    else if(two()&&/^\d$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){numberPage(true);const n=cars[4].config[4];setNumber((n?(n-1)%10*10:0)+ +e.key)}
    else if(two()&&e.key==='Backspace'){e.preventDefault();numberPage(true);setNumber(null)}
    else if(!two()||panel.querySelector('.number-editor').hidden)dial?.key(e);
  },true);
}
