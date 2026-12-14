import * as T from 'three';
import {heightTexture,hubView,arrangeLabels,hubGlobe} from './hubGlobe';
import {biomes} from './planetSurface';

test('shoreline is at the same elevation as the playable land grid',()=>{
  const tex=heightTexture({grid:[.1,.5,.9,.3],seaLevel:.5,GW:2,GH:2});
  const data=tex.image.data;
  expect(data[0]).toBeLessThan(128);
  expect(data[4]).toBe(128);
  expect(data[8]).toBeGreaterThan(128);
  expect(tex.wrapS).toBe(T.RepeatWrapping);
  expect(tex.flipY).toBe(false);
});

test('the opening faces a playable continent even near the poles',()=>{
  for(const [cx,cy,cz] of [[1,0,0],[0,-1,0],[0,1,0],[0,0,-1]]){
    const {theta,phi,light}=hubView([{cx,cy,cz}],35);
    const eye=new T.Vector3(Math.cos(theta)*Math.sin(phi),Math.cos(phi),Math.sin(theta)*Math.sin(phi));
    const anchor=new T.Vector3(-cx,cy,cz).applyAxisAngle(new T.Vector3(0,0,1),35*Math.PI/180);
    expect(eye.dot(anchor)).toBeGreaterThan(.49);
    expect(eye.dot(light)).toBeGreaterThan(.45);
  }
});

test('neighbouring continent actions remain inside the small viewport',()=>{
  const p=arrangeLabels([0,1,2].map(i=>({x:3,y:i,visible:true})),340,230);
  expect(new Set(p.map(v=>v.y)).size).toBe(3);
  expect(p.every(v=>v.x>=42&&v.y>=22&&v.y<=208)).toBe(true);
});

test('all seven hub biomes share the galaxy palette and only consume their own textures',()=>{
  const atlas=new T.Texture();
  const dispose=jest.spyOn(atlas,'dispose');
  for(const type of Object.keys(biomes)){
    const globe=hubGlobe({type,seed:42,tilt:18,clouds:.4},null,atlas,new T.Vector3(1,0,0));
    const u=globe.mesh.material.uniforms;
    expect(u.air.value.getHex()).toBe(biomes[type][2]);
    globe.update(7);
    expect(u.time.value).toBe(7);
    globe.dispose();
  }
  expect(dispose).not.toHaveBeenCalled();
});

test('ocean and terrestrial worlds differ even at equal water coverage, in both views',()=>{
  const {planetMesh}=require('./planetSurface');
  for(const type of Object.keys(biomes)){
    const planet={type,seed:42,tilt:18,clouds:.4,water:66};
    const hub=hubGlobe(planet,null,null,new T.Vector3(1,0,0));
    const orbit=planetMesh(planet,1,null);
    const expected=type==='Océanique'?1:type==='Tellurique'?-1:0;
    for(const mesh of [hub.mesh,orbit])expect(mesh.material.uniforms.styleId.value).toBe(expected);
    expect(orbit.material.uniforms.water.value).toBe(.66);
    hub.dispose();
  }
});
