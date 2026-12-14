import {useEffect,useRef,useId} from 'react';
import './menus.css';

const glyphs={
 back:"M20 12H4m7-7-7 7 7 7",
 calendar:"M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
 lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
 galaxy:"M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0 M3 15C0 5 18 2 17 11c0 5-9 7-10 2C5 5 21 3 21 11c2 9-14 13-16 5 M6 4h.1 M19 20h.1",
 planet:"M4.6 13a7.5 7.5 0 1 1 3.2 5.2 M5 11C-6 21 9 18 17 13S23 5 18 7",
 players:"M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20c0-8 15-8 15 0M17 5a3.4 3.4 0 0 1 0 7m1 3q4 1 4 5",
 missions:"M6 5H4v16h16V5h-2M9 3h6v4H9zM8 14l3 3 5-6",
 empire:"M3 9 12 3l9 6H3ZM6 12v6m6-6v6m6-6v6M3 21h18",
 search:"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
 info:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.4",
 actions:"M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4v4m6 2v4m-5 2v4",
 wilds:"M4 20 16 8m-9 9C-2 3 14 6 21 3c-1 13-4 18-14 14",
 ranking:"M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-5 1h10",
 power:"M14 2 4 14h7l-1 8 10-13h-7Z",
 distance:"M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
 sort:"M4 6h16M4 12h11M4 18h6",next:"m9 6 6 6-6 6",close:"M6 6l12 12M6 18 18 6",
 expand:"M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
 settings:"M12 2 15 4l4 .3.7 4L22 12l-2.3 3.7-.7 4-4 .3-3 2-3-2-4-.3-.7-4L2 12l2.3-3.7.7-4L9 4ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
 muted:"M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6",
 metal:"M2 16 7 7h12l3 9-3 2H5ZM7 7l4 9h11m-11 0-3 2",
 crystal:"M2 9l5-5h10l5 5-10 12ZM2 9h20M12 21 8 9l4-5 4 5-4 12",
 deut:"M12 2S4.5 11 4.5 15a7.5 7.5 0 0 0 15 0C19.5 11 12 2 12 2ZM8 15q0 3 3 3",
 locate:"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v5m0 10v5M2 12h5m10 0h5",
 fly:"M3 19 12 3l9 16-9-4ZM12 15v6"
};
export function Icon({name,size=18}){
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name==="empires"?"players":name]}/></svg>;
}

export function Dock({tab,select,open,colonies,ready}){
 const items=[['galaxy','Galaxie'],['planet','Planète'],['players','Empires'],...(colonies?[['empire','Colonies',colonies+1]]:[]),['missions','Missions',ready]];
 return <nav className="gx-dock" aria-label="Navigation principale" style={{'--count':items.length,'--index':items.findIndex(i=>i[0]===tab)}}>
  <span aria-hidden="true"/>
  {items.map(([id,label,badge])=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>id==='planet'?open():select(id)}>
   <Icon name={id} size={20}/>{label}{badge>0&&<b>{badge}</b>}
  </button>)}
 </nav>;
}

export function Tabs({items,active,onChange}){
 return <div className="gx-tabs">{items.map(([id,label])=><button key={id} aria-pressed={id===active} onClick={()=>onChange(id)}>
  <Icon name={id} size={15}/>{label}
 </button>)}</div>;
}

const art={
 continents:<><circle cx="55" cy="17" r="9" fill="#cffcff"/><path d="M0 39 15 20 22 26 36 9 69 44H0Z" fill="#487198"/><path d="m22 26 14-17 13 14-12-7-2 6-3-3Z" fill="#d2f7ff"/><path d="M0 28 20 39 31 35 44 38 68 23V52H0Z" fill="#122d46"/><path d="M12 52 41 39 24 37 52 35 35 37 49 40 30 52Z" fill="#61d6f1"/></>,
 buildings:<>{[11,20,29,39,48,57].map((x,i)=><g key={x} transform={'translate('+x+' '+[28,17,25,9,20,30][i]+')'}><path d="M-5 36V0L0-3 5 0V36" fill="#293448"/><path d="M-5 36V0L0-3V36" fill="#895d40"/><path d="M0-3V-8m-3 12v7m5-9v3m0 2v1m0 3v6" stroke="#ffe0a2" strokeWidth="1.3"/></g>)}<path d="M0 38 32 47 68 32V52H0" fill="#101825"/></>,
 orbital:<><circle cx="40" cy="93" r="57" fill="#263454" stroke="#a8ddff" strokeWidth="2"/><g transform="translate(34 23) rotate(-26)" stroke="#d4e4ff"><path d="M-28 0H28M0-7V-14"/><path d="M-27-6h17V6h-17ZM10-6h17V6H10Z" fill="#3c62ba"/><path d="M-21-6V6m6-12V6m30-12V6m6-12V6M-27 0h17m20 0h17" opacity=".6"/><path d="M-5-6h10V7h-10ZM-6-12Q0 0 6-12Z" fill="#eabf85"/></g></>,
 ships:<>{[[0,0,1],[23,21,.58],[-2,3,.54]].map(([x,y,s])=><g key={x} transform={'translate('+x+' '+y+') scale('+s+')'}><path d="M1 43 23 25 27 31Z" fill="#8ecaff"/><path d="m9 26 48-17-26 31-2-11Z" fill="#eadeff"/><path d="m19 29 38-20-32 25Z" fill="#55588f"/><path d="m35 22 13-8-10 10Z" fill="#86faff"/></g>)}</>,
 research:<g transform="translate(34 26)" stroke="#baf5ff" fill="none">{[0,60,120].map(r=><ellipse key={r} rx="24" ry="8" transform={'rotate('+r+')'}/>)}<circle r="5" fill="#93fbec"/><circle cx="20" cy="4" r="2" fill="white"/></g>
};
export function Artwork({id}){
 const key=useId().replace(/:/g,'');
 return <svg viewBox="0 0 68 52" aria-hidden="true" className="gx-art" preserveAspectRatio="xMidYMid slice">
  <defs><radialGradient id={key} cy="65%" r="80%"><stop stopColor="currentColor" stopOpacity=".84"/><stop offset="1" stopColor="#071323"/></radialGradient></defs>
  <rect width="68" height="52" fill={'url(#'+key+')'}/>
  {Array.from({length:26},(_,i)=><circle key={i} cx={(i*31)%68} cy={(i*i*3)%49} r={i%4?.4:.9} fill="white" opacity=".75"/>)}
  {art[id]}
 </svg>;
}
export function progress(job,now){
 if(!job||!(job.finishAt>job.startAt))return null;
 return Math.min(100,Math.max(0,100*(now-job.startAt)/(job.finishAt-job.startAt)));
}
export function Command({card,job,now,onClick}){
 const pct=progress(job,now);
 return <button className={'gx-command '+card.id} onClick={onClick}>
  <Artwork id={card.id}/><span><strong>{card.title}</strong><small>{card.sub}</small>
  {pct!==null&&<progress aria-label={card.title} max="100" value={pct}/>}</span><Icon name="next" size={16}/>
 </button>;
}

// Render only visible worlds. Reuse the same small texture after sorting or switching tabs.
const textures=new WeakMap();
export function MiniWorld({planet,generate}){
 const ref=useRef(null);
 useEffect(()=>{
  const el=ref.current;
  function paint(){
   if(!textures.has(planet))textures.set(planet,generate(planet,40).toDataURL());
   el.style.backgroundImage='url('+textures.get(planet)+')';
  }
  if(!window.IntersectionObserver){paint();return;}
  const io=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){paint();io.disconnect();}});
  io.observe(el);
  return ()=>io.disconnect();
 },[planet,generate]);
 return <i aria-hidden="true" className="gx-mini" ref={ref}/>;
}
