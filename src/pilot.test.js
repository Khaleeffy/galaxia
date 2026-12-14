import {PerspectiveCamera,Vector3} from 'three';
import {pilot,fly,drive,boost,steer,stop,navigate,selectWorld} from './pilot';

const world={pos:new Vector3(0,0,-28),size:2};
let c,cam;
beforeEach(()=>{c=pilot();cam=new PerspectiveCamera(75,2,.08,5000);});
function advance(n){
  for(let i=0;i<n;i++)fly(c,cam,world,.01);
}
test('braking stops completely without reversing, reverse works independently',()=>{
  drive(c,1);advance(100);
  expect(c.velocity.z).toBeLessThan(-10);
  stop(c);advance(50);
  expect(c.velocity.length()).toBe(0);
  const z=cam.position.z;
  advance(100);expect(cam.position.z).toBe(z);
  drive(c,-1);advance(50);
  expect(cam.position.z).toBeGreaterThan(z);
  stop(c);advance(30);expect(c.velocity.length()).toBe(0);
});
test('boost expires and cannot be spammed',()=>{
  boost(c);advance(100);
  expect(c.velocity.length()).toBeGreaterThan(35);
  advance(100);boost(c);expect(c.boost).toBe(0);
  advance(410);boost(c);expect(c.boost).toBeGreaterThan(0);
  stop(c);expect(c.boost).toBe(0);
});
test('approach holds a safe distance and orbit maintains it until manual control',()=>{
  navigate(c,'approach');advance(600);
  expect(c.mode).toBe('hold');
  expect(cam.position.distanceTo(world.pos)).toBeCloseTo(6,1);
  navigate(c,'orbit');advance(400);
  expect(cam.position.distanceTo(world.pos)).toBeCloseTo(6);
  expect(cam.position.x).toBeGreaterThan(4);
  steer(c,.02,.01);expect(c.mode).toBe('orbit');
  steer(c,1,0);expect(c.mode).toBe(null);
  advance(50);steer(c,0,0);advance(100);
  expect(c.turn).toBeCloseTo(0);
});
test('selects foreground world, ignoring worlds behind camera',()=>{
  const front={pos:new Vector3(0,0,-6),size:1};
  const back={pos:new Vector3(0,0,2),size:1};
  expect(selectWorld(cam,[world,back,front],400,200,800,400)).toBe(2);
  expect(selectWorld(cam,[world,back],0,0,800,400)).toBeNull();
});
