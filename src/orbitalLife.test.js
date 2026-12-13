import * as T from 'three';
import {orbitalLife,orbit,beltRadius} from './orbitalLife';

function setup(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(),velocity=new T.Vector3();
  const uniforms={moonCount:{value:0},moons:{value:Array.from({length:4},()=>new T.Vector4())}};
  const world={pos:new T.Vector3(410,40,10),size:1,planet:{seed:327,moons:4,isWild:true},
    mesh:{material:{uniforms}}};
  const life=orbitalLife(scene,new T.Texture(),[world]);
  const tick=dt=>life.update(cam,velocity,dt);
  return {scene,cam,world,life,tick,uniforms};
}

test('the first moon covers the star five seconds after jumping',()=>{
  const {scene,world,cam,life,tick}=setup();
  life.eclipse(world,cam);
  const angle=()=>scene.children[0].position.clone().sub(cam.position).angleTo(cam.position.clone().negate());
  tick(0);
  expect(angle()).toBeGreaterThan(.1);
  tick(5);
  expect(angle()).toBeLessThan(.005);
  tick(5);
  expect(angle()).toBeGreaterThan(.1);
});

test('outer moons orbit more slowly',()=>{
  expect(orbit(3,321,0).rate).toBeLessThan(orbit(0,321,0).rate);
});

test('only inhabited rocky planets get a satellite and distant systems stop casting shadows',()=>{
  const {scene,world,cam,tick,uniforms}=setup();
  const craft=scene.children.find(c=>c.isGroup);
  cam.position.copy(world.pos);
  tick(0);
  expect(uniforms.moonCount.value).toBe(4);
  expect(craft.visible).toBe(false);
  world.planet.isWild=false;
  tick(1);
  expect(craft.visible).toBe(true);
  cam.position.set(0,0,0);
  tick(1);
  expect(craft.visible).toBe(false);
  expect(uniforms.moonCount.value).toBe(0);
});

test('510 rocks in three batches only appear near the belt',()=>{
  const {scene,cam,tick}=setup();
  const visible=()=>scene.children.filter(c=>c.isInstancedMesh&&c.visible).map(c=>c.count);
  tick(0);
  expect(visible()).toEqual([]);
  cam.position.set(beltRadius,0,0);
  tick(1);
  expect(visible()).toEqual([170,170,170]);
});
