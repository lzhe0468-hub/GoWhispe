import * as T from 'three';
import {buildCaliper,classicWheelCount,coversStock,wheelGeometry,wheelIcon,wheelNames} from './Wheels.js';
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
import {hybridLivery,gold} from './HybridLivery.js';
import {sharkPaints,setSharkPaint} from './scene/ChameleonPaint.js';
import './finish.css';

const paints=[['Factory','Carbon Drift','Rosso Whisper'],['Factory','Graphite cheetah','Sandstorm copper'],['Factory','Violet phantom','NINJAGO LEGENDS'],sharkPaints];
// Saved by index. Never reorder. The optional last colour is the outer shroud on S.
// [name, face, accent, metalness, roughness, shroud]
const shared=[['Factory'],['Ice','#eef3fb','#8fa9c9',.5,.24],['Carbon','#23262f','#8b95a5',.55,.34],['Gold','#eeb03a','#fff1c4',.68,.22],['Scarlet','#e3141f','#ffe3dc',.42,.26],['Turquoise','#0fd9b8','#0c3a3c',.45,.24]];
const blackRed=['Black red','#15171c','#ff2a1c',.5,.3];
const formulaClassic=[...shared,['Violet gold','#6a3be0','#ffcf57',.55,.22],['Black gold','#15171c','#e8b64c',.5,.3],['Sunset','#ff6a1f','#2a2d36',.45,.25]];
const gtClassic=[...shared,['Bronze','#a56a35','#f3ddb0',.7,.27],blackRed,['Champagne','#d9c39a','#6b5330',.66,.24]];
const classicColorCount=formulaClassic.length-1;
const wheelColors={
  petrol:[...formulaClassic,
    ['Ember','#51525a','#ff692d',.55,.33],
    ['Cold cut','#666e7a','#edf1f6',.75,.26],
    ['Carbon mint','#35464b','#24d5ab',.51,.33],
    ['Pit red','#493940','#fa3542',.54,.32],
    ['Racing ivory','#c4bfb5','#8d151c',.37,.34],
  ],
  hybrid:[...formulaClassic,
    ['Alpine jade','#104442','#e5c47f',.55,.32],
    ['Porcelain','#c4cfc9','#177e79',.38,.35],
    ['Frost fern','#465960','#8dded0',.72,.28],
    ['Amethyst','#372444','#dfb665',.56,.32],
    ['Ion blue','#152542','#58baff',.52,.29],
    ['Pale brass','#978057','#fff1ce',.78,.33],
  ],
  coupe:[...gtClassic,
    ['Palladium','#909398','#e9e8e2',.82,.23],
    ['Obsidian wine','#201c20','#b43444',.61,.28],
    ['Dark nickel','#36383d','#aab1ba',.74,.29],
    ['Saddle bronze','#674331','#dfb68a',.7,.34],
    ['Espresso','#2d2421','#c99c68',.54,.32],
  ],
  shark:[
    shared[0],
    ['Smoked titanium','#645f5a','#d7d1c5',.76,.32,'#494643'],
    shared[2],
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
function swatch(list,j){
  if(!j)return 'linear-gradient(125deg,#777,#fff,#333)';
  const [,face,accent,,,cover]=list[j];
  if(cover)return `linear-gradient(125deg,${face} 45%,${cover} 46% 78%,${accent} 79%)`;
  return accent?`linear-gradient(125deg,${face} 62%,${accent} 63%)`:face;
}

// Sidepod emblems. The projection leans inboard, so a tall emblem runs up the flank and
// over the top edge without a seam. Units match the sheets in models/make_*_wraps.py.
const pods={
  0:[null,{z:-4.2,w:6.6,s:-1.2,h:2.7,lean:25,slope:0},{z:-4.2,w:6.6,s:-1.2,h:2.7,lean:25,slope:0}],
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
    const h=shark ? (front?.74:.90) : gt ? .733 : hybrid ? (front?.82:1.13) : front ? .845 : 1.105;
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
        updates.push(([,,color])=>{
          mesh.material.color.copy(cap.color);
          if(color>classicColorCount)mesh.material.color.set(palette[color][2]);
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
          if(paint===1){mesh.material.color.set('#ffd24c');mesh.material.emissive.set('#a87808')}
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
        edge.visible=!style&&color>classicColorCount;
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
  if(shark)updates.push(([paint])=>setSharkPaint(model,sharkPaints[paint]));
  if(shark)model.traverse(mesh=>{
    if(mesh.material?.name!=='Caliper red')return;
    const paint=mesh.material=mesh.material.clone(),stock=paint.color.clone();
    updates.push(([,,,brake])=>brake?paint.color.set(brakeColors[brake][1]):paint.color.copy(stock));
  });
  // The cut corner of the G on the rear endplates has to stand out from the plate of each livery.
  if(kind===0)model.traverse(mesh=>{
    if(mesh.material?.name!=='Race accent')return;
    const accent=mesh.material=mesh.material.clone(),stock=accent.color.clone();
    updates.push(([paint])=>paint?accent.color.set(paint===1?'#1fc4a0':'#e0212b'):accent.color.copy(stock));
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
    const wing=/Wing|Tail|Nose|Adjustable/.test(mesh.parent.parent?.name)||/Wing|Tail|Nose/.test(mesh.parent.name);
    const variants=new Map();
    updates.push(([paint,,,brake])=>{
      const key=n==='Torch red'?paint*10+brake:paint;
      // The factory finish of H: teal and gold on white. Wings keep their plain white, only their metal turns gold.
      const own=hybrid&&!key&&(!wing||n==='HV Copper')?hybridLivery(n):null;
      if(!key&&!own){mesh.material=stock;return}
      if(!variants.has(key)){
        const m=stock.clone();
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
        const emblem=pod&&area&&['Titanium Mist','Forged Carbon','Solar flare'].includes(n)?decals[kind]?.[paint]:null;
        if(emblem){
          const f=x=>x.toFixed(4);
          code+=`{vec2 e=vec2((q.z-(${f(area.z)}))/${f(area.w)},(q.y*${f(cos)}-abs(q.x)*${f(sin)}-q.z*${f(area.slope)}-(${f(area.s)}))/${f(area.h)});
            vec4 k=q.x>0.?texture2D(emblemLeft,e):texture2D(emblemRight,e);
            float on=smoothstep(.02,.22,q.w)*step(0.,e.x)*step(e.x,1.)*step(0.,e.y)*step(e.y,1.);
            diffuseColor.rgb=mix(diffuseColor.rgb,k.rgb/max(k.a,.004),k.a*on);}`;
        }
        if(other)code='if(q.x>0.) diffuseColor.rgb=diffuse*texture2D(otherSide,vMapUv).rgb;'+code;
        if(code){
          m.customProgramCacheKey=()=>code;
          m.onBeforeCompile=s=>{
            for(const k in own?.maps)s.uniforms[k]={value:own.maps[k]};
            if(other)s.uniforms.otherSide={value:other};
            if(emblem){s.uniforms.emblemRight={value:emblem[0]};s.uniforms.emblemLeft={value:emblem[1]??emblem[0]}}
            s.vertexShader='attribute vec4 finishPos; varying vec4 q;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nq=finishPos;');
            s.fragmentShader='varying vec4 q;\n'+Object.keys(own?.maps??{}).map(k=>`uniform sampler2D ${k};\n`).join('')+(other?'uniform sampler2D otherSide;\n':'')+(emblem?'uniform sampler2D emblemRight,emblemLeft;\n':'')+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+code).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(own?.metal??''));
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
  const decals={0:[null,[loadDecal(carbonPodURL)],[loadDecal(rossoPodURL)]],2:[null,[loadDecal(violetPodURL)],ninjago]};
  const cars=['GW-01','GW-02','GW-03','GW-04'].map((name,i)=>{
    const apply=[kart,showcase.preview,showcase.reflection].map(root=>finishModel(root.getObjectByName(name),i,maps,decals));
    const key='gowhispe.finish.v1.'+(i+1);
    let stored;
    try{stored=JSON.parse(localStorage.getItem(key))}catch{}
    const names=list=>list.map(o=>o[0]);
    const groups=[paints[i],wheelNames(setOf(i)),names(paletteFor(i)),names(brakeColors)];
    const config=groups.map((g,k)=>Number.isInteger(stored?.[k])&&g[stored[k]]?stored[k]:0);
    const refresh=()=>apply.forEach(fn=>fn(config));
    refresh();
    return {groups,config,save(){
      refresh();
      try{localStorage.setItem(key,JSON.stringify(config))}catch{panel.querySelector('small').textContent=t('Session only')}
    }};
  });
  const home=document.querySelector('.showcase-layout'),open=document.querySelector('#open-garage');
  const panel=document.createElement('section');
  panel.id='finish';panel.hidden=true;panel.dataset.live='';
  home.before(panel);
  const slotToId=[0,2,1,3,-1];
  let id=0;
  function draw(){
    const {groups,config}=cars[id];
    const activeSlot=slotToId.indexOf(id);
    const classic=id===3?[0,0,0,0]:[0,classicWheelCount,classicColorCount,0];
    const expanded=config.some((j,k)=>j>0&&j<=classic[k]);
    function optionGroup(labels,k){
      const buttons=labels.map((label,j)=>{
        const content=k>1?`<i style="background:${swatch(k===2?paletteFor(id):brakeColors,j)}">${j?'':'↺'}</i>`
          :k?wheelIcon(setOf(id),j):t(label);
        return `<button data-group="${k}" data-option="${j}" aria-label="${t(label)}" title="${t(label)}" aria-pressed="${j===config[k]}">${content}</button>`;
      });
      // Keep saved indices; only the presentation order is different.
      const extra=buttons.splice(1,classic[k]);
      const toggle=k===1&&extra.length?`<button id="classic-wheels" aria-expanded="${expanded}" title="${t('Classic wheels and colors')}">${t('Classic')}</button>`:'';
      return `<section class="${['livery','wheel','tone','tone'][k]}">
        <h3>${t(['Livery','Wheel style','Wheel color','Caliper color'][k])}${toggle}<em>${k?t(labels[config[k]]):''}</em></h3>
        <div>${buttons.join('')}</div>
        ${extra.length?`<div class="classic" ${expanded?'':'hidden'}>${extra.join('')}</div>`:''}
      </section>`;
    }
    panel.innerHTML=`
      <header><b>${t('Garage')}</b><button id="leave">${t('Back · Esc')}</button></header>
      <nav>${[...'GHOST'].map((letter,i)=>`<button data-slot="${i}" aria-pressed="${i===activeSlot}" ${slotToId[i]>=0?'':'disabled'}>${letter} ${slotToId[i]>=0?'':'<span>'+t('Coming soon')+'</span>'}</button>`).join('')}</nav>
      <div id="turntable"><small>${t('Drag to rotate')}</small><button id="angle">${t('Side view')}</button></div>
      <aside>${groups.map(optionGroup).join('')}</aside>`;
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
    if(b.id==='classic-wheels'){
      const show=b.getAttribute('aria-expanded')!=='true';
      b.setAttribute('aria-expanded',String(show));
      for(const row of panel.querySelectorAll('.classic'))row.hidden=!show;
      return;
    }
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
    const k=+b.dataset.group,j=+b.dataset.option;
    const car=cars[id];car.config[k]=j;car.save();
    for(const item of b.closest('section').querySelectorAll('[data-group]'))item.setAttribute('aria-pressed',String(item===b));
    if(k)b.closest('section').querySelector('em').textContent=t(car.groups[k][j]);
  };
  window.addEventListener('keydown',e=>{
    if(panel.hidden)return;
    e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
  },true);
}
