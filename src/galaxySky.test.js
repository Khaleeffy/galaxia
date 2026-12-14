import {borealIndices, intensity, galaxySky} from './galaxySky';

const planets=Array.from({length:150},(_,i)=>({isWild:i>=50}));

test('three distinct outer planets per initial galaxy, reproducible by seed',()=>{
  const ids=borealIndices(planets,12345000);
  expect(new Set(ids).size).toBe(3);
  expect(ids.every(i=>planets[i].isWild)).toBe(true);
  expect(borealIndices(planets,12345000)).toEqual(ids);
  expect(borealIndices(planets,12346000)).not.toEqual(ids);
  expect(borealIndices(planets.slice(0,50),12345000)).toEqual([]);
});

test('the approach is gradual, with a quiet inner galaxy',()=>{
  expect([0,1.5,3.25,5,28].map(intensity)).toEqual([1,1,.5,0,0]);
});

test.each([1,15])('regions track orbit, fade on approach and clean up at scale %i',scale=>{
  const T=require('three');
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera();
  const worlds=planets.map(()=>({mesh:new T.Object3D()}));
  const index=borealIndices(planets,12345000)[0];
  const ctx=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({
    createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
  });
  const sky=galaxySky(T,scene,planets,12345000,scale);
  const weight=scene.children[0].material.uniforms.boreal;
  camera.position.x=30*scale;
  sky.update(camera,worlds);
  expect(weight.value).toBe(0);
  worlds[index].mesh.position.x=26.75*scale;
  sky.update(camera,worlds);
  expect(weight.value).toBe(.5);
  camera.position.x=27*scale;
  sky.update(camera,worlds);
  expect(weight.value).toBe(1);
  sky.dispose();
  expect(scene.children).toHaveLength(0);
  ctx.mockRestore();
});
