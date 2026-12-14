import * as T from 'three';

export function pilot(){
  return {velocity:new T.Vector3(),forward:new T.Vector3(),axis:new T.Vector3(),
    yaw:0,pitch:0,x:0,y:0,turn:0,tilt:0,drive:0,braking:false,
    boost:0,cooldown:0,mode:null,target:null};
}
export function manual(c){
  if(c.mode)c.velocity.setScalar(0);
  c.mode=null;
}
export function stop(c){
  manual(c);
  c.x=c.y=c.turn=c.tilt=c.drive=c.boost=0;
  c.braking=true;
}
export function drive(c,value){
  manual(c);
  c.drive=value;
  c.braking=false;
  if(value<0)c.boost=0;
}
export function boost(c){
  if(c.cooldown>0)return;
  drive(c,0);
  c.boost=1.6;
  c.cooldown=6;
}
export function steer(c,x,y){
  const r=Math.hypot(x,y);
  const gain=r>.07?Math.pow((Math.min(1,r)-.07)/.93,1.55)/r:0;
  if(gain)manual(c);
  c.x=x*gain;c.y=y*gain;
}
export function navigate(c,mode){
  stop(c);
  c.braking=false;
  c.velocity.setScalar(0);
  c.mode=mode;
}
export function syncAngles(c,cam){
  cam.getWorldDirection(c.forward);
  c.yaw=Math.atan2(-c.forward.x,-c.forward.z);
  c.pitch=Math.asin(T.MathUtils.clamp(c.forward.y,-1,1));
}
// Called in short substeps so that boost cannot skip a planet.
export function fly(c,cam,world,dt){
  c.boost=Math.max(0,c.boost-dt);
  c.cooldown=Math.max(0,c.cooldown-dt);
  const v=c.velocity;
  if(c.mode&&world){
    const radial=c.forward.subVectors(cam.position,world.pos);
    const d=radial.length(),gap=d-world.size*3;
    radial.normalize();
    if(c.mode==='orbit'&&Math.abs(gap)<.04){
      if(Math.abs(radial.y)>.97)c.axis.set(1,0,0);
      else c.axis.set(0,1,0);
      radial.applyAxisAngle(c.axis,dt*.26);
    }
    const step=T.MathUtils.clamp(gap*2,-9,24)*dt;
    v.copy(world.pos).sub(cam.position).addScaledVector(radial,d-step).divideScalar(dt);
    if(Math.abs(gap)<.01&&c.mode==='approach'){
      v.setScalar(0);
      c.mode='hold';
    }
    const angle=Math.atan2(radial.x,radial.z)-c.yaw;
    const ease=1-Math.exp(-5*dt);
    c.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease;
    c.pitch+=(Math.asin(T.MathUtils.clamp(-radial.y,-1,1))-c.pitch)*ease;
  }else{
    const ease=1-Math.exp(-20*dt);
    c.turn+=(c.x-c.turn)*ease;
    c.tilt+=(c.y-c.tilt)*ease;
    c.yaw-=c.turn*2.15*dt;
    c.pitch=T.MathUtils.clamp(c.pitch-c.tilt*1.85*dt,-1.56,1.56);
    cam.rotation.set(c.pitch,c.yaw,0,'YXZ');
    if(c.braking){
      v.setLength(Math.max(0,v.length()-60*dt));
    }else if(c.drive||c.boost){
      const speed=c.boost?42:c.drive>0?22:-8;
      cam.getWorldDirection(c.forward);
      v.lerp(c.forward.multiplyScalar(speed),1-Math.exp(-(c.boost?4:c.drive<0?3:1.55)*dt));
    }else{
      v.multiplyScalar(Math.exp(-2.2*dt));
      if(v.length()<.04)v.setScalar(0);
    }
  }
  cam.rotation.set(c.pitch,c.yaw,0,'YXZ');
  cam.position.addScaledVector(v,dt);
}

export function selectWorld(cam,worlds,x,y,width,height){
  const ray=new T.Raycaster();
  ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},cam);
  const hits=worlds.map(({pos,size},index)=>{
    const d=ray.ray.direction.dot(pos.clone().sub(cam.position));
    const miss=Math.sqrt(ray.ray.distanceSqToPoint(pos))-size;
    return {index,d,offset:miss*height/(2*d*Math.tan(cam.fov*Math.PI/360))};
  }).filter(h=>h.d>0&&h.offset<13);
  hits.sort((a,b)=>Math.max(0,a.offset)-Math.max(0,b.offset)||a.d-b.d);
  return hits.length?hits[0].index:null;
}
