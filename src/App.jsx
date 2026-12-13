import { borealIndices, atmosphere, galaxySky, markHome, solarGlow } from "./galaxySky";
import { useState, useEffect, useRef } from "react";
import * as THREE from "three";
window.THREE=THREE;
function rng(seed){let s=(seed|0)>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function noise2d(seed){
  const r=rng(seed),p=Array.from({length:256},(_,i)=>i);
  for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
  const P=[...p,...p],G=[[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
  const f=t=>t*t*t*(t*(t*6-15)+10),lp=(a,b,t)=>a+(b-a)*t,dt=([a,b],x,y)=>a*x+b*y;
  return(x,y)=>{const X=Math.floor(x)&255,Y=Math.floor(y)&255,xf=x-Math.floor(x),yf=y-Math.floor(y),u=f(xf),v=f(yf);return lp(lp(dt(G[P[P[X]+Y]&7],xf,yf),dt(G[P[P[X+1]+Y]&7],xf-1,yf),u),lp(dt(G[P[P[X]+Y+1]&7],xf,yf-1),dt(G[P[P[X+1]+Y+1]&7],xf-1,yf-1),u),v);};
}
const fbm=(n,x,y,o=6,lac=2.1,gain=0.5)=>{let v=0,a=0.5,f=1,m=0;for(let i=0;i<o;i++){v+=n(x*f,y*f)*a;m+=a;a*=gain;f*=lac;}return v/m;};
// Cylindrical/seamless fbm: wraps naturally around theta (longitude in radians)
// Single noise sample on (cos(theta), sin(theta)) projected points -> naturally periodic
// Latitude variation is encoded by stretching/offsetting the sample point
function cylFbm(nn,freq,latVal,oct,lac,gain,theta,phaseX,phaseY){
  const k=freq/(2*Math.PI);
  // Project longitude to a 2D circular path, modulated by latitude
  // latVal is in [0, 2], so we offset along both axes using lat
  const px=(phaseX||0);
  const py=(phaseY||0);
  // Radius grows with frequency so higher-freq details get more variation
  const cx=Math.cos(theta)*k+px;
  const cy=Math.sin(theta)*k+py;
  // Use latVal as a secondary offset (linear in y direction for each axis)
  return fbm(nn,cx+latVal*freq*0.3,cy+latVal*freq*0.3,oct||4,lac||2,gain||0.5);
}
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
function genMiniTexture(planet,szArg){
  const sz=szArg||64,cv=document.createElement("canvas");cv.width=sz;cv.height=sz;
  const ctx=cv.getContext("2d"),img=ctx.createImageData(sz,sz),d=img.data;
  const n=noise2d(planet.seed),n2=noise2d(planet.seed+11111);
  const p=getPlanetPalette(planet),isG=planet.type==="Gazeuse",wl=planet.water/100;
  const isVolc=planet.type==="Volcanique",isDesert=planet.type==="Désertique",isIce=planet.type==="Glaciale",isOcean=planet.type==="Oceanique"||planet.type==="Océanique",isForest=planet.type==="Forestière"||planet.type==="Forestiere";
  // ── Compute waterThreshold via percentile pre-sampling ──
  // Map planet water% to a noise threshold that GUARANTEES the right amount of land,
  // regardless of Perlin distribution. Cap for ocean planets so land islands are always visible.
  let waterThreshold=0;
  if(!isG){
    let targetWater=wl;
    // For ocean planets, cap so at least 15% land is visible (matches genSurfaceTexture rule)
    if(planet.type==="Océanique"||planet.type==="Oceanique")targetWater=Math.min(0.85,Math.max(0.65,wl));
    // Pre-sample combined elevation on a coarse grid
    const samples=[];
    const SS=24;
    for(let sy=0;sy<SS;sy++){for(let sx=0;sx<SS;sx++){
      const slon=sx/SS*4,slat=sy/SS*2;
      const se1=fbm(n,slon,slat,5,2.0,0.52);
      const se2=fbm(n2,slon*1.3+3,slat*1.3+3,3);
      samples.push(se1*0.65+se2*0.35);
    }}
    samples.sort((a,b)=>a-b);
    const pi=Math.min(samples.length-1,Math.max(0,Math.floor(samples.length*targetWater)));
    waterThreshold=samples[pi];
  }
  for(let py=0;py<sz;py++){for(let px=0;px<sz;px++){
    const lon=px/sz*4,lat=py/sz*2;let r,g,b;
    if(isG){const tb=fbm(n,lon*.7,lat*2.8,4)*.32,bnd=Math.sin((py/sz+tb)*Math.PI*10),t=(bnd+1)/2,det=fbm(n2,lon*1.5+3,lat*4+3,3),mx=t*.6+det*.4,c1=mix(p.b1,p.b2,mx);r=clamp(c1[0]+(det-.5)*25);g=clamp(c1[1]+(det-.5)*20);b=clamp(c1[2]+(det-.5)*12);if(bnd<-.35){r=Math.round(r*.72+p.b3[0]*.28);g=Math.round(g*.72+p.b3[1]*.28);b=Math.round(b*.72+p.b3[2]*.28);}}
    else{const el=fbm(n,lon,lat,5,2.0,0.52),el2=fbm(n2,lon*1.3+3,lat*1.3+3,3),combined=el*.65+el2*.35;
    // waterThreshold pre-computed via percentile sampling (see above main loop)
    const isW=combined<waterThreshold;
    const pf=Math.abs(py/sz-.5)*2,pb=Math.max(0,(pf-(isIce?0.72:0.92))/.10);
    if(isW){const shoreRange=Math.max(0.05,1-Math.abs(waterThreshold)*0.5);const sh=Math.pow(Math.max(0,1-(waterThreshold-combined)/shoreRange*2.5),2);
    if(isOcean){
      // Deep ocean currents — large-scale banded variation (visible from far)
      const currN=fbm(n,lon*1.2+13,lat*0.6+7,2);
      const curr=(currN-0.5)*0.7;
      // Cloud swirls — turbulent white patches (very visible)
      const cloudN=fbm(n2,lon*2.0,lat*2.3,4);
      const cloud=Math.max(0,(cloudN-0.48)*2.4);
      // Storm cells — bright spiral patches
      const stormN=fbm(n2,lon*3.2+21,lat*3.2+9,3);
      const storm=Math.max(0,(stormN-0.72)*3.0);
      // Tropical algae blooms — greenish patches (rare)
      const algaeN=fbm(n,lon*1.8+33,lat*1.8+19,2);
      const algae=Math.max(0,(algaeN-0.68)*1.5);
      const baseR=p.o[0]*(1+sh*.4+curr);
      const baseG=p.o[1]*(1+sh*.3+curr);
      const baseB=p.o[2]*(1+sh*.15+curr*0.4);
      r=clamp(baseR+cloud*180+storm*100+algae*30);
      g=clamp(baseG+cloud*190+storm*110+algae*70);
      b=clamp(baseB+cloud*200+storm*130+algae*20);
    }else{
      r=clamp(p.o[0]*(1+sh*.5));g=clamp(p.o[1]*(1+sh*.3));b=clamp(p.o[2]*(1+sh*.1));
    }
    }
    else{const landRange=Math.max(0.1,1-waterThreshold);const h=Math.max(0,(combined-waterThreshold)/landRange),det=fbm(n,lon*4+2,lat*4+2,3)*.5+.5;
    if(isVolc){
      // Volcanic terrain — sync'd with genSurfaceTexture logic, using h tiers
      const flowN=fbm(n,lon*1.6,lat*1.6,4);
      const fissureN=fbm(n2,lon*3.5+15,lat*3.5+15,4);
      const craterN=fbm(n,lon*1.2+33,lat*1.2+33,3);
      const rockVar=fbm(n2,lon*2.5+50,lat*2.5+50,3);

      let br,bg,bb;

      if(h<.32){
        // VALLEYS: lava streams + dark rock
        const lavaIntensity=Math.min(1,(0.32-h)/0.32);
        if(flowN>0){
          const lm=Math.min(1,flowN*2.0);
          const baseLavaR=p.l2[0]*(1-lm)+p.lava[0]*lm;
          const baseLavaG=p.l2[1]*(1-lm)+p.lava[1]*lm;
          const baseLavaB=p.l2[2]*(1-lm)+p.lava[2]*lm;
          const darkR=p.l[0]*0.65,darkG=p.l[1]*0.65,darkB=p.l[2]*0.65;
          br=darkR*(1-lavaIntensity)+baseLavaR*lavaIntensity;
          bg=darkG*(1-lavaIntensity)+baseLavaG*lavaIntensity;
          bb=darkB*(1-lavaIntensity)+baseLavaB*lavaIntensity;
          if(flowN>0.25){
            const hm=Math.min(1,(flowN-0.25)/0.18)*lavaIntensity*0.8;
            br=br*(1-hm)+p.hot[0]*hm;
            bg=bg*(1-hm)+p.hot[1]*hm;
            bb=bb*(1-hm)+p.hot[2]*hm;
          }
        }else{
          const dv=0.55+rockVar*0.25;
          br=p.l[0]*dv;bg=p.l[1]*dv;bb=p.l[2]*dv;
        }
      }else if(h<.65){
        // MID: basalt with hot fissures
        const dv=0.80+rockVar*0.25;
        br=p.l[0]*dv;bg=p.l[1]*dv;bb=p.l[2]*dv;
        if(fissureN>0.18){
          const fm=Math.pow(Math.min(1,(fissureN-0.18)/0.22),1.5)*0.75;
          br=br*(1-fm)+p.lava[0]*fm;
          bg=bg*(1-fm)+p.lava[1]*fm;
          bb=bb*(1-fm)+p.lava[2]*fm;
          if(fissureN>0.38){
            const hm=Math.min(1,(fissureN-0.38)/0.12)*0.5;
            br=br*(1-hm)+p.hot[0]*hm;
            bg=bg*(1-hm)+p.hot[1]*hm;
            bb=bb*(1-hm)+p.hot[2]*hm;
          }
        }
      }else{
        // HIGH: cooled peaks
        const tier=Math.min(1,(h-0.65)/0.35);
        const baseR=p.l2[0]*(1-tier)+(p.m?p.m[0]:140)*tier;
        const baseG=p.l2[1]*(1-tier)+(p.m?p.m[1]:55)*tier;
        const baseB=p.l2[2]*(1-tier)+(p.m?p.m[2]:15)*tier;
        const dv=0.85+rockVar*0.20;
        br=baseR*dv;bg=baseG*dv;bb=baseB*dv;
        if(fissureN>0.42){
          const fm=Math.min(1,(fissureN-0.42)/0.10)*0.5;
          br=br*(1-fm)+p.lava[0]*fm;
          bg=bg*(1-fm)+p.lava[1]*fm;
          bb=bb*(1-fm)+p.lava[2]*fm;
        }
      }

      // Active calderas (craters with lava cores)
      if(craterN>.32&&craterN<.50){
        const rim=Math.abs(craterN-0.41)/0.09;
        if(rim<0.30){
          const m=0.85;
          br=br*(1-m)+p.hot[0]*m;
          bg=bg*(1-m)+p.hot[1]*m;
          bb=bb*(1-m)+p.hot[2]*m;
        }else if(rim<0.75){
          const m=0.80;
          br=br*(1-m)+p.lava[0]*m;
          bg=bg*(1-m)+p.lava[1]*m;
          bb=bb*(1-m)+p.lava[2]*m;
        }else{
          br*=0.4;bg*=0.4;bb*=0.4;
        }
      }

      r=clamp(br);g=clamp(bg);b=clamp(bb);
    }
    else if(isDesert){
      // Desert planets have ~0% water, so `h` is uniformly high here, useless for variety.
      // Compute INDEPENDENT terrain features directly from noise.

      // Sand basins (low areas) vs highlands — large slow variation
      const elevN=fbm(n,lon*0.9+7,lat*0.9+7,3);   // -0.5..+0.5
      const elev=elevN+0.5; // 0..1, our actual altitude proxy
      // Large-scale dune fields — long parallel sand ridges
      const duneN=fbm(n,lon*1.6+5,lat*0.5+5,3);
      const dune=(duneN-0.5)*1.4;
      // Rocky highlands — darker rust patches (visible orbital feature)
      const rockN=fbm(n2,lon*1.4+11,lat*1.4+11,3);
      const rock=Math.max(0,(rockN-0.50)*2.2);
      // Canyon networks — dark fissures
      const canyonN=fbm(n,lon*2.6+19,lat*2.6+19,4);
      const canyon=Math.max(0,(canyonN-0.58)*2.6);
      // Salt flats — bright pale patches
      const saltN=fbm(n2,lon*1.6+27,lat*1.6+27,2);
      const salt=Math.max(0,(saltN-0.62)*2.0);
      // Rare oases — dark green specks
      const oasisN=fbm(n,lon*5.0+35,lat*5.0+35,2);
      const oasis=Math.max(0,(oasisN-0.78)*3.5);

      // Three-tier terrain coloring based on independent elev
      if(elev>0.65){
        // Highlands: rusty mountains (palette m) blending up to ridges
        const tier=Math.min(1,(elev-0.65)/0.35);
        const sc=mix(p.l2,p.m,tier);
        r=clamp(sc[0]*(0.85+det*0.3)-canyon*50);
        g=clamp(sc[1]*(0.75+det*0.3)-canyon*45);
        b=clamp(sc[2]*(0.7+det*0.3)-canyon*30);
      }else if(elev>0.35){
        // Mid-elevation: classic sand/dune zone (palette l + l2 mix)
        const tier=(elev-0.35)/0.30;
        const sc=mix(p.l,p.l2,tier);
        r=clamp(sc[0]*(1+dune*0.18)-rock*45-canyon*55+salt*60);
        g=clamp(sc[1]*(1+dune*0.15)-rock*55-canyon*50+salt*55);
        b=clamp(sc[2]*(1+dune*0.08)-rock*35-canyon*35+salt*50);
      }else{
        // Low basins: deeper warm sand color, more dune contrast (palette l darkened)
        const dk=0.75+elev*0.5;
        r=clamp(p.l[0]*dk*(1+dune*0.22)+salt*70-canyon*40+oasis*-30);
        g=clamp(p.l[1]*dk*(1+dune*0.18)+salt*65-canyon*30+oasis*25);
        b=clamp(p.l[2]*dk*(1+dune*0.10)+salt*55-canyon*20+oasis*-25);
      }
      // Subtle wisps of dust storms (large translucent veils)
      const dustN=fbm(n2,lon*2.0+45,lat*2.0+45,3);
      const dust=Math.max(0,(dustN-0.55)*1.4);
      r=clamp(r+dust*55);g=clamp(g+dust*42);b=clamp(b+dust*22);
    }
    else if(isForest){
      // Canopy variation — large dense forest patches vs clearings
      const canopyN=fbm(n2,lon*1.8+5,lat*1.8+5,3);
      const canopy=(canopyN-0.5)*0.6;
      // High-altitude vegetation breaks (mountain peaks)
      if(h>.7){const sc=mix(p.l2,p.s,Math.min(1,(h-.7)/.20));r=sc[0];g=sc[1];b=sc[2];}
      else if(h>.35){
        const sc=mix(p.l,p.l2,(h-.35)/.35);
        r=clamp(sc[0]*(det*.5+.7+canopy*0.3));
        g=clamp(sc[1]*(det*.5+.7+canopy*0.5));
        b=clamp(sc[2]*(det*.5+.7+canopy*0.2));
      }else{
        // Dense forest floor with brightness variation
        r=clamp(p.l[0]*(det*.5+.8+canopy*0.4));
        g=clamp(p.l[1]*(det*.5+.8+canopy*0.6));
        b=clamp(p.l[2]*(det*.5+.8+canopy*0.3));
      }
      // Cloud cover overlay — common on forest planets (high humidity)
      const cloudN=fbm(n,lon*2.4+33,lat*2.4+15,3);
      const cloud=Math.max(0,(cloudN-0.55)*1.8);
      r=clamp(r+cloud*150);g=clamp(g+cloud*155);b=clamp(b+cloud*160);
    }
    else{if(h>.75){const sc=mix(p.l2,p.s,Math.min(1,(h-.75)/.15));r=sc[0];g=sc[1];b=sc[2];}
    else if(h>.4){const sc=mix(p.l,p.l2,(h-.4)/.35);r=clamp(sc[0]*(det*.5+.5));g=clamp(sc[1]*(det*.5+.5));b=clamp(sc[2]*(det*.5+.5));}
    else{r=clamp(p.l[0]*(det*.4+.6));g=clamp(p.l[1]*(det*.4+.6));b=clamp(p.l[2]*(det*.4+.6));}}}
    if(pb>0&&planet.type!=="Volcanique"){const ic=mix([r,g,b],p.s,Math.min(pb*0.8,0.85));r=ic[0];g=ic[1];b=ic[2];}
    }
    const idx=(py*sz+px)*4;d[idx]=clamp(r);d[idx+1]=clamp(g);d[idx+2]=clamp(b);d[idx+3]=255;
  }}ctx.putImageData(img,0,0);return cv;
}
function orbitPos(p,t){
  const a=p.orbitAngle3d+t*p.orbitSpeed,lx=Math.cos(a)*p.orbitRadius3d,lz=Math.sin(a)*p.orbitRadius3d;
  const yi=lz*Math.sin(p.orbitInc),zi=lz*Math.cos(p.orbitInc);
  const x=lx*Math.cos(p.orbitAsc)-zi*Math.sin(p.orbitAsc),z=lx*Math.sin(p.orbitAsc)+zi*Math.cos(p.orbitAsc);
  return{x,y:yi,z};
}

function GalaxyMap3D({planets,playerIdx,myColonyIndices,onSelect,gSeed}){
  const mountRef=useRef(),stateRef=useRef({});
  const camDrag=useRef({on:false,x:0,y:0,theta:0.4,phi:0.8,vTheta:0,vPhi:0,dist:28,moved:false,tx:0,ty:0,tz:0,panMode:false,pMoved:false});
  useEffect(()=>{
    if(!window.THREE||!planets||!mountRef.current)return;
    const T=window.THREE,div=mountRef.current;
    if(stateRef.current.af)cancelAnimationFrame(stateRef.current.af);
    if(stateRef.current.renderer){try{stateRef.current.renderer.forceContextLoss&&stateRef.current.renderer.forceContextLoss();}catch(e){}stateRef.current.renderer.dispose();while(div.firstChild)div.removeChild(div.firstChild);}
    const W=div.clientWidth||window.innerWidth||500,H=div.clientHeight||window.innerHeight||400;
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
    renderer.setSize(W,H);renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.setClearColor(0x000005,1);div.appendChild(renderer.domElement);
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
      const miniTex=new T.CanvasTexture(genMiniTexture(p));miniTex.anisotropy=2;
      const mat=p.isWild
        ?new T.MeshPhongMaterial({map:miniTex,bumpMap:miniTex,bumpScale:.01,shininess:10,emissive:new T.Color(0.15,0.18,0.25),emissiveIntensity:0.4})
        :new T.MeshPhongMaterial({map:miniTex,bumpMap:miniTex,bumpScale:.015,shininess:p.water>20?20:5});
      const mesh=new T.Mesh(new T.SphereGeometry(size,24,24),mat);
      scene.add(mesh);
      atmosphere(T,mesh,p,i===playerIdx);
      if(i===playerIdx){
        markHome(T,mesh,size);
      }else if(myColonyIndices&&myColonyIndices.indexOf(i)>=0){
        // Cyan ring for my colonies (distinct from golden natal ring)
        const rMesh=new T.Mesh(new T.RingGeometry(size*1.7,size*2.2,32),new T.MeshBasicMaterial({color:0x66bbff,transparent:true,opacity:.75,side:T.DoubleSide}));
        rMesh.rotation.x=Math.PI/2;mesh.add(rMesh);
      }
      const lCv=document.createElement("canvas");lCv.width=256;lCv.height=56;
      const isMyCol=myColonyIndices&&myColonyIndices.indexOf(i)>=0;
      const lCtx=lCv.getContext("2d");lCtx.fillStyle=i===playerIdx?"rgba(255,215,0,.95)":isMyCol?"rgba(120,200,255,.95)":p.isWild?"rgba(220,235,255,.7)":"rgba(160,200,240,.9)";
      lCtx.font=(p.isWild&&!isMyCol?"":"bold ")+"18px monospace";lCtx.textAlign="center";lCtx.fillText(p.name,128,38);
      const lMat=new T.SpriteMaterial({map:new T.CanvasTexture(lCv),transparent:true,opacity:0,depthTest:false});
      const sprite=new T.Sprite(lMat);sprite.scale.set(1.8,.4,1);sprite.position.set(0,size+.32,0);mesh.add(sprite);
      planetMeshes.push({mesh,planet:p,size,labelMat:lMat});
    });
    stateRef.current={renderer,scene,cam,planetMeshes};
    const raycaster=new T.Raycaster();
    const oD=e=>{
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
    const onWheel=e=>{const cd=camDrag.current;cd.dist=Math.max(3,Math.min(80,cd.dist+e.deltaY*.025));};
    const onContextMenu=e=>e.preventDefault();
    renderer.domElement.addEventListener("contextmenu",onContextMenu);
    renderer.domElement.addEventListener("mousedown",oD);renderer.domElement.addEventListener("touchstart",oD,{passive:false});
    window.addEventListener("mousemove",oM);window.addEventListener("touchmove",oM,{passive:false});
    window.addEventListener("mouseup",oU);window.addEventListener("touchend",oU);
    renderer.domElement.addEventListener("wheel",onWheel,{passive:true});
    // Prevent browser zoom interfering with our pinch
    renderer.domElement.style.touchAction="none";
    const ro=new ResizeObserver(()=>{const W2=div.clientWidth||window.innerWidth,H2=div.clientHeight||window.innerHeight;renderer.setSize(W2,H2);cam.aspect=W2/H2;cam.updateProjectionMatrix();});
    ro.observe(div);
    window.addEventListener("orientationchange",()=>setTimeout(()=>{const W2=div.clientWidth,H2=div.clientHeight;if(W2&&H2){renderer.setSize(W2,H2);cam.aspect=W2/H2;cam.updateProjectionMatrix();}},150));
    let t=0,af,idleTime=0,lastInteract=Date.now();
    const cinematicRef={enabled:true};
    // Track user interaction to toggle cinematic mode
    const markInteract=()=>{lastInteract=Date.now();};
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
        const pos=orbitPos(p,t);mesh.position.set(pos.x,pos.y,pos.z);mesh.rotation.y=t*.4+p.orbitAngle3d;
        const dist=cam.position.distanceTo(mesh.position);labelMat.opacity=dist<14?Math.min(1,(14-dist)/5):0;
      });
      sky.update(cam,planetMeshes);
      const pulse=.97+Math.sin(t*1.2)*.03;sunMesh.scale.setScalar(pulse);flare.material.opacity=.92+Math.sin(t*1.5)*.06;
      renderer.render(scene,cam);
    };
    loop();stateRef.current.af=af;
    return()=>{
      cancelAnimationFrame(stateRef.current.af);ro.disconnect();
      renderer.domElement.removeEventListener("mousedown",oD);renderer.domElement.removeEventListener("touchstart",oD);
      renderer.domElement.removeEventListener("mousedown",markInteract);renderer.domElement.removeEventListener("touchstart",markInteract);renderer.domElement.removeEventListener("wheel",markInteract);
      window.removeEventListener("mousemove",oM);window.removeEventListener("touchmove",oM);
      window.removeEventListener("mouseup",oU);window.removeEventListener("touchend",oU);
      renderer.domElement.removeEventListener("wheel",onWheel);
      renderer.domElement.removeEventListener("contextmenu",onContextMenu);
      sky.dispose();
      try{renderer.forceContextLoss&&renderer.forceContextLoss();}catch(e){}
      renderer.dispose();while(div.firstChild)div.removeChild(div.firstChild);
    };
  },[planets,playerIdx,gSeed,myColonyIndices&&myColonyIndices.join(",")]);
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
function ExplorationMode({planets,playerIdx,gSeed,startIndex,onClose}){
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

  useEffect(()=>{
    if(!window.THREE||!planets||!mountRef.current)return;
    const T=window.THREE,div=mountRef.current;
    const W=div.clientWidth||window.innerWidth,H=div.clientHeight||window.innerHeight;

    // Renderer
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
    renderer.setSize(W,H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.setClearColor(0x000005,1);
    div.appendChild(renderer.domElement);

    // Scene + camera
    const scene=new T.Scene();
    const cam=new T.PerspectiveCamera(75,W/H,0.5,5000);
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
    let myPlanetPos=null;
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

      const tex=new T.CanvasTexture(genMiniTexture(p,128));tex.anisotropy=2;
      const mat=p.isWild
        ?new T.MeshPhongMaterial({map:tex,bumpMap:tex,bumpScale:.01,shininess:10,emissive:new T.Color(0.15,0.18,0.25),emissiveIntensity:0.4})
        :new T.MeshPhongMaterial({map:tex,bumpMap:tex,bumpScale:.015,shininess:p.water>20?20:5});
      const mesh=new T.Mesh(new T.SphereGeometry(size,24,24),mat);
      mesh.position.set(x,y,z);
      scene.add(mesh);

      atmosphere(T,mesh,p,i===playerIdx);
      if(i===playerIdx){
        markHome(T,mesh,size);
        myPlanetPos=new T.Vector3(x,y,z);
      }

      planetMeshes.push({mesh,planet:p,pos:new T.Vector3(x,y,z),size});
    });

    // Frame the sunlit limb of home for every orbital orientation.
    if(myPlanetPos){
      myPlanetPos=planetMeshes[startIndex].pos;
      const radial=myPlanetPos.clone().normalize();
      const up=new T.Vector3(0,1,0);
      const offset=radial.clone().cross(up).normalize()
        .addScaledVector(radial,-.38).addScaledVector(up,.34).normalize();
      cam.position.copy(myPlanetPos).addScaledVector(offset,11.7);
      const right=up.clone().cross(offset).normalize();
      cam.lookAt(myPlanetPos.clone().addScaledVector(right,Math.min(3,cam.aspect*2)));
      // Initialize yaw/pitch from camera orientation
      const dir=new T.Vector3();cam.getWorldDirection(dir);
      ctrlRef.current.yaw=Math.atan2(-dir.x,-dir.z);
      ctrlRef.current.pitch=Math.asin(dir.y);
    }else{
      cam.position.set(40,8,40);
      cam.lookAt(0,0,0);
    }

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
    af=requestAnimationFrame(animate);
    stateRef.current={renderer,scene,cam,af};

    // ── Resize handler ──
    const onResize=()=>{
      const w=div.clientWidth||window.innerWidth,h=div.clientHeight||window.innerHeight;
      renderer.setSize(w,h);
      cam.aspect=w/h;cam.updateProjectionMatrix();
    };
    window.addEventListener("resize",onResize);

    // ── Cleanup ──
    return()=>{
      cancelAnimationFrame(af);
      window.removeEventListener("resize",onResize);
      sky.dispose();
      try{renderer.forceContextLoss&&renderer.forceContextLoss();}catch(e){}
      renderer.dispose();
      while(div.firstChild)div.removeChild(div.firstChild);
    };
  },[planets,playerIdx,gSeed,startIndex]);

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
const buttonStyle={border:'1px solid #6797ac77',borderRadius:12,padding:'10px 12px',background:'#061020ed',color:'#d2edff',font:'13px system-ui',cursor:'pointer'};
export default function App(){
  const [flight,setFlight]=useState(null);
  const [selection,select]=useState(0);
  const [error,setError]=useState(false);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
    if(!gl){setError(true);return;}
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    setReady(true);
  },[]);
  const props={planets,gSeed,playerIdx:0};
  return <main style={{position:'fixed',inset:0,background:'#040818',color:'#e4f6ff',font:'14px system-ui',touchAction:'none'}}>
    {!ready?<div style={{padding:32}}>{error?'La 3D nécessite WebGL. Essaie dans Safari ou Chrome avec l’accélération graphique activée.':'Chargement de la galaxie…'}</div>:
    flight!==null?<ExplorationMode {...props} startIndex={flight} onClose={()=>setFlight(null)}/>:
    <>
      <GalaxyMap3D {...props} onSelect={select}/>
      <div style={{position:'absolute',top:'5%',left:'5%',pointerEvents:'none',textShadow:'0 2px 6px black'}}>
        <strong style={{letterSpacing:5}}>GALAXIA</strong>
        <div style={{marginTop:6}}>{planets[selection].name} · {selection===0?'Planète natale':planets[selection].type}</div>
      </div>
      <nav style={{position:'absolute',bottom:'max(58px,9%)',width:'100%',display:'flex',justifyContent:'center',gap:6,flexWrap:'wrap',pointerEvents:'none'}}>
        {[[0,'Maison'],[rare[0],'Zone boréale'],[selection,'Explorer ici']].map(([i,title])=>
          <button key={title} style={{...buttonStyle,pointerEvents:'auto',color:i===rare[0]?'#e4b7ff':'#d2edff'}} onClick={()=>setFlight(i)}>{title}</button>)}
      </nav>
    </>}
  </main>;
}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t));
const clamp=(v,mn=0,mx=255)=>Math.max(mn,Math.min(mx,v));
function getPlanetPalette(planet){
  const v=planet.colorVar,t=planet.type;
  if(t==="Tellurique"){const i=Math.floor(v*4)%4;const os=[[12,55,155],[15,80,120],[20,60,130],[8,45,100]];const ls=[[50,95,40],[80,100,30],[60,80,50],[40,90,60]];const l2s=[[90,135,55],[120,130,40],[80,120,70],[100,110,50]];return{o:os[i],l:ls[i],l2:l2s[i],m:[130+Math.round(v*30),110+Math.round(v*20),75],s:[230,238,245],beach:[210,190,140]};}
  if(t==="Gazeuse"){const vs=[{b1:[198,132,48],b2:[232,182,92],b3:[158,92,28],st:[255,238,195]},{b1:[200,175,130],b2:[225,210,165],b3:[170,140,90],st:[255,248,220]},{b1:[70,120,200],b2:[100,160,240],b3:[40,80,160],st:[180,220,255]},{b1:[180,80,120],b2:[220,130,170],b3:[140,50,80],st:[255,200,220]},{b1:[160,60,40],b2:[210,100,70],b3:[120,40,20],st:[255,180,150]}];return vs[Math.floor(v*5)%5];}
  if(t==="Glaciale")return{o:[25,75,135],l:[140,170,195],l2:[200,220,235],m:[228,240,250],s:[250,252,255],beach:[175,195,210]};
  if(t==="Désertique"){const i=Math.floor(v*3)%3;const os=[[185,148,52],[160,80,40],[200,120,30]];const ls=[[208,165,70],[190,110,60],[225,150,50]];const l2s=[[245,210,135],[230,160,90],[250,195,100]];const ms=[[120,70,30],[110,55,35],[140,80,25]];const beaches=[[175,140,85],[165,95,60],[195,130,70]];return{o:os[i],l:ls[i],l2:l2s[i],m:ms[i],s:[245,225,170],beach:beaches[i]};}
  if(t==="Océanique"){const i=Math.floor(v*3)%3;const os=[[5,38,162],[0,60,130],[20,30,160]];const ls=[[45,115,55],[80,130,70],[35,95,45]];const l2s=[[95,155,75],[135,170,100],[80,145,70]];return{o:os[i],l:ls[i],l2:l2s[i],m:[150,140,90],s:[245,235,200],beach:[225,205,150]};}
  if(t==="Volcanique"){
    // Weighted variants: 80% classic feu/lave, 20% exotic
    // v ranges 0..1 — first 0.27 = inferno, 0.27..0.54 = magma, 0.54..0.81 = hellworld,
    // 0.81..0.91 = sulfur (10%), 0.91..1.0 = obsidian (9%)
    let i;
    if(v<0.27)i=0;       // inferno (classic black + orange)
    else if(v<0.54)i=2;  // magma (deep red)
    else if(v<0.81)i=4;  // hellworld (red brick)
    else if(v<0.91)i=1;  // sulfur (rare exotic)
    else i=3;            // obsidian (rarest exotic)
    const variants=[
      {l:[28,18,12],l2:[88,42,22],lava:[255,90,15],hot:[255,200,100],name:"inferno"},
      {l:[40,32,20],l2:[110,90,40],lava:[255,200,30],hot:[255,240,150],name:"sulfur"},
      {l:[18,12,12],l2:[70,30,28],lava:[200,40,20],hot:[255,150,80],name:"magma"},
      {l:[8,10,6],l2:[28,40,12],lava:[120,220,50],hot:[200,255,140],name:"obsidian"},
      {l:[35,15,8],l2:[180,80,30],lava:[255,120,30],hot:[255,220,140],name:"hellworld"}
    ];
    const v0=variants[i];
    return{o:[20,10,8],l:v0.l,l2:v0.l2,lava:v0.lava,hot:v0.hot,m:[140,55,15],s:[220,170,110],beach:[80,40,25],volcVariant:i};
  }
  if(t==="Forestière"){const i=Math.floor(v*3)%3;const ls=[[15,55,18],[12,70,25],[40,55,12]];const l2s=[[65,140,50],[55,165,70],[130,150,40]];return{o:[15,62,128],l:ls[i],l2:l2s[i],m:[105,125,70],s:[215,230,200],si:[82,138,50],beach:[195,175,125]};}
  return{o:[40,80,120],l:[80,80,80],l2:[120,120,120],m:[160,160,160],s:[220,220,220]};
}
