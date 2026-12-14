import * as T from 'three';
import {planetMesh, updateDetail} from './planetSurface';
import {atmosphere} from './galaxySky';

const world={seed:98765,water:66,clouds:.4,type:'Tellurique',atmos:'Dense'};
test('map and flight sample identical terrain at different radii',()=>{
  const texture=new T.Texture();
  const map=planetMesh(world,.4,texture),flight=planetMesh(world,1.6,texture);
  expect(map.material.uniforms.seed.value).toEqual(flight.material.uniforms.seed.value);
  expect(map.material.uniforms.atlas.value).toBe(texture);
  expect(flight.material.uniforms.atlas.value).toBe(texture);
  expect(map.scale.x*4).toBe(flight.scale.x);
});
test('detail follows the camera and keeps the atmosphere aligned',()=>{
  const mesh=planetMesh(world,2,new T.Texture());
  atmosphere(T,mesh,world,false);
  const camera=new T.PerspectiveCamera();
  const far=mesh.geometry;
  camera.position.z=8;
  updateDetail([{mesh,size:2}],camera,500);
  expect(mesh.geometry).not.toBe(far);
  expect(mesh.geometry).toBe(mesh.userData.air.geometry);
  expect(mesh.material.uniforms.quality.value).toBe(1);
  camera.position.z=60;
  updateDetail([{mesh,size:2}],camera,1500);
  expect(mesh.geometry).toBe(far);
  expect(mesh.material.uniforms.quality.value).toBe(0);
});
test('uninhabited planets have no city lights',()=>{
  expect(planetMesh({...world,isWild:true},1,null).material.uniforms.civilized.value).toBe(0);
});
