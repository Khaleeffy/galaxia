import {renderToStaticMarkup} from 'react-dom/server';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {SoundPanel,Emblem,Horizon,MissionMark} from './AtlasUI';

test('illustrated menu elements have a non-WebGL layout and a glyph per terrain',()=>{
  const root=document.createElement('div');
  root.innerHTML=renderToStaticMarkup(<>
    <Horizon><strong>GALAXIA</strong></Horizon>
    {['coast','plain','forest','mountain','volcano','desert','tundra','swamp'].map(t=><Emblem key={t} name={t}/>)}
    <MissionMark mission={{id:'exp1_multi_visit'}}/>
  </>);
  expect(root.querySelector('.ui-caption').textContent).toBe('GALAXIA');
  expect(root.querySelectorAll('.ui-emblem path[d]')).toHaveLength(8);
  expect(root.querySelector('.ui-mark.continents .gx-art')).toBeTruthy();
});

test('audio panel exposes independent levels and keeps mute separate from logout',()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  const host=document.createElement('div'),root=createRoot(host);
  const close=jest.fn(),logout=jest.fn(),toggle=jest.fn();
  try{
    act(()=>root.render(<SoundPanel music={.35} sfx={.6} close={close} toggle={toggle} logout={logout}/>));
    expect(host.querySelector('[aria-label="Musique"]').value).toBe('0.35');
    expect(host.querySelector('[aria-label="Effets"]').value).toBe('0.6');
    act(()=>host.querySelector('footer button').click());
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(logout).not.toHaveBeenCalled();
    act(()=>host.querySelector('header button').click());
    expect(close).toHaveBeenCalledTimes(1);
    expect(logout).not.toHaveBeenCalled();
  }finally{act(()=>root.unmount());delete global.IS_REACT_ACT_ENVIRONMENT;}
});
