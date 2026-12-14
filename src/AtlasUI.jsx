import {Icon,Artwork} from './Menus';
import {HomeWorld} from './Profile';
import './atlas.css';

const welcome={type:'Océanique',seed:602,tilt:18,water:76,clouds:.32,orbitAngle3d:2};
export function Horizon({planet=welcome,children}){
  return <aside className="ui-horizon">
    <div className="ui-stars"/>
    <HomeWorld planet={planet} resolution={320}/>
    <div className="ui-caption">{children}</div>
  </aside>;
}

const paths={
  coast:'M2 12q3-3 5 0t5 0t5 0t5 0M2 17q3-3 5 0t5 0t5 0t5 0M7 7a5 5 0 0 1 10 0',
  forest:'M12 2 5 11h3l-5 7h18l-5-7h3zM12 18v4',
  mountain:'M2 19 11 4l9 15zM7 11l4 2 4-2m0 0 2-3 6 11h-3',
  volcano:'M2 20 9 9h6l7 11zM8 11l3 3 2-2 4 2M9 5 7 3m5 2V1m3 4 2-2',
  tundra:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
  plain:'M2 15q8-7 20 0M2 20l8-8m3 8 2-7M9 8a4 4 0 0 1 8 0',
  desert:'M2 18q5-10 14 1M9 14q8-6 13 3M5 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  lab:'M9 3h6m-5 0v7L4 20h16l-6-10V3M8 14h8',
  sound:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
  exit:'M10 4H4v16h6M9 12h12l-4-4m4 4-4 4'
};
const tones={coast:'#68dafa',forest:'#72e2b2',mountain:'#c0b9ff',volcano:'#ff996c',desert:'#ffcb72',plain:'#b6e698',swamp:'#71e2c8',empire:'#ffda96',lab:'#d2acff',crystal:'#ad93ff',power:'#ffe197',ranking:'#ffcf81'};
export function Emblem({name}){
  return <span aria-hidden="true" className="ui-emblem" style={{'--tone':tones[name]||'#90deff'}}>
    {paths[name]?<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>:<Icon name={name==='swamp'?'wilds':name} size={21}/>}
  </span>;
}
export function MissionMark({mission}){
  const id=mission.id;
  const name=/fleet|ship|mil/.test(id)?'ships':/tech|lab/.test(id)?'research':/visit|welcome|exp/.test(id)?'continents':/col|orbit/.test(id)?'orbital':'buildings';
  return <span className={'ui-mark '+name}><Artwork id={name}/></span>;
}

export function SoundPanel({started,muted,close,music,sfx,onMusic,onSfx,toggle,logout}){
  return <section className="ui-sound" role="dialog" aria-label="Réglages audio">
    <header><Emblem name="sound"/><strong>Ambiance sonore</strong>
      <button aria-label="Fermer les réglages" onClick={close}><Icon name="close"/></button>
    </header>
    {!started&&<small>Déplace un curseur pour activer le son.</small>}
    {[['Musique',music,onMusic],['Effets',sfx,onSfx]].map(([label,v,fn])=>
      <label key={label}>{label}<b>{Math.round(v*100)} %</b>
        <input aria-label={label} type="range" min="0" max="1" step="0.05" value={v} onChange={e=>fn(Number(e.target.value))}/>
      </label>)}
    <footer><button onClick={toggle}><Icon name={muted?'power':'muted'}/>{muted?'Réactiver le son':'Couper le son'}</button>
      {logout&&<button onClick={()=>{close();logout();}}>Déconnexion</button>}</footer>
  </section>;
}
