import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import * as T from 'three';
import {noiseMap} from './galaxySky';
import {planetMesh,updateDetail} from './planetSurface';
import {Icon} from './Menus';
import {PLANET_PASSIVE_BONUS,adjustedBonus,resources,multipliers,percent} from './bonuses';
import './bonuses.css';

const styles={
  Tellurique:['#96e9bd','Des gisements variés pour une production équilibrée.',45],
  Gazeuse:['#ffce99','Une atmosphère dense, riche en énergie.',0],
  Glaciale:['#b8e4ff','De vastes réserves de deutérium sous la glace.',32],
  Désertique:['#ffcb71','Un ensoleillement intense alimente les centrales.',8],
  Océanique:['#61d7ff','Des océans profonds et riches en deutérium.',87],
  Volcanique:['#ff947b','Un sous-sol volcanique chargé en minerais.',4],
  Forestière:['#80e5a9','Une biosphère dense en cristaux organiques.',34]
};
const types=Object.keys(PLANET_PASSIVE_BONUS);
const levels=Object.keys(multipliers);
const factor=level=>'×'+String(multipliers[level]).replace('.',',');
const keysOf=bonus=>Object.keys(resources).filter(k=>bonus[k]!=null);

// Reuse one context. Capture each thumbnail once, animate only the featured world.
function useAtlas(worlds,selected,texture){
  const host=useRef(),thumbs=useRef({}),show=useRef();
  useEffect(()=>{
    const el=host.current;
    let renderer;
    try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});}catch{
      for(const type of types){
        const src='url('+texture(worlds[type],96).toDataURL()+')';
        thumbs.current[type].style.backgroundImage=src;
      }
      show.current=type=>{el.style.backgroundImage=thumbs.current[type].style.backgroundImage;};
      show.current(selected.current);
      return;
    }
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.04,1.04,1.04,-1.04,.1,10);
    const atlas=noiseMap(T),models={};
    const canvas=renderer.domElement;
    camera.position.set(-7,-6,-2);
    for(const type of types){
      const world=worlds[type],mesh=planetMesh({...world,hasRings:false},1,atlas);
      mesh.position.set(-7,-6,-6);
      mesh.rotation.z=-world.tilt*Math.PI/180;
      mesh.rotation.y=world.orbitAngle3d;
      models[type]=mesh;
      scene.add(mesh);
      renderer.setSize(112,112,false);
      updateDetail([{mesh,size:1}],camera,0);
      renderer.render(scene,camera);
      thumbs.current[type].getContext('2d').drawImage(canvas,0,0);
      scene.remove(mesh);
    }
    renderer.setSize(400,400,false);
    el.appendChild(canvas);
    let id,last=-100,active;
    const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw=t=>{
      if(t-last<60)return;
      last=t;
      active.rotation.y=worlds[selected.current].orbitAngle3d+t*.000065;
      updateDetail([{mesh:active,size:1}],camera,t);
      renderer.render(scene,camera);
    };
    show.current=type=>{
      if(active)scene.remove(active);
      active=models[type];scene.add(active);
      last=-100;draw(performance.now());
    };
    show.current(selected.current);
    const frame=t=>{draw(t);id=requestAnimationFrame(frame);};
    if(!still)id=requestAnimationFrame(frame);
    return ()=>{
      show.current=null;cancelAnimationFrame(id);el.removeChild(canvas);
      Object.values(models).forEach(m=>m.material.dispose());
      atlas.dispose();renderer.dispose();renderer.forceContextLoss();
    };
  },[worlds,selected,texture]);
  return {host,thumbs,show};
}

export default function PlanetBonusesModal({planet,name,planets,level,texture,onClose}){
  const [type,choose]=useState(planet.type);
  const [climate,setClimate]=useState(level);
  const original=type===planet.type&&level===climate;
  const selected=useRef(type);
  const worlds=useMemo(()=>Object.fromEntries(types.map((t,i)=>[t,t===planet.type?planet:
    planets?.find(p=>p.type===t)||{...planet,type:t,water:styles[t][2],seed:413+i*182,clouds:.25}
  ])),[planet,planets]);
  const {host,thumbs,show}=useAtlas(worlds,selected,texture);
  const dialog=useRef();
  useLayoutEffect(()=>{
    selected.current=type;
    show.current?.(type);
  },[type,show]);
  useEffect(()=>{
    const previous=document.activeElement;
    const node=dialog.current;
    node.showModal();
    return ()=>{node.close();previous?.focus?.({preventScroll:true});};
  },[]);
  const base=PLANET_PASSIVE_BONUS[type];
  const key=keysOf(base)[0];
  const total=percent(adjustedBonus(type,climate)[key]);
  const caption=type==='Tellurique'?'par ressource':resources[key];
  return <dialog ref={dialog} className="ba" aria-label="Bonus planétaires" onCancel={onClose}>
    <div className="ba-body">
      <header>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="#ffdb92" aria-hidden="true"><path d="M11 1Q12 11 22 12Q12 13 11 23Q10 13 0 12Q10 11 11 1M20 0Q20 4 24 4Q20 4 20 8Q20 4 16 4Q20 4 20 0"/></svg>
        <h2>Bonus planétaires</h2>
        <button className="ba-reset" onClick={()=>{choose(planet.type);setClimate(level);}} aria-label={'Revenir à '+name}>
          <Icon name="locate" size={16}/><span>{name}</span>{!original&&<b>Rétablir</b>}
        </button>
        <button className="ba-close" onClick={onClose} aria-label="Fermer les bonus"><Icon name="close" size={21}/></button>
      </header>
      <section className="ba-feature" style={{'--tone':styles[type][0]}}>
        <div className="ba-sky">
          <div className="ba-path"/><div className="ba-globe" ref={host}/>
          <span>{original?'Bonus actif':'Simulation'}</span>
        </div>
        <div className="ba-info" aria-live="polite">
          <h3>{type}</h3>
          <p>{styles[type][1]}</p>
          <div className="ba-result"><strong>{total}</strong> {caption}</div>
          <small>Base {percent(base[key])} {factor(climate)} · {climate}</small>
        </div>
      </section>
      <section className="ba-compare">
        <div className="ba-picker" role="group" aria-label="Habitabilité">
          {levels.map(l=><button key={l} aria-pressed={climate===l} onClick={()=>setClimate(l)}>
            <span>{l}</span><b>{factor(l)}</b>
          </button>)}
        </div>
        <div className="ba-tiles">
          {types.map(t=>{
            const bonus=adjustedBonus(t,climate);
            return <button key={t} aria-pressed={type===t} className="ba-tile" style={{'--tone':styles[t][0]}} onClick={()=>choose(t)}>
              <canvas aria-hidden="true" ref={el=>thumbs.current[t]=el} width="112" height="112"/>
              <strong>{t}</strong>
              <span className="ba-values">
                {keysOf(bonus).map(k=><span key={k}><Icon name={k==='energy'?'power':k} size={15}/>{resources[k]}<b>{percent(bonus[k])}</b></span>)}
              </span>
            </button>;
          })}
        </div>
        <div className="ba-note"><Icon name="info" size={14}/>L’habitabilité multiplie le bonus de production de chaque type.</div>
      </section>
    </div>
  </dialog>;
}
