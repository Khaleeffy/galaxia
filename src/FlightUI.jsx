import {useEffect,useRef,useState} from 'react';
import {stop,steer,drive,boost,navigate,manual} from './pilot';
import './flight.css';

const paths={
  exit:'M10 5 3 12l7 7M3 12h18',
  up:'M4 16 12 6l8 10-8-4Z',down:'M4 8l8 10 8-10-8 4Z',
  stop:'M5 5h14v14H5Z',boost:'M3 14l9-10 9 10M5 20l7-7 7 7',
  camera:'M3 7h12v11H3zM15 11l6-4v11l-6-4',
  film:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
  compass:'M19 4 14 14 4 20l6-11zM10 9l4 5',
  close:'M6 6l12 12M18 6 6 18'
};
function Glyph({name}){
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

function Pad({c}){
  const thumb=useRef(),stick=useRef(),held=useRef();
  const release=e=>{
    if(held.current!==e.pointerId)return;
    held.current=null;c.drive=0;
  };
  const push=value=>({
    onPointerDown:e=>{
      if(held.current!=null)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      held.current=e.pointerId;
      drive(c,value);
    },onPointerUp:release,onPointerCancel:release,onLostPointerCapture:release
  });
  const move=e=>{
    const s=stick.current;
    if(s?.id!==e.pointerId)return;
    const dx=e.clientX-s.x,dy=e.clientY-s.y,r=Math.max(s.radius,Math.hypot(dx,dy));
    steer(c,dx/r,dy/r);
    thumb.current.style.transform='translate('+dx*s.radius/r+'px,'+dy*s.radius/r+'px)';
  };
  const center=e=>{
    if(e&&stick.current?.id!==e.pointerId)return;
    stick.current=null;
    steer(c,0,0);
    if(thumb.current)thumb.current.style.transform='';
  };
  useEffect(()=>{
    function reset(){held.current=null;center();stop(c);}
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      window.removeEventListener('blur',reset);
      document.removeEventListener('visibilitychange',reset);
      c.drive=0;steer(c,0,0);
    };
  },[c]);
  return <>
    <div className="gx-thrust">
      <button {...push(1)} aria-label="Accélérer"><Glyph name="up"/>Avant</button>
      <button onClick={()=>boost(c)} disabled={c.cooldown>0}><Glyph name="boost"/>{c.boost?'Boost':c.cooldown?Math.ceil(c.cooldown)+' s':'Boost'}</button>
      <button {...push(-1)} aria-label="Reculer"><Glyph name="down"/>Recul</button>
      <button onPointerDown={()=>stop(c)} onClick={e=>{if(!e.detail)stop(c);}}><Glyph name="stop"/>Frein</button>
    </div>
    <div className="gx-stick" aria-label="Direction"
      onPointerDown={e=>{
        if(stick.current)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const box=e.currentTarget.getBoundingClientRect();
        stick.current={id:e.pointerId,x:e.clientX,y:e.clientY,radius:box.width*.34};
      }}
      onPointerMove={move} onPointerUp={center} onPointerCancel={center} onLostPointerCapture={center}>
      <i ref={thumb}/>
    </div>
  </>;
}

export default function FlightUI({c,api,hud,planets,owner,inspect,exit,scan,places}){
  const [menu,toggle]=useState(false);
  const [camera,change]=useState(c.camera);
  const drag=useRef();
  function switchTo(value){
    c.camera=value;c.elevation=c.azimuth=0;
    change(value);toggle(false);
  }
  if(camera===2)return <div className="gx-flight">
    <div className="gx-pan" onPointerDown={e=>{
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,a:c.azimuth,b:c.elevation};
    }} onPointerMove={e=>{
      const d=drag.current;
      if(d?.id!==e.pointerId)return;
      c.azimuth=d.a-(e.clientX-d.x)*.009;
      c.elevation=Math.max(-1.45,Math.min(1.45,d.b-(e.clientY-d.y)*.009));
    }} onLostPointerCapture={()=>drag.current=null}/>
    <button className="gx-return" aria-label="Reprendre le pilotage" onClick={()=>switchTo(0)}><Glyph name="film"/></button>
  </div>;
  const i=hud.target,world=planets[i];
  const status={approach:'Approche',orbit:'Orbite',hold:'En position'}[hud.mode];
  return <div className="gx-flight" onContextMenu={e=>e.preventDefault()}>
    <header>
      <button onClick={exit}><Glyph name="exit"/>Sortir</button>
      <button aria-label="Changer de caméra" onClick={()=>switchTo(camera?0:1)}><Glyph name="camera"/>{camera?'Cockpit':'Suivi'}</button>
      <button aria-label="Vue cinématique" onClick={()=>switchTo(2)}><Glyph name="film"/></button>
    </header>
    <aside>
      <b>{hud.speed.toFixed(1)} <small>U/S</small></b>
      <div><i style={{transform:'scaleX('+Math.min(1,Math.abs(hud.speed)/42)+')'}}/></div>
      {hud.nearest} · {hud.dist} u
      {hud.anomNear&&<button disabled={hud.anomDist>8} onClick={()=>{stop(c);scan();}}>{hud.anomDist>8?'Anomalie · '+hud.anomDist+' u':'Analyser'}</button>}
    </aside>
    <div className="gx-aim"/>
    {world&&<section>
      <button aria-label="Désélectionner" onClick={()=>{manual(c);c.target=null;}}><Glyph name="close"/></button>
      <strong>{world.name}</strong> · {hud.range} u
      <div>{world.type} · {owner(i)||'Inhabitée'}</div>
      <nav>
        <button aria-pressed={hud.mode==='approach'||hud.mode==='hold'} onClick={()=>navigate(c,'approach')}>{hud.mode==='hold'?status:'Approcher'}</button>
        <button aria-pressed={hud.mode==='orbit'} onClick={()=>navigate(c,'orbit')}>Orbite</button>
        <button onClick={()=>inspect(i)}>Inspecter</button>
      </nav>
    </section>}
    <Pad c={c}/>
    <footer>
      {menu&&<nav>{places.map(([label,index,mode])=><button key={mode} onClick={()=>{
        switchTo(mode==='eclipse'?1:0);api.current.visit(index,mode);
      }}>{label}</button>)}</nav>}
      <button aria-expanded={menu} onClick={()=>toggle(!menu)}><Glyph name={menu?'close':'compass'}/>Destinations</button>
    </footer>
  </div>;
}
