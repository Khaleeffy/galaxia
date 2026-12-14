import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {planetMesh,updateDetail} from './planetSurface';
import {noiseMap} from './galaxySky';
import {Icon} from './Menus';
import './profile.css';

export function HomeWorld({planet,resolution=512}){
  const mount=useRef();
  useEffect(()=>{
    const host=mount.current;
    if(!window.WebGLRenderingContext&&!window.WebGL2RenderingContext)return;
    let renderer;
    try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});}catch{return;}
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.04,1.04,1.04,-1.04,.1,10);
    const atlas=noiseMap(T),mesh=planetMesh(planet,1,atlas);
    mesh.position.set(-6,-9,-3);
    camera.position.copy(mesh.position);camera.position.z+=4;
    mesh.rotation.z=-planet.tilt*Math.PI/180;
    scene.add(mesh);
    const worlds=[{mesh,size:1}];
    renderer.setSize(resolution,resolution,false);
    host.appendChild(renderer.domElement);
    const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id,last=-100;
    function frame(t){
      if(!still)id=requestAnimationFrame(frame);
      if(t-last<55)return;
      last=t;
      mesh.rotation.y=planet.orbitAngle3d+t*.000055;
      updateDetail(worlds,camera,t);
      renderer.render(scene,camera);
    }
    frame(performance.now());
    return ()=>{
      cancelAnimationFrame(id);
      host.removeChild(renderer.domElement);
      mesh.traverse(obj=>{
        if(obj!==mesh)obj.geometry?.dispose();
        obj.material?.dispose();
      });
      atlas.dispose();renderer.dispose();renderer.forceContextLoss();
    };
  },[planet,resolution]);
  return <div className="pf-globe" ref={mount} aria-hidden="true"/>;
}

const tabs=['Empire','Distinctions','Personnaliser'];
const format=n=>n.toLocaleString('fr-FR');
function Metric({icon,label,value}){
  return <div><Icon name={icon} size={19}/><span>{label}</span><b>{value}</b></div>;
}
function Progress({label,current,total}){
  return <div className="pf-progress"><span>{label}</span><b>{current} <small>/ {total}</small></b>
    <progress aria-label={label} value={current} max={total}/></div>;
}
export function togglePin(list,title){
  return list.includes(title)?list.filter(t=>t!==title):list.length<3?[...list,title]:list;
}
export default function Profile({user,state,planet,profile,save,close,stats,catalog,avatar,paint,locked,unlockInfo,awards}){
  const [tab,go]=useState(0),[category,choose]=useState(0),[draft,set]=useState({}),[lock,explain]=useState(null);
  const [confirm,ask]=useState(false);
  const current={...profile,...draft};
  const titles=Array.from(new Set(state.titles||[]));
  const pins=(current.pins||[]).filter(t=>titles.includes(t)).slice(0,3);
  const dirty=Object.keys(draft).some(k=>JSON.stringify(draft[k])!==JSON.stringify(profile[k]));
  const edit=(key,value)=>set(prev=>({...prev,[key]:value}));
  const [group,key,label,items]=catalog[category];
  const {color,banner}=paint(current);
  const commit=()=>{save(current);set({});ask(false);};
  const leave=()=>dirty?ask(true):close();
  const shown=Array.from(new Set(['Commandant',...titles,...awards.map(a=>a.reward.title)]));
  return <div className="pf-overlay" onClick={e=>{if(e.target===e.currentTarget)leave();}}>
    <div className="pf" role="dialog" aria-modal="true" aria-label="Profil du commandant" style={{'--signature':color}}>
      <section className="pf-id" style={{backgroundImage:banner}}>
        <div className="pf-space"/><HomeWorld planet={planet}/>
        <div className="pf-fade"/>
        <div className="pf-home"><Icon name="planet" size={17}/>{state.planetName||planet.name}</div>
        <div className="pf-person">
          <div className="pf-face">{avatar(current,68)}</div>
          <h1>{user.name}</h1>
          <div className="pf-title">{current.activeTitle}</div>
          {current.quote&&<blockquote>« {current.quote} »</blockquote>}
          {!!pins.length&&<div className="pf-pins">{pins.map(t=><button key={t} onClick={()=>go(1)}><Icon name="ranking" size={13}/>{t}</button>)}</div>}
        </div>
      </section>
      <section className="pf-panel">
        <nav>{tabs.map((name,i)=><button key={name} onClick={()=>go(i)} aria-pressed={tab===i}>{name}</button>)}
          <button aria-label="Fermer le profil" onClick={leave}><Icon name="close"/></button></nav>
        <div className="pf-scroll" key={tab}>
          {tab===0&&<>
            <div className="pf-power">
              <div><span>Puissance impériale</span><strong>{format(stats.power)}</strong></div>
              <div><span>Classement</span><strong>#{stats.rank} <small>/ {stats.players}</small></strong></div>
            </div>
            <div className="pf-grid">
              <Metric icon="planet" label="Colonies" value={state.empire?.length||0}/>
              <Metric icon="fly" label="Vaisseaux" value={format(stats.ships)}/>
              <Metric icon="empire" label="Bâtiments · niveaux" value={format(stats.buildings)}/>
              <Metric icon="ranking" label="Titres obtenus" value={titles.length}/>
            </div>
            <Progress label="Planètes visitées" current={stats.visited} total={stats.worlds}/>
            <Progress label="Missions accomplies" current={stats.done} total={stats.missions}/>
            <div className="pf-branch">Spécialisation <b>{stats.branch||'À choisir'}</b></div>
          </>}
          {tab===1&&<>
            <h2>Vitrine · {pins.length} / 3</h2>
            <p>Choisis ton titre et épingle jusqu’à trois distinctions sur ton profil.</p>
            {shown.map(t=>{
              const available=t==='Commandant'||titles.includes(t);
              const award=awards.find(a=>a.reward.title===t);
              const pinned=pins.includes(t);
              return <div className="pf-award" key={t}>
                <button disabled={!available} aria-pressed={current.activeTitle===t} onClick={()=>edit('activeTitle',t)}>
                  <Icon name={available?'ranking':'lock'}/><span>{t}<small>{!available?'Mission · '+award.title:current.activeTitle===t?'Titre actif':'Utiliser ce titre'}</small></span>
                </button>
                {titles.includes(t)&&<button disabled={!pinned&&pins.length>=3} aria-pressed={pinned} onClick={()=>edit('pins',togglePin(pins,t))}>{pinned?'Retirer':'Épingler'}</button>}
              </div>;
            })}
          </>}
          {tab===2&&<>
            <label className="pf-select">Personnaliser
              <select value={category} onChange={e=>choose(Number(e.target.value))}>
                {catalog.map(([,field,name],i)=><option key={field} value={i}>{name}</option>)}
              </select>
            </label>
            {key==='quote'?<label className="pf-quote">Devise · {current.quote.length} / 80
              <textarea rows={3} maxLength={80} placeholder="Ta devise galactique…" value={current.quote} onChange={e=>edit(key,e.target.value)}/>
            </label>:<div className="pf-options" aria-label={label}>{items.map(o=>{
              const blocked=locked(group,o.id);
              return <button key={o.id} aria-pressed={current[key]===o.id}
                onClick={()=>blocked?explain({category:group,itemId:o.id}):edit(key,o.id)}>
                {o.c?<i style={{background:o.c}}/>:o.g?<i style={{background:o.g,width:'85%'}}/>:avatar({...current,[key]:o.id},32)}
                {o.name}{blocked&&<Icon name="lock" size={14}/>}
              </button>;
            })}</div>}
          </>}
        </div>
        {dirty&&<footer><button onClick={()=>set({})}>Annuler</button><button onClick={commit}>Enregistrer</button></footer>}
      </section>
      {confirm&&<div className="pf-confirm"><div><h2>Enregistrer les modifications ?</h2>
        <button onClick={()=>ask(false)}>Continuer à modifier</button>
        <button onClick={close}>Abandonner</button>
        <button onClick={()=>{commit();close();}}>Enregistrer</button></div></div>}
    </div>
    {lock&&unlockInfo(lock,()=>explain(null))}
  </div>;
}
