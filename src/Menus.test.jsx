import {renderToStaticMarkup} from 'react-dom/server';
import {Dock,Command,Tabs,progress} from './Menus';

function markup(element){
  const root=document.createElement('div');
  root.innerHTML=renderToStaticMarkup(element);
  return root;
}

test('the dock keeps the selected screen and adapts to colonies and ready missions',()=>{
  const base=markup(<Dock tab="players" colonies={0} ready={0}/>);
  expect(base.querySelectorAll('button')).toHaveLength(4);
  expect(base.querySelector('[aria-current]').textContent).toBe('Empires');
  expect(base.querySelector('b')).toBeNull();
  const expanded=markup(<Dock tab="missions" colonies={2} ready={4}/>);
  expect(expanded.querySelectorAll('button')).toHaveLength(5);
  expect(expanded.querySelector('[aria-current] b').textContent).toBe('4');
});

test('queue progress is bounded and ignores missing or invalid dates',()=>{
  const job={startAt:500,finishAt:1500};
  expect([0,750,2500].map(t=>progress(job,t))).toEqual([0,25,100]);
  expect(progress(null,400)).toBeNull();
  expect(progress({startAt:20,finishAt:20},40)).toBeNull();
});

test('each command has an illustration and progress is shown only when scheduled',()=>{
  for(const id of ['continents','buildings','orbital','ships','research']){
    const view=markup(<Command card={{id,title:id}} now={600} job={id==='ships'?{startAt:100,finishAt:1100}:null}/>);
    expect(view.querySelector('.gx-art path,.gx-art ellipse')).toBeTruthy();
    expect(view.querySelector('progress')?.value).toBe(id==='ships' ? 50 : undefined);
  }
});

test('one tab is marked active',()=>{
  const view=markup(<Tabs items={[[ "info","Infos"],["actions","Actions"]]} active="actions"/>);
  expect(view.querySelectorAll('[aria-pressed=true]')).toHaveLength(1);
  expect(view.querySelector('[aria-pressed=true]').textContent).toBe('Actions');
});
