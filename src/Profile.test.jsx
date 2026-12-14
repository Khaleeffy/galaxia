import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Profile,{togglePin} from './Profile';

test('showcase has three slots and never mutates the saved list',()=>{
  const pins=['A','B','C'];
  expect(togglePin(pins,'D')).toEqual(pins);
  expect(togglePin(togglePin(pins,'A'),'D')).toEqual(['B','C','D']);
  expect(pins).toEqual(['A','B','C']);
});

test('preview, cancel, locks and saving preserve owned items',()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  const host=document.createElement('div'),root=createRoot(host);
  const save=jest.fn(),unlock=jest.fn(()=>null);
  const profile={activeTitle:'Commandant',colorId:'blue',quote:'Galaxia',avatarEffect:'halo'};
  const titles=['Voyageur','Stratège'];
  const tap=label=>act(()=>Array.from(host.querySelectorAll('button')).find(el=>el.textContent.startsWith(label)).click());
  try{
    act(()=>root.render(<Profile state={{titles}} user={{name:'Test'}} planet={{name:'Ithur'}} profile={profile}
      save={save} stats={{power:100,ships:2,buildings:4,visited:1,worlds:149,done:2,missions:30}}
      catalog={[['color','colorId','Couleur',[{id:'gold',name:'Or',c:'#fed'},{id:'pink',name:'Rose',c:'#fef'}]]]}
      avatar={()=>null} paint={()=>({})} locked={(group,id)=>id==='pink'} unlockInfo={unlock} awards={[]}/>));
    tap('Personnaliser');tap('Or');tap('Annuler');
    expect(save).not.toHaveBeenCalled();
    tap('Rose');
    expect(unlock).toHaveBeenCalledWith({category:'color',itemId:'pink'},expect.any(Function));
    tap('Distinctions');tap('Voyageur');tap('Épingler');
    expect(save).not.toHaveBeenCalled();
    tap('Enregistrer');
    expect(save).toHaveBeenCalledWith({...profile,activeTitle:'Voyageur',pins:['Voyageur']});
    expect(titles).toEqual(['Voyageur','Stratège']);
  }finally{
    act(()=>root.unmount());
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
