import {orbitalLife,beltRadius} from './orbitalLife';
import { borealIndices, atmosphere, galaxySky, markHome, solarGlow } from "./galaxySky";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import {planetMesh,updateDetail} from './planetSurface';
function rng(seed){let s=(seed|0)>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const TYPES=["Tellurique","Gazeuse","Glaciale","Désertique","Océanique","Volcanique","Forestière"];
const ATMOS=["Dense","Légère","Toxique","Respirable","Aucune","Tempétueuse"];
const PRE=["Kar","Sol","Vel","Nyx","Eos","Zar","Thal","Mor","Ith","Pyx","Aur","Ceth"];
const SUF=["ion","ara","ux","eth","is","on","ur","ax","el","ys","en","oth"];
const ROM=["I","II","III","IV","V","VI","VII","VIII","IX","X"];
const mkName=s=>{const r=rng(s*31337);return PRE[Math.floor(r()*PRE.length)]+SUF[Math.floor(r()*SUF.length)]+" "+ROM[Math.floor(r()*10)];}
function mkP(gS,i,opts){
  // opts: {isWild:true} → spawned as an outer-ring wild planet (larger orbit radius,
  // different seed offset so natal & wild planets never share a seed).
  const isWild=!!(opts&&opts.isWild);
  // Seed offset for wild: use a completely distinct sequence (+500000 base)
  // so changing wild count never shifts natal planets.
  const s=gS+(isWild?500000+i*1009:i*997),r=rng(s),d=+(0.3+r()*4.7).toFixed(2),type=TYPES[Math.floor(r()*TYPES.length)];
  // Water: correlated with type
  const w=type==="Océanique"?60+Math.floor(r()*35):type==="Désertique"?Math.floor(r()*5):type==="Glaciale"?10+Math.floor(r()*30):type==="Volcanique"?Math.floor(r()*15):type==="Forestière"?30+Math.floor(r()*40):type==="Gazeuse"?Math.floor(r()*10):Math.floor(r()*70);
  // Temperature: correlated with type (base) + distance modifier + randomness
  const distMod=d<1.5?20:d>3?-30:0; // closer = warmer, farther = colder
  let baseTemp;
  switch(type){
    case"Volcanique":baseTemp=180+r()*120;break; // always very hot: 180-300°C
    case"Désertique":baseTemp=50+r()*60;break;   // hot: 50-110°C
    case"Gazeuse":baseTemp=-80+r()*120;break;    // very variable: -80 to +40°C
    case"Glaciale":baseTemp=-120+r()*60;break;   // always very cold: -120 to -60°C
    case"Tellurique":baseTemp=-20+r()*50;break;  // Earth-like: -20 to +30°C
    case"Océanique":baseTemp=-10+r()*40;break;   // temperate: -10 to +30°C
    case"Forestière":baseTemp=-5+r()*35;break;   // mild: -5 to +30°C
    default:baseTemp=-20+r()*60;
  }
  const temp=Math.round(baseTemp+distMod);
  // Atmosphere: correlated with type
  let atmos;
  switch(type){
    case"Volcanique":atmos=r()<0.7?"Toxique":"Dense";break;
    case"Gazeuse":atmos=r()<0.6?"Dense":"Tempétueuse";break;
    case"Glaciale":atmos=r()<0.4?"Légère":r()<0.7?"Aucune":"Dense";break;
    case"Désertique":atmos=r()<0.4?"Légère":r()<0.7?"Aucune":"Dense";break;
    case"Tellurique":atmos=r()<0.55?"Respirable":r()<0.8?"Légère":"Dense";break; // most likely habitable
    case"Océanique":atmos=r()<0.45?"Respirable":r()<0.75?"Dense":"Légère";break;
    case"Forestière":atmos=r()<0.65?"Respirable":r()<0.85?"Dense":"Légère";break;
    default:atmos=ATMOS[Math.floor(r()*ATMOS.length)];
  }
  const hasRings=type==="Gazeuse"&&r()>0.4;
  const colorVar=r();
  // Orbit placement:
  // - Natal planets occupy the inner ring: orbitRadius3d 4 to 22 (as before)
  // - Wild planets live in the outer ring: orbitRadius3d 26 to 44 (well beyond natals)
  // The outer ring is divided into "layers" so Frontier Days can spawn new batches further out.
  const innerR3d=4+r()*18;
  // For wild planets, space them on a wider ring. The "waveOffset" shifts each batch
  // outward (set via opts.waveOffset in the caller, default 0).
  const waveOff=(opts&&opts.waveOffset)||0;
  const wildR3d=26+waveOff+r()*6;
  const orbitRadius3d=isWild?wildR3d:innerR3d;
  return{seed:s,i,name:mkName(s),type,dist:d,temp,light:Math.max(5,Math.round(100/(d*d)*(0.7+r()*0.6))),size:3000+Math.floor(r()*12000),water:w,atmos,moons:Math.floor(r()*r()*5),ringsUnlocked:false,moonsUnlocked:false,tilt:r()*40,clouds:type==="Gazeuse"?0:type==="Glaciale"?0.55:type==="Désertique"?0.08:0.3+r()*0.4,hasRings,ringTilt:r()*0.6-0.3,colorVar,orbitAngle:(i/50)*Math.PI*2+r()*0.3,orbitRadius:80+(i/50)*340,orbitRadius3d,orbitInc:r()*Math.PI*0.6-Math.PI*0.3,orbitAsc:r()*Math.PI*2,orbitAngle3d:r()*Math.PI*2,orbitSpeed:isWild?0.03+r()*0.08:0.08+r()*0.18,isWild};
}
function orbitPos(p,t){
  const a=p.orbitAngle3d+t*p.orbitSpeed,lx=Math.cos(a)*p.orbitRadius3d,lz=Math.sin(a)*p.orbitRadius3d;
  const yi=lz*Math.sin(p.orbitInc),zi=lz*Math.cos(p.orbitInc);
  const x=lx*Math.cos(p.orbitAsc)-zi*Math.sin(p.orbitAsc),z=lx*Math.sin(p.orbitAsc)+zi*Math.cos(p.orbitAsc);
  return{x,y:yi,z};
}

function GalaxyMap3D({renderer,active,planets,playerIdx,myColonyIndices,onSelect,gSeed}){
  const mountRef=useRef(),stateRef=useRef({});
  const camDrag=useRef({on:false,x:0,y:0,theta:0.4,phi:0.8,vTheta:0,vPhi:0,dist:28,moved:false,tx:0,ty:0,tz:0,panMode:false,pMoved:false});
  useLayoutEffect(()=>{
    const T=THREE,div=mountRef.current;
    const W=window.innerWidth,H=window.innerHeight;
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,W/H,0.1,500);
    const sky=galaxySky(T,scene,planets,gSeed);
    // Star layers — will twinkle at different frequencies
    const starLayers=[];
    [[5000,100,180,.12,.95,0xffffff,2.4],[3000,80,130,.18,.6,0xddeeff,1.7],[1500,60,100,.28,.4,0xaaccff,1.1],[800,50,80,.38,.3,0xffffcc,0.8]].forEach(([cnt,mn,mx,sz,op,col,freq])=>{
      const sp=new Float32Array(cnt*3);
      for(let i=0;i<cnt*3;i+=3){const a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1),r=mn+Math.random()*(mx-mn);sp[i]=r*Math.sin(b)*Math.cos(a);sp[i+1]=r*Math.sin(b)*Math.sin(a);sp[i+2]=r*Math.cos(b);}
      const sg=new T.BufferGeometry();sg.setAttribute("position",new T.BufferAttribute(sp,3));
      const mat=new T.PointsMaterial({color:col,size:sz*.72,transparent:true,opacity:op,depthWrite:false});
      const pts=new T.Points(sg,mat);
      scene.add(pts);
      starLayers.push({mat,baseOp:op,freq,phase:Math.random()*Math.PI*2});
    });
    // Bright scintillating stars — rare but noticeable (foreground twinkle)
    const brightStarCount=80;
    const bspts=new Float32Array(brightStarCount*3);
    const bssizes=new Float32Array(brightStarCount);
    for(let i=0;i<brightStarCount;i++){
      const a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1),r=70+Math.random()*90;
      bspts[i*3]=r*Math.sin(b)*Math.cos(a);bspts[i*3+1]=r*Math.sin(b)*Math.sin(a);bspts[i*3+2]=r*Math.cos(b);
      bssizes[i]=0.8+Math.random()*0.8;
    }
    const bsGeo=new T.BufferGeometry();bsGeo.setAttribute("position",new T.BufferAttribute(bspts,3));
    const bsMat=new T.PointsMaterial({color:0xffffff,size:0.5,transparent:true,opacity:0.9,blending:T.AdditiveBlending,depthWrite:false});
    const brightStars=new T.Points(bsGeo,bsMat);
    scene.add(brightStars);
    const brightStarData=Array.from({length:brightStarCount},()=>({freq:0.5+Math.random()*3,phase:Math.random()*Math.PI*2}));
    // Floating space dust — close to camera, drifts slowly
    const dustCount=400;
    const dustPts=new Float32Array(dustCount*3);
    const dustVel=[];
    for(let i=0;i<dustCount;i++){
      dustPts[i*3]=(Math.random()-.5)*60;
      dustPts[i*3+1]=(Math.random()-.5)*60;
      dustPts[i*3+2]=(Math.random()-.5)*60;
      dustVel.push({vx:(Math.random()-.5)*0.01,vy:(Math.random()-.5)*0.005,vz:(Math.random()-.5)*0.01});
    }
    const dustGeo=new T.BufferGeometry();dustGeo.setAttribute("position",new T.BufferAttribute(dustPts,3));
    const dustMat=new T.PointsMaterial({color:0xaabbdd,size:0.15,transparent:true,opacity:0.35,blending:T.AdditiveBlending,depthWrite:false});
    scene.add(new T.Points(dustGeo,dustMat));
    // Comet system — occasionally spawns a comet with a trail
    const comets=[];
    const makeComet=()=>{
      const startA=Math.random()*Math.PI*2,startB=Math.acos(2*Math.random()-1),startR=60;
      const start=new T.Vector3(startR*Math.sin(startB)*Math.cos(startA),startR*Math.sin(startB)*Math.sin(startA),startR*Math.cos(startB));
      const endA=startA+Math.PI+(Math.random()-.5)*0.8;
      const end=new T.Vector3(startR*Math.sin(startB)*Math.cos(endA),startR*Math.sin(startB+(Math.random()-.5)*0.4)*Math.sin(endA),startR*Math.cos(startB));
      const trail=new T.BufferGeometry();
      const trailLen=30;
      const trailPts=new Float32Array(trailLen*3);
      for(let i=0;i<trailLen*3;i++)trailPts[i]=start.x;
      trail.setAttribute("position",new T.BufferAttribute(trailPts,3));
      const col=new T.Color().setHSL(0.55+Math.random()*0.2,0.8,0.7);
      const trailMat=new T.LineBasicMaterial({color:col,transparent:true,opacity:0.8,blending:T.AdditiveBlending,depthWrite:false});
      const trailLine=new T.Line(trail,trailMat);
      scene.add(trailLine);
      const headMat=new T.SpriteMaterial({map:(function(){const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d");const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.3,"rgba(200,230,255,.8)");gr.addColorStop(1,"rgba(200,230,255,0)");g.fillStyle=gr;g.fillRect(0,0,32,32);return new T.CanvasTexture(c);})(),transparent:true,opacity:0.9,blending:T.AdditiveBlending,depthTest:false});
      const head=new T.Sprite(headMat);
      head.scale.set(2,2,1);
      scene.add(head);
      comets.push({start,end,progress:0,speed:0.003+Math.random()*0.003,trail,trailLine,head,trailLen,alive:true,color:col});
    };
    let nextCometAt=2+Math.random()*6;
    // Passing ships — small ships that traverse between random points
    const ships=[];
    const makeShip=()=>{
      // Pick two random points in the galaxy to fly between
      const a1=Math.random()*Math.PI*2,r1=8+Math.random()*20;
      const a2=a1+Math.PI*0.4+Math.random()*Math.PI*1.2,r2=8+Math.random()*20;
      const start=new T.Vector3(Math.cos(a1)*r1,(Math.random()-.5)*6,Math.sin(a1)*r1);
      const end=new T.Vector3(Math.cos(a2)*r2,(Math.random()-.5)*6,Math.sin(a2)*r2);
      // Ship body — small elongated triangle/diamond
      const shipGroup=new T.Group();
      const bodyGeo=new T.ConeGeometry(0.08,0.3,6);
      bodyGeo.rotateX(Math.PI/2);
      const shipCol=[0x88aadd,0xaaccff,0xffcc88,0xddeeff][Math.floor(Math.random()*4)];
      const body=new T.Mesh(bodyGeo,new T.MeshBasicMaterial({color:shipCol}));
      shipGroup.add(body);
      // Glow sprite for engine
      const engGlow=new T.Sprite(new T.SpriteMaterial({map:(function(){const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d");const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,200,100,1)");gr.addColorStop(.4,"rgba(255,150,50,.5)");gr.addColorStop(1,"rgba(255,100,0,0)");g.fillStyle=gr;g.fillRect(0,0,32,32);return new T.CanvasTexture(c);})(),transparent:true,opacity:0.9,blending:T.AdditiveBlending,depthTest:false}));
      engGlow.scale.set(0.5,0.5,1);
      engGlow.position.z=-0.2;
      shipGroup.add(engGlow);
      // Engine trail
      const trailGeo=new T.BufferGeometry();
      const trailLen=15;
      const trailPts=new Float32Array(trailLen*3);
      for(let i=0;i<trailLen*3;i++)trailPts[i]=start.x;
      trailGeo.setAttribute("position",new T.BufferAttribute(trailPts,3));
      const trailMat=new T.LineBasicMaterial({color:shipCol,transparent:true,opacity:0.5,blending:T.AdditiveBlending,depthWrite:false});
      const trailLine=new T.Line(trailGeo,trailMat);
      scene.add(trailLine);
      scene.add(shipGroup);
      ships.push({group:shipGroup,start,end,progress:0,speed:0.002+Math.random()*0.002,trailGeo,trailLine,trailLen,body,engGlow});
    };
    let nextShipAt=1+Math.random()*3;
    // Camera zoom target when a planet is clicked/selected
    const zoomTarget={active:false,target:null,startDist:0,t:0};
    const mwp=new Float32Array(1334*3);
    for(let i=0;i<mwp.length;i+=3){const a=Math.random()*Math.PI*2,s=(Math.random()-.5)*.25,r=90+Math.random()*40;mwp[i]=r*Math.cos(a);mwp[i+1]=r*Math.sin(s)*6;mwp[i+2]=r*Math.sin(a);}
    const mwg=new T.BufferGeometry();mwg.setAttribute("position",new T.BufferAttribute(mwp,3));
    scene.add(new T.Points(mwg,new T.PointsMaterial({color:0x8899cc,size:.08,transparent:true,opacity:.3})));
    const sunMesh=new T.Mesh(new T.SphereGeometry(1.2,32,32),new T.MeshBasicMaterial({color:0xfff8e0}));scene.add(sunMesh);
    const flare=solarGlow(T,scene);
    scene.add(new T.PointLight(0xfff5e0,2.2,80));scene.add(new T.AmbientLight(0x263957,.88));
    planets.forEach(p=>{
      const pts=[];
      for(let a=0;a<=Math.PI*2;a+=Math.PI/48){
        const lx=Math.cos(a)*p.orbitRadius3d,lz=Math.sin(a)*p.orbitRadius3d;
        const yi=lz*Math.sin(p.orbitInc),zi=lz*Math.cos(p.orbitInc);
        const x=lx*Math.cos(p.orbitAsc)-zi*Math.sin(p.orbitAsc),z=lx*Math.sin(p.orbitAsc)+zi*Math.cos(p.orbitAsc);
        pts.push(new T.Vector3(x,yi,z));
      }
      // Wild orbits: paler and more translucent to keep focus on natal ring
      scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:p.isWild?0x2a3a50:0x1a2a44,transparent:true,opacity:p.isWild?0.08:.2})));
    });
    const planetMeshes=[];
    planets.forEach((p,i)=>{
      const size=(0.14+(p.size/15000)*0.24)*1.7*(p.isWild?0.75:1); // wilds slightly smaller
      const mesh=planetMesh(p,size,sky.atlas);
      scene.add(mesh);
      atmosphere(T,mesh,p,i===playerIdx);
      if(i===playerIdx){
        markHome(T,mesh,1);
      }else if(myColonyIndices&&myColonyIndices.indexOf(i)>=0){
        // Cyan ring for my colonies (distinct from golden natal ring)
        const rMesh=new T.Mesh(new T.RingGeometry(1.7,2.2,32),new T.MeshBasicMaterial({color:0x66bbff,transparent:true,opacity:.75,side:T.DoubleSide}));
        rMesh.rotation.x=Math.PI/2;mesh.add(rMesh);
      }
      const lCv=document.createElement("canvas");lCv.width=256;lCv.height=56;
      const isMyCol=myColonyIndices&&myColonyIndices.indexOf(i)>=0;
      const lCtx=lCv.getContext("2d");lCtx.fillStyle=i===playerIdx?"rgba(255,215,0,.95)":isMyCol?"rgba(120,200,255,.95)":p.isWild?"rgba(220,235,255,.7)":"rgba(160,200,240,.9)";
      lCtx.font=(p.isWild&&!isMyCol?"":"bold ")+"18px monospace";lCtx.textAlign="center";lCtx.fillText(p.name,128,38);
      const lMat=new T.SpriteMaterial({map:new T.CanvasTexture(lCv),transparent:true,opacity:0,depthTest:false});
      const sprite=new T.Sprite(lMat);sprite.scale.set(1.8/size,.4/size,1);sprite.position.set(0,1+.32/size,0);mesh.add(sprite);
      planetMeshes.push({mesh,planet:p,size,labelMat:lMat});
    });
    let running=false;
    const raycaster=new T.Raycaster();
    const oD=e=>{
      if(!running)return;
      const cd=camDrag.current;
      if(e.touches&&e.touches.length===2){
        // Pinch + two-finger pan start
        const dx=e.touches[0].clientX-e.touches[1].clientX;
        const dy=e.touches[0].clientY-e.touches[1].clientY;
        cd.pinchDist=Math.sqrt(dx*dx+dy*dy);
        cd.pinchCx=(e.touches[0].clientX+e.touches[1].clientX)/2;
        cd.pinchCy=(e.touches[0].clientY+e.touches[1].clientY)/2;
        cd.on=false;
        cd.pMoved=true; // mark that a multi-touch happened so single tap won't fire click
        return;
      }
      cd.on=true;cd.moved=false;cd.startedHere=true;cd.panMode=!!(e.shiftKey||e.button===2||e.ctrlKey);
      cd.x=e.clientX||(e.touches&&e.touches[0]&&e.touches[0].clientX||0);
      cd.y=e.clientY||(e.touches&&e.touches[0]&&e.touches[0].clientY||0);
      cd.vTheta=0;cd.vPhi=0;
    };
    const oM=e=>{
      if(!running)return;
      const cd=camDrag.current;
      // Two-finger: pinch zoom + pan target
      if(e.touches&&e.touches.length===2){
        const dx=e.touches[0].clientX-e.touches[1].clientX;
        const dy=e.touches[0].clientY-e.touches[1].clientY;
        const dist=Math.sqrt(dx*dx+dy*dy);
        const cx=(e.touches[0].clientX+e.touches[1].clientX)/2;
        const cy=(e.touches[0].clientY+e.touches[1].clientY)/2;
        if(cd.pinchDist){
          const delta=cd.pinchDist-dist;
          // Only treat as zoom if distance change is significant (>2.5px per frame).
          // Small parallel two-finger movement should pan, not zoom.
          if(Math.abs(delta)>2.5){
            cd.dist=Math.max(3,Math.min(80,cd.dist+(delta-Math.sign(delta)*2.5)*.06));
          }
        }
        // Two-finger pan: move target along camera's horizontal/vertical plane
        if(cd.pinchCx!=null){
          const mx=cx-cd.pinchCx,my=cy-cd.pinchCy;
          const panScale=cd.dist*0.0025;
          // Camera's right and up vectors for proper screen-aligned panning
          const rightX=Math.cos(cd.theta-Math.PI/2),rightZ=Math.sin(cd.theta-Math.PI/2);
          cd.tx-=mx*panScale*rightX;
          cd.tz-=mx*panScale*rightZ;
          cd.ty+=my*panScale;
          // Clamp target to reasonable galaxy bounds
          cd.tx=Math.max(-60,Math.min(60,cd.tx));
          cd.ty=Math.max(-30,Math.min(30,cd.ty));
          cd.tz=Math.max(-60,Math.min(60,cd.tz));
        }
        cd.pinchDist=dist;cd.pinchCx=cx;cd.pinchCy=cy;
        return;
      }
      if(!cd.on)return;
      const cx=e.clientX||(e.touches&&e.touches[0]&&e.touches[0].clientX||0);
      const cy=e.clientY||(e.touches&&e.touches[0]&&e.touches[0].clientY||0);
      if(Math.abs(cx-cd.x)>2||Math.abs(cy-cd.y)>2)cd.moved=true;
      if(cd.panMode){
        // Desktop: shift/right-click drag pans the target
        const mx=cx-cd.x,my=cy-cd.y;
        const panScale=cd.dist*0.003;
        const rightX=Math.cos(cd.theta-Math.PI/2),rightZ=Math.sin(cd.theta-Math.PI/2);
        cd.tx-=mx*panScale*rightX;
        cd.tz-=mx*panScale*rightZ;
        cd.ty+=my*panScale;
        cd.tx=Math.max(-60,Math.min(60,cd.tx));
        cd.ty=Math.max(-30,Math.min(30,cd.ty));
        cd.tz=Math.max(-60,Math.min(60,cd.tz));
      }else{
        cd.vTheta=(cx-cd.x)*.008;cd.vPhi=(cy-cd.y)*.006;
        cd.theta+=cd.vTheta;cd.phi+=cd.vPhi;
      }
      cd.x=cx;cd.y=cy;
    };
    const oU=e=>{
      if(!running)return;
      const cd=camDrag.current;
      // Reset multi-touch state when fingers lift
      cd.pinchDist=null;cd.pinchCx=null;cd.pinchCy=null;
      const wasPan=cd.panMode;
      cd.on=false;cd.panMode=false;
      // Block click after multi-touch — small delay to avoid stray clicks
      if(cd.pMoved){setTimeout(()=>{cd.pMoved=false;},100);return;}
      if(!cd.moved&&cd.startedHere&&!wasPan){
        const rect=renderer.domElement.getBoundingClientRect();
        const mx=((e.clientX-rect.left)/rect.width)*2-1,my=-((e.clientY-rect.top)/rect.height)*2+1;
        raycaster.setFromCamera({x:mx,y:my},cam);
        const hits=raycaster.intersectObjects(planetMeshes.map(pm=>pm.mesh),false);
        if(hits.length>0){
          const idx2=planetMeshes.findIndex(pm=>pm.mesh===hits[0].object);
          if(idx2>=0){
            // Trigger cinematic zoom before selection
            zoomTarget.active=true;
            zoomTarget.startDist=cd.dist;
            zoomTarget.t=0;
            setTimeout(()=>onSelect(idx2),280);
          }
        }
      }
      cd.startedHere=false;
    };
    const onWheel=e=>{if(!running)return;const cd=camDrag.current;cd.dist=Math.max(3,Math.min(80,cd.dist+e.deltaY*.025));};
    const onContextMenu=e=>e.preventDefault();
    renderer.domElement.addEventListener("contextmenu",onContextMenu);
    renderer.domElement.addEventListener("mousedown",oD);renderer.domElement.addEventListener("touchstart",oD,{passive:false});
    window.addEventListener("mousemove",oM);window.addEventListener("touchmove",oM,{passive:false});
    window.addEventListener("mouseup",oU);window.addEventListener("touchend",oU);
    renderer.domElement.addEventListener("wheel",onWheel,{passive:true});
    // Prevent browser zoom interfering with our pinch
    renderer.domElement.style.touchAction="none";
    const resize=()=>{
      if(!running)return;
      const w=window.innerWidth,h=window.innerHeight;
      if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h)renderer.setSize(w,h);
      cam.aspect=w/h;cam.updateProjectionMatrix();
    };
    window.addEventListener('resize',resize);
    let t=0,af,lastInteract=Date.now();

    // Track user interaction to toggle cinematic mode
    const markInteract=()=>{if(running)lastInteract=Date.now();};
    renderer.domElement.addEventListener("mousedown",markInteract);
    renderer.domElement.addEventListener("touchstart",markInteract);
    renderer.domElement.addEventListener("wheel",markInteract);
    const loop=()=>{
      af=requestAnimationFrame(loop);t+=.003;
      const cd=camDrag.current;
      if(!cd.on){cd.vTheta*=.92;cd.vPhi*=.92;cd.theta+=cd.vTheta;cd.phi+=cd.vPhi;}
      // Cinematic auto-rotation when user is idle for 3+ seconds
      const idle=(Date.now()-lastInteract)/1000;
      if(idle>3&&!cd.on){
        const fade=Math.min(1,(idle-3)/2);
        cd.theta+=0.0008*fade;
        cd.phi+=Math.sin(t*0.3)*0.0003*fade;
      }
      // Wrap phi modulo 2π for unrestricted vertical rotation (same trick as planet hub)
      const wPhi=((cd.phi%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
      const cx2=cd.dist*Math.sin(wPhi)*Math.cos(cd.theta)+cd.tx;
      const cy2=cd.dist*Math.cos(wPhi)+cd.ty;
      const cz2=cd.dist*Math.sin(wPhi)*Math.sin(cd.theta)+cd.tz;
      cam.position.set(cx2,cy2,cz2);
      // Flip camera "up" when in inverted hemisphere to prevent mirror/jitter at poles
      cam.up.set(0,wPhi<Math.PI?1:-1,0);
      cam.lookAt(cd.tx,cd.ty,cd.tz);
    // Twinkle regular stars subtly
      starLayers.forEach(l=>{
        l.mat.opacity=l.baseOp*(0.85+0.15*Math.sin(t*l.freq+l.phase));
      });
      // Bright stars scintillate more dramatically
      const bsSizes=bsGeo.attributes.position;
      bsMat.opacity=0.7+0.3*Math.sin(t*2);
      // Drift dust particles slowly
      const dpos=dustGeo.attributes.position.array;
      for(let i=0;i<dustCount;i++){
        dpos[i*3]+=dustVel[i].vx;
        dpos[i*3+1]+=dustVel[i].vy;
        dpos[i*3+2]+=dustVel[i].vz;
        // Wrap around in a bubble near camera
        for(let k=0;k<3;k++){
          if(dpos[i*3+k]>30)dpos[i*3+k]=-30;
          if(dpos[i*3+k]<-30)dpos[i*3+k]=30;
        }
      }
      dustGeo.attributes.position.needsUpdate=true;
      // Comet spawning
      nextCometAt-=0.016;
      if(nextCometAt<=0){
        makeComet();
        nextCometAt=4+Math.random()*10;
      }
      // Ship spawning — more frequent than comets, gives "life" to galaxy
      nextShipAt-=0.016;
      if(nextShipAt<=0&&ships.length<5){
        makeShip();
        nextShipAt=3+Math.random()*5;
      }
      // Animate ships
      for(let si=ships.length-1;si>=0;si--){
        const sh=ships[si];
        sh.progress+=sh.speed;
        if(sh.progress>=1){
          scene.remove(sh.group);
          scene.remove(sh.trailLine);
          sh.trailGeo.dispose();
          ships.splice(si,1);
          continue;
        }
        // Linear trajectory with slight arc
        const px=sh.start.x+(sh.end.x-sh.start.x)*sh.progress;
        const py=sh.start.y+(sh.end.y-sh.start.y)*sh.progress+Math.sin(sh.progress*Math.PI)*1.5;
        const pz=sh.start.z+(sh.end.z-sh.start.z)*sh.progress;
        sh.group.position.set(px,py,pz);
        // Orient ship toward movement direction
        const npx=sh.start.x+(sh.end.x-sh.start.x)*Math.min(1,sh.progress+0.01);
        const npz=sh.start.z+(sh.end.z-sh.start.z)*Math.min(1,sh.progress+0.01);
        sh.group.lookAt(npx,py,npz);
        // Trail follows
        const tp=sh.trailGeo.attributes.position.array;
        for(let j=sh.trailLen-1;j>0;j--){
          tp[j*3]=tp[(j-1)*3];tp[j*3+1]=tp[(j-1)*3+1];tp[j*3+2]=tp[(j-1)*3+2];
        }
        tp[0]=px;tp[1]=py;tp[2]=pz;
        sh.trailGeo.attributes.position.needsUpdate=true;
        // Engine glow flicker
        sh.engGlow.material.opacity=0.7+Math.random()*0.3;
        // Fade in/out
        const fade=sh.progress<0.05?sh.progress/0.05:sh.progress>0.95?(1-sh.progress)/0.05:1;
        sh.body.material.opacity=fade;
        sh.body.material.transparent=true;
        sh.trailLine.material.opacity=0.5*fade;
      }
      // Cinematic zoom animation
      if(zoomTarget.active){
        zoomTarget.t+=0.025;
        const z=Math.min(1,zoomTarget.t);
        const eased=z<0.5?2*z*z:1-Math.pow(-2*z+2,2)/2;
        cd.dist=zoomTarget.startDist+(6-zoomTarget.startDist)*eased*0.5;
        if(z>=1){zoomTarget.active=false;cd.dist=zoomTarget.startDist;}
      }
      // Animate comets
      for(let ci=comets.length-1;ci>=0;ci--){
        const co=comets[ci];
        co.progress+=co.speed;
        if(co.progress>=1){
          scene.remove(co.trailLine);
          scene.remove(co.head);
          co.trail.dispose();
          comets.splice(ci,1);
          continue;
        }
        // Arc through the scene — curved path
        const px=co.start.x+(co.end.x-co.start.x)*co.progress;
        const py=co.start.y+(co.end.y-co.start.y)*co.progress+Math.sin(co.progress*Math.PI)*15;
        const pz=co.start.z+(co.end.z-co.start.z)*co.progress;
        co.head.position.set(px,py,pz);
        // Shift trail positions
        const tp=co.trail.attributes.position.array;
        for(let j=co.trailLen-1;j>0;j--){
          tp[j*3]=tp[(j-1)*3];
          tp[j*3+1]=tp[(j-1)*3+1];
          tp[j*3+2]=tp[(j-1)*3+2];
        }
        tp[0]=px;tp[1]=py;tp[2]=pz;
        co.trail.attributes.position.needsUpdate=true;
        // Fade in/out
        const fade=co.progress<0.1?co.progress/0.1:co.progress>0.9?(1-co.progress)/0.1:1;
        co.head.material.opacity=fade;
        co.trailLine.material.opacity=0.7*fade;
      }
      planetMeshes.forEach(({mesh,planet:p,size,labelMat})=>{
        const pos=orbitPos(p,t);mesh.position.set(pos.x,pos.y,pos.z);mesh.rotation.y=performance.now()*.000022+p.orbitAngle3d;
        const dist=cam.position.distanceTo(mesh.position);labelMat.opacity=dist<14?Math.min(1,(14-dist)/5):0;
      });
      updateDetail(planetMeshes,cam,performance.now());
      sky.update(cam,planetMeshes);
      const pulse=.97+Math.sin(t*1.2)*.03;sunMesh.scale.setScalar(pulse);flare.material.opacity=.92+Math.sin(t*1.5)*.06;
      renderer.render(scene,cam);
    };
    stateRef.current.start=()=>{
      running=true;div.appendChild(renderer.domElement);
      resize();lastInteract=Date.now();loop();
      return ()=>{running=false;cancelAnimationFrame(af);camDrag.current.on=false;};
    };
    return()=>{
      cancelAnimationFrame(af);window.removeEventListener('resize',resize);
      renderer.domElement.removeEventListener("mousedown",oD);renderer.domElement.removeEventListener("touchstart",oD);
      renderer.domElement.removeEventListener("mousedown",markInteract);renderer.domElement.removeEventListener("touchstart",markInteract);renderer.domElement.removeEventListener("wheel",markInteract);
      window.removeEventListener("mousemove",oM);window.removeEventListener("touchmove",oM);
      window.removeEventListener("mouseup",oU);window.removeEventListener("touchend",oU);
      renderer.domElement.removeEventListener("wheel",onWheel);
      renderer.domElement.removeEventListener("contextmenu",onContextMenu);
      sky.dispose();
    };
  },[renderer,planets,playerIdx,gSeed,myColonyIndices]);
  useLayoutEffect(()=>{
    if(active)return stateRef.current.start();
  },[active,renderer,planets,playerIdx,gSeed,myColonyIndices]);
  const recenter=()=>{
    const cd=camDrag.current;
    // Smoothly snap target back to origin
    cd.tx=0;cd.ty=0;cd.tz=0;cd.dist=28;
  };
  return <div style={{width:"100%",height:"100%",position:"relative"}}>
    <div ref={mountRef} style={{width:"100%",height:"100%",cursor:"grab"}}/>
    <button onClick={recenter} style={{position:"absolute",bottom:12,left:12,padding:"5px 10px",background:"rgba(8,14,24,0.85)",border:"1px solid #1a3050",borderRadius:6,color:"#9abcd8",fontSize:10,cursor:"pointer",zIndex:5,backdropFilter:"blur(4px)",fontFamily:"monospace"}}>☀ RECENTRER</button>
  </div>;
}
function ExplorationMode({renderer,planets,playerIdx,gSeed,startIndex,onClose}){
  const mountRef=useRef();
  const stateRef=useRef({});
  const ctrlRef=useRef({
    // Camera state
    yaw:0,pitch:0,
    // Movement state
    velocity:null,    // THREE.Vector3, set after THREE loads
    targetThrust:0,   // 0 to 1
    currentThrust:0,
    // Joystick state
    joyActive:false,joyX:0,joyY:0,joyCenterX:0,joyCenterY:0,joyRadius:0,joyTouchId:null,
    // Thrust button state
    thrustActive:false,thrustTouchId:null,
    // Brake button state
    brakeActive:false,brakeTouchId:null,
    // HUD
    speed:0,nearestPlanet:null,nearestDist:0
  });
  const [hud,setHud]=useState({speed:0,nearest:"",dist:0,anomNear:null,anomDist:0,radarAngle:0,radarTotal:0,radarVertical:0});

  useLayoutEffect(()=>{
    const T=THREE,div=mountRef.current;
    const W=window.innerWidth,H=window.innerHeight;
    // Scene + camera
    const scene=new T.Scene();
    const cam=new T.PerspectiveCamera(75,W/H,0.08,5000);
    ctrlRef.current.velocity=new T.Vector3(0,0,0);

    // ── World scale: ×15 vs galaxy view ──
    const SCALE=15;

    const sky=galaxySky(T,scene,planets,gSeed,SCALE);
    // Soft circular star texture (avoid pixel-square rendering)
    const starCv=document.createElement("canvas");starCv.width=starCv.height=32;
    const sCtx=starCv.getContext("2d");
    const sGr=sCtx.createRadialGradient(16,16,0,16,16,16);
    sGr.addColorStop(0,"rgba(255,255,255,1)");
    sGr.addColorStop(0.5,"rgba(255,255,255,0.5)");
    sGr.addColorStop(1,"rgba(255,255,255,0)");
    sCtx.fillStyle=sGr;sCtx.fillRect(0,0,32,32);
    const starTex=new T.CanvasTexture(starCv);

    // Star layers — far background, smaller pixel sizes
    const starLayers=[];
    [[6000,800,2000,2.0,0.85,0xffffff],[3500,600,1500,1.6,0.6,0xddeeff],[1800,400,900,1.2,0.4,0xaaccff]].forEach(d=>{
      const cnt=d[0],mn=d[1],mx=d[2],sz=d[3],op=d[4],col=d[5];
      const sp=new Float32Array(cnt*3);
      for(let i=0;i<cnt*3;i+=3){
        const a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1),r=mn+Math.random()*(mx-mn);
        sp[i]=r*Math.sin(b)*Math.cos(a);sp[i+1]=r*Math.sin(b)*Math.sin(a);sp[i+2]=r*Math.cos(b);
      }
      const sg=new T.BufferGeometry();sg.setAttribute("position",new T.BufferAttribute(sp,3));
      const mat=new T.PointsMaterial({map:starTex,color:col,size:sz,transparent:true,opacity:op,sizeAttenuation:false,depthWrite:false,blending:T.AdditiveBlending,alphaTest:0.01});
      const pts=new T.Points(sg,mat);
      scene.add(pts);
      starLayers.push({pts,mat,baseOp:op});
    });

    // ── Parallax dust — close to camera, gives sense of motion ──
    // Use a soft circular sprite texture (avoid square pixel rendering on mobile)
    const dustCv=document.createElement("canvas");dustCv.width=dustCv.height=32;
    const dCtx=dustCv.getContext("2d");
    const dGr=dCtx.createRadialGradient(16,16,0,16,16,16);
    dGr.addColorStop(0,"rgba(255,255,255,0.9)");
    dGr.addColorStop(0.4,"rgba(180,210,240,0.35)");
    dGr.addColorStop(1,"rgba(180,210,240,0)");
    dCtx.fillStyle=dGr;dCtx.fillRect(0,0,32,32);
    const dustTex=new T.CanvasTexture(dustCv);

    const dustCount=400;
    const dustPts=new Float32Array(dustCount*3);
    const DUST_RADIUS=120;
    const DUST_INNER=20; // never spawn dust closer than this
    for(let i=0;i<dustCount;i++){
      // Random position in spherical shell (avoid clustering at center)
      const a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1);
      const r=DUST_INNER+Math.random()*(DUST_RADIUS-DUST_INNER);
      dustPts[i*3]=r*Math.sin(b)*Math.cos(a);
      dustPts[i*3+1]=r*Math.sin(b)*Math.sin(a);
      dustPts[i*3+2]=r*Math.cos(b);
    }
    const dustGeo=new T.BufferGeometry();
    dustGeo.setAttribute("position",new T.BufferAttribute(dustPts,3));
    const dustMat=new T.PointsMaterial({
      map:dustTex,
      color:0xaaccdd,
      size:0.6,
      transparent:true,
      opacity:0.35,
      blending:T.AdditiveBlending,
      depthWrite:false,
      alphaTest:0.01
    });
    const dust=new T.Points(dustGeo,dustMat);
    scene.add(dust);

    // ── Sun at center, scaled up ──
    scene.add(new T.Mesh(new T.SphereGeometry(1.2*SCALE,32,32),new T.MeshBasicMaterial({color:0xfff8e0})));
    solarGlow(T,scene,SCALE);
    scene.add(new T.PointLight(0xfff5e0,2.2,1200));
    scene.add(new T.AmbientLight(0x263957,.88));

    // ── Planets — scaled positions + sized for visibility ──
    const planetMeshes=[];

    planets.forEach((p,i)=>{
      // Compute position from orbit data (keep planets at roughly current angle)
      const a=(p.orbitAngle3d||0);
      const lx=Math.cos(a)*p.orbitRadius3d,lz=Math.sin(a)*p.orbitRadius3d;
      const yi=lz*Math.sin(p.orbitInc||0),zi=lz*Math.cos(p.orbitInc||0);
      const x=(lx*Math.cos(p.orbitAsc||0)-zi*Math.sin(p.orbitAsc||0))*SCALE;
      const z=(lx*Math.sin(p.orbitAsc||0)+zi*Math.cos(p.orbitAsc||0))*SCALE;
      const y=yi*SCALE;

      // Size: bigger than galaxy view so visible up close, but still small in immensity
      const size=(0.14+(p.size/15000)*0.24)*1.7*(p.isWild?0.75:1)*4;

      const mesh=planetMesh(p,size,sky.atlas);
      mesh.position.set(x,y,z);
      mesh.userData.angle=p.orbitAngle3d;
      scene.add(mesh);

      atmosphere(T,mesh,p,i===playerIdx);

      planetMeshes.push({mesh,planet:p,pos:new T.Vector3(x,y,z),size});
    });

    const life=orbitalLife(scene,sky.atlas,planetMeshes);
    // Frame the sunlit limb of home for every orbital orientation.
    const focus=(index,mode)=>{
      const chosen=planetMeshes[index];
      const myPlanetPos=chosen.pos;
      const control=ctrlRef.current;
      control.velocity.set(0,0,0);
      Object.assign(control,{joyActive:false,joyX:0,joyY:0,joyTouchId:null,thrustActive:false,brakeActive:false,
        targetThrust:0,currentThrust:0,speed:0});
      const radial=myPlanetPos.clone().normalize();
      const up=new T.Vector3(0,1,0);
      const offset=radial.clone().cross(up).normalize()
        .addScaledVector(radial,-.72).addScaledVector(up,.34).normalize();
      const distance=chosen.size*(cam.aspect<1?4.7:3.05);
      cam.position.copy(myPlanetPos).addScaledVector(offset,distance);
      const right=up.clone().cross(offset).normalize();
      cam.lookAt(myPlanetPos.clone().addScaledVector(right,cam.aspect<1?0:distance*.17));
      if(mode==='eclipse')life.eclipse(chosen,cam);
      if(mode==='belt'){
        cam.position.set(beltRadius,0,0);
        cam.lookAt(beltRadius-2,0,36);
      }
      if(mode==='night'){
        offset.copy(radial).addScaledVector(right,.58).normalize();
        cam.position.copy(myPlanetPos).addScaledVector(offset,cam.aspect<1?distance:chosen.size*2.45);
        cam.lookAt(myPlanetPos);
      }
      // Initialize yaw/pitch from camera orientation
      const dir=new T.Vector3();cam.getWorldDirection(dir);
      ctrlRef.current.yaw=Math.atan2(-dir.x,-dir.z);
      ctrlRef.current.pitch=Math.asin(dir.y);
    };

    // ── Animation loop ──
    let af=0,lastT=performance.now(),hudT=0;
    const tmpVec=new T.Vector3();
    const fwdVec=new T.Vector3();
    const animate=()=>{
      const now=performance.now();
      const dt=Math.min(0.1,(now-lastT)/1000);
      lastT=now;
      const c=ctrlRef.current;

      // ── Apply yaw/pitch from joystick to camera quaternion ──
      // Joystick X → yaw rotation rate
      // Joystick Y → pitch rotation rate
      const yawSpeed=1.6;   // rad/sec at full deflection
      const pitchSpeed=1.2;
      if(c.joyActive){
        c.yaw-=c.joyX*yawSpeed*dt;
        c.pitch-=c.joyY*pitchSpeed*dt;
        // No clamp — full vertical freedom (like planet hub).
      }
      // Apply yaw/pitch to camera (Euler order YXZ)
      const e=new T.Euler(c.pitch,c.yaw,0,"YXZ");
      cam.quaternion.setFromEuler(e);

      // ── Thrust + velocity ──
      const targetThrust=c.thrustActive?1:(c.brakeActive?-0.5:0);
      // Smooth thrust ramp
      const accelRate=2.2; // how fast thrust ramps
      c.currentThrust+=(targetThrust-c.currentThrust)*Math.min(1,accelRate*dt);

      // Get camera forward direction
      cam.getWorldDirection(fwdVec);
      const MAX_SPEED=22;       // units/sec at full thrust
      const ACCEL=18;           // velocity change rate
      const DRAG=0.6;           // damping per second when no thrust
      // Apply thrust as acceleration along forward
      tmpVec.copy(fwdVec).multiplyScalar(c.currentThrust*ACCEL*dt);
      c.velocity.add(tmpVec);
      // Apply drag (always; gentle space friction so velocity decays)
      c.velocity.multiplyScalar(Math.max(0,1-DRAG*dt));
      // Clamp speed
      const sp=c.velocity.length();
      if(sp>MAX_SPEED)c.velocity.multiplyScalar(MAX_SPEED/sp);
      c.speed=sp;
      // Apply velocity
      cam.position.addScaledVector(c.velocity,dt);
      // Do not fly through a planet or its near clipping plane.
      for(const {pos,size,mesh} of planetMeshes){
        const radius=size*1.14+.09;
        if(cam.position.distanceToSquared(pos)<radius*radius){
          tmpVec.subVectors(cam.position,pos).normalize();
          cam.position.copy(pos).addScaledVector(tmpVec,radius);
          c.velocity.addScaledVector(tmpVec,-Math.min(0,c.velocity.dot(tmpVec)));
        }
        mesh.rotation.y=mesh.userData.angle+now*.000022;
      }

      life.update(cam,c.velocity,dt);
      // ── Recycle dust around camera so it always feels populated ──
      // When particles drift out of bubble, respawn them in shell around camera
      const dustPos=dust.geometry.attributes.position.array;
      const cx=cam.position.x,cy=cam.position.y,cz=cam.position.z;
      const R2=DUST_RADIUS*DUST_RADIUS;
      const RI2=DUST_INNER*DUST_INNER;
      for(let i=0;i<dustCount;i++){
        const ix=i*3;
        const dx=dustPos[ix]-cx,dy=dustPos[ix+1]-cy,dz=dustPos[ix+2]-cz;
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2>R2||d2<RI2){
          // Respawn in spherical shell around camera
          const a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1);
          const r=DUST_INNER+Math.random()*(DUST_RADIUS-DUST_INNER);
          dustPos[ix]=cx+r*Math.sin(b)*Math.cos(a);
          dustPos[ix+1]=cy+r*Math.sin(b)*Math.sin(a);
          dustPos[ix+2]=cz+r*Math.cos(b);
        }
      }
      dust.geometry.attributes.position.needsUpdate=true;

      updateDetail(planetMeshes,cam,performance.now());
      sky.update(cam,planetMeshes);
      // ── HUD: track nearest planet ──
      hudT+=dt;
      if(hudT>0.25){
        hudT=0;
        let bestDist=1e9,bestP=null;
        planetMeshes.forEach(pm=>{
          const dd=cam.position.distanceTo(pm.pos);
          if(dd<bestDist){bestDist=dd;bestP=pm.planet;}
        });
        c.nearestPlanet=bestP;
        c.nearestDist=bestDist;
        setHud({speed:c.speed,nearest:bestP?.name,dist:Math.round(bestDist)});
      }

      renderer.render(scene,cam);
      af=requestAnimationFrame(animate);
    };
    stateRef.current.visit=(index,mode)=>{
      focus(index,mode);hudT=1;lastT=performance.now();
    };
    stateRef.current.start=index=>{
      div.appendChild(renderer.domElement);
      const resize=()=>{
        const w=window.innerWidth,h=window.innerHeight;
        if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h)renderer.setSize(w,h);
      cam.aspect=w/h;cam.updateProjectionMatrix();
      };
      resize();focus(index);hudT=1;lastT=performance.now();
      window.addEventListener('resize',resize);
      animate();
      return ()=>{cancelAnimationFrame(af);window.removeEventListener('resize',resize);};
    };
    return ()=>{cancelAnimationFrame(af);sky.dispose();};
  },[renderer,planets,playerIdx,gSeed]);
  useLayoutEffect(()=>{
    if(startIndex!==null)return stateRef.current.start(startIndex);
  },[startIndex,renderer,planets,playerIdx,gSeed]);

  // ── Touch handlers for joystick ──
  const onJoyStart=(e)=>{
    e.preventDefault&&e.preventDefault();
    // Use changedTouches to grab the NEW finger that just landed,
    // not e.touches[0] which could be a finger held elsewhere (e.g. thrust button)
    const t=e.changedTouches?e.changedTouches[0]:e;
    const rect=e.currentTarget.getBoundingClientRect();
    const c=ctrlRef.current;
    c.joyCenterX=rect.left+rect.width/2;
    c.joyCenterY=rect.top+rect.height/2;
    c.joyRadius=rect.width/2;
    c.joyActive=true;
    c.joyTouchId=e.changedTouches?t.identifier:null;
    // Apply initial position from this specific touch
    const dx=t.clientX-c.joyCenterX,dy=t.clientY-c.joyCenterY;
    const len=Math.sqrt(dx*dx+dy*dy);
    const max=c.joyRadius;
    if(len>max){c.joyX=dx/len;c.joyY=dy/len;}
    else{c.joyX=dx/max;c.joyY=dy/max;}
    const DZ=0.12;
    if(Math.abs(c.joyX)<DZ)c.joyX=0;
    if(Math.abs(c.joyY)<DZ)c.joyY=0;
  };
  const onJoyMove=(e)=>{
    e.preventDefault&&e.preventDefault();
    const c=ctrlRef.current;
    if(!c.joyActive)return;
    let t=null;
    if(e.touches){
      for(let i=0;i<e.touches.length;i++)if(e.touches[i].identifier===c.joyTouchId){t=e.touches[i];break;}
      if(!t)return;
    }else t=e;
    const dx=t.clientX-c.joyCenterX,dy=t.clientY-c.joyCenterY;
    const len=Math.sqrt(dx*dx+dy*dy);
    const max=c.joyRadius;
    if(len>max){c.joyX=dx/len;c.joyY=dy/len;}
    else{c.joyX=dx/max;c.joyY=dy/max;}
    // Dead zone
    const DZ=0.12;
    if(Math.abs(c.joyX)<DZ)c.joyX=0;
    if(Math.abs(c.joyY)<DZ)c.joyY=0;
  };
  const onJoyEnd=(e)=>{
    e.preventDefault&&e.preventDefault();
    const c=ctrlRef.current;
    // Only clear if our tracked finger is the one that lifted
    if(e.changedTouches&&c.joyTouchId!==null){
      let ourFingerLifted=false;
      for(let i=0;i<e.changedTouches.length;i++){
        if(e.changedTouches[i].identifier===c.joyTouchId){ourFingerLifted=true;break;}
      }
      if(!ourFingerLifted)return;
    }
    c.joyActive=false;c.joyX=0;c.joyY=0;c.joyTouchId=null;
  };

  // ── Touch handlers for thrust button ──
  const onThrustStart=(e)=>{e.preventDefault&&e.preventDefault();ctrlRef.current.thrustActive=true;};
  const onThrustEnd=(e)=>{e.preventDefault&&e.preventDefault();ctrlRef.current.thrustActive=false;};

  // ── Brake (reverse) handlers ──
  const onBrakeStart=(e)=>{e.preventDefault&&e.preventDefault();ctrlRef.current.brakeActive=true;};
  const onBrakeEnd=(e)=>{e.preventDefault&&e.preventDefault();ctrlRef.current.brakeActive=false;};

  return(
    <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,zIndex:300,background:"#000005",overflow:"hidden",touchAction:"none"}}>
      {/* 3D scene */}
      <div ref={mountRef} style={{position:"absolute",top:0,left:0,width:"100%",height:"100%"}}/>

      {/* Top HUD */}
      <div style={{position:"absolute",top:"calc(10px + env(safe-area-inset-top,0px))",left:"calc(10px + env(safe-area-inset-left,0px))",right:"calc(10px + env(safe-area-inset-right,0px))",display:"flex",justifyContent:"space-between",alignItems:"flex-start",pointerEvents:"none",zIndex:5}}>
        <button onClick={onClose} style={{padding:"8px 12px",background:"rgba(8,14,24,0.85)",border:"1px solid #1a3050",borderRadius:6,color:"#9abcd8",fontSize:11,cursor:"pointer",pointerEvents:"auto",fontFamily:"monospace",fontWeight:"bold",letterSpacing:1,backdropFilter:"blur(4px)"}}>{"← SORTIR"}</button>
        <div style={{padding:"8px 12px",background:"rgba(8,14,24,0.85)",border:"1px solid #1a3050",borderRadius:6,color:"#9abcd8",fontSize:9,fontFamily:"monospace",letterSpacing:1,backdropFilter:"blur(4px)",textAlign:"right",lineHeight:1.5}}>
          <div style={{color:"#7adfe8",fontWeight:"bold"}}>{"VITESSE: "+hud.speed.toFixed(1)+" U/S"}</div>
          {hud.nearest?<div style={{color:"#9adda0",fontSize:8,marginTop:2}}>{"PROCHE: "+hud.nearest+" ("+hud.dist+"U)"}</div>:null}
        </div>
      </div>

      <nav className="destinations" aria-label="Destinations en vol">
        <button onClick={()=>stateRef.current.visit(nightWorld,'night')}>Côté nuit</button>
        <button onClick={()=>stateRef.current.visit(rare[0],'eclipse')}>Éclipse</button>
        <button onClick={()=>stateRef.current.visit(0,'belt')}>Astéroïdes</button>
      </nav>
      {/* Crosshair */}
      <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",pointerEvents:"none",zIndex:4}}>
        <div style={{width:24,height:24,border:"1px solid rgba(150,200,255,0.4)",borderRadius:"50%",position:"relative"}}>
          <div style={{position:"absolute",top:11,left:-2,width:4,height:1,background:"rgba(150,200,255,0.6)"}}/>
          <div style={{position:"absolute",top:11,right:-2,width:4,height:1,background:"rgba(150,200,255,0.6)"}}/>
          <div style={{position:"absolute",left:11,top:-2,width:1,height:4,background:"rgba(150,200,255,0.6)"}}/>
          <div style={{position:"absolute",left:11,bottom:-2,width:1,height:4,background:"rgba(150,200,255,0.6)"}}/>
        </div>
      </div>

      {/* Joystick — bottom right */}
      <div
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
        onMouseDown={onJoyStart}
        onMouseMove={(e)=>{if(ctrlRef.current.joyActive)onJoyMove(e);}}
        onMouseUp={onJoyEnd}
        onMouseLeave={onJoyEnd}
        style={{
          position:"absolute",
          bottom:"calc(20px + env(safe-area-inset-bottom,0px))",
          right:"calc(20px + env(safe-area-inset-right,0px))",
          width:140,height:140,
          borderRadius:"50%",
          background:"radial-gradient(circle,rgba(20,40,80,0.4),rgba(8,14,24,0.65))",
          border:"2px solid rgba(80,140,200,0.4)",
          touchAction:"none",
          zIndex:10,
          backdropFilter:"blur(2px)"
        }}>
        {/* Inner stick visualization */}
        <JoyStickIndicator/>
        <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",fontSize:8,color:"rgba(150,200,255,0.5)",fontFamily:"monospace",letterSpacing:1,pointerEvents:"none",userSelect:"none"}}>{"NAV"}</div>
      </div>

      {/* Thrust button — bottom left */}
      <div
        onTouchStart={onThrustStart}
        onTouchEnd={onThrustEnd}
        onTouchCancel={onThrustEnd}
        onMouseDown={onThrustStart}
        onMouseUp={onThrustEnd}
        onMouseLeave={onThrustEnd}
        style={{
          position:"absolute",
          bottom:"calc(20px + env(safe-area-inset-bottom,0px))",
          left:"calc(20px + env(safe-area-inset-left,0px))",
          width:90,height:90,
          borderRadius:"50%",
          background:"radial-gradient(circle,rgba(40,80,140,0.6),rgba(20,40,80,0.85))",
          border:"2px solid rgba(120,180,240,0.6)",
          display:"flex",alignItems:"center",justifyContent:"center",
          color:"#c8e0ff",fontSize:11,fontFamily:"monospace",fontWeight:"bold",letterSpacing:1,
          touchAction:"none",zIndex:10,
          userSelect:"none",
          backdropFilter:"blur(2px)"
        }}>
        <div style={{textAlign:"center",lineHeight:1.3,pointerEvents:"none"}}>
          <div style={{fontSize:18}}>{"▲"}</div>
          <div style={{fontSize:8,letterSpacing:2}}>{"PROPULSION"}</div>
        </div>
      </div>

      {/* Brake button — small, above thrust */}
      <div
        onTouchStart={onBrakeStart}
        onTouchEnd={onBrakeEnd}
        onTouchCancel={onBrakeEnd}
        onMouseDown={onBrakeStart}
        onMouseUp={onBrakeEnd}
        onMouseLeave={onBrakeEnd}
        style={{
          position:"absolute",
          bottom:"calc(120px + env(safe-area-inset-bottom,0px))",
          left:"calc(20px + env(safe-area-inset-left,0px))",
          width:60,height:40,
          borderRadius:8,
          background:"rgba(60,40,40,0.7)",
          border:"1px solid rgba(180,100,100,0.5)",
          display:"flex",alignItems:"center",justifyContent:"center",
          color:"#e8a0a0",fontSize:9,fontFamily:"monospace",fontWeight:"bold",letterSpacing:1,
          touchAction:"none",zIndex:10,
          userSelect:"none",
          backdropFilter:"blur(2px)"
        }}>
        <span style={{pointerEvents:"none"}}>{"FREIN"}</span>
      </div>

  </div>);
}
function JoyStickIndicator(){
  // Update visual position by reading parent ref via a ref-less re-render approach.
  // For simplicity in this prototype, the indicator is purely decorative (a centered dot).
  // The actual control is read from ctrlRef in the animation loop.
  return(
    <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:30,height:30,borderRadius:"50%",background:"radial-gradient(circle,rgba(120,180,240,0.6),rgba(40,80,140,0.3))",border:"1px solid rgba(150,200,255,0.5)",pointerEvents:"none"}}/>
  );
}

const gSeed=12345000;
const planets=Array.from({length:150},(_,i)=>i<50?mkP(gSeed,i):mkP(gSeed,i-50,{isWild:true}));
const rare=borealIndices(planets,gSeed);
const nightWorld=planets.findIndex(p=>!p.isWild&&p.type==='Forestière'&&p.moons>0);
const ocean=planets.findIndex(p=>p.type==='Océanique'&&!p.isWild);
const buttonStyle={border:'1px solid #6797ac77',borderRadius:12,padding:'11px clamp(6px,1.3vw,12px)',background:'#061020ed',color:'#d2edff',font:'13px system-ui',cursor:'pointer'};
export default function App(){
  const [flight,setFlight]=useState(null);
  const [selection,select]=useState(0);
  const [error,setError]=useState(false);
  const [renderer,setRenderer]=useState(null);
  const [visited,setVisited]=useState(false);
  useEffect(()=>{
    let engine;
    try{
      engine=new THREE.WebGLRenderer({antialias:true,alpha:false});
      engine.setPixelRatio(Math.min(window.devicePixelRatio,2));
      engine.setClearColor(0x000005,1);
      setRenderer(engine);
    }catch{setError(true);}
    return ()=>{if(engine){engine.dispose();engine.forceContextLoss();}};
  },[]);
  const props={planets,gSeed,playerIdx:0,renderer};
  return <main style={{position:'fixed',inset:0,background:'#040818',color:'#e4f6ff',font:'14px system-ui',touchAction:'none'}}>
    <style>{`
      .destinations{position:absolute;display:flex;top:calc(10px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);gap:4px;z-index:6}
      .destinations button{white-space:nowrap;cursor:pointer;color:#c9e6fa;background:#07101fdb;border:1px solid #749ccc50;padding:10px 12px;border-radius:20px;font:12px system-ui}
      .destinations button:active{background:#324769}
      @media(max-width:640px){.destinations{top:calc(65px + env(safe-area-inset-top,0px))}}
    `}</style>
    {!renderer?<div style={{padding:32}}>{error?'La 3D nécessite WebGL. Essaie dans Safari ou Chrome avec l’accélération graphique activée.':'Chargement de la galaxie…'}</div>:
    <>
      {visited&&<div hidden={flight===null}><ExplorationMode {...props} startIndex={flight} onClose={()=>setFlight(null)}/></div>}
      <div hidden={flight!==null} style={{width:'100%',height:'100%'}}>
      <GalaxyMap3D {...props} active={flight===null} onSelect={select}/>
      <div style={{position:'absolute',top:'5%',left:'max(5%,env(safe-area-inset-left))',pointerEvents:'none',textShadow:'0 2px 6px black'}}>
        <strong style={{letterSpacing:5}}>GALAXIA</strong>
        <div style={{marginTop:6}}>{planets[selection].name} · {planets[selection].type}</div>
      </div>
      <nav style={{position:'absolute',bottom:'max(58px,9%)',width:'100%',display:'flex',justifyContent:'center',gap:6,flexWrap:'wrap',pointerEvents:'none'}}>
        {[[0,'Maison'],[rare[0],'Zone boréale'],[ocean,'Océan'],[selection,'Explorer ici']].map(([i,title])=>
          <button key={title} style={{...buttonStyle,pointerEvents:'auto',color:i===rare[0]?'#e4b7ff':'#d2edff'}} onClick={()=>{setVisited(true);setFlight(i);}}>{title}</button>)}
      </nav></div>
    </>}
  </main>;
}
