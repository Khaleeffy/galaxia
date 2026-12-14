import * as T from 'three';

export function flightView(scene,cam,texture){
  const view=cam.clone(), ship=new T.Group();
  scene.add(view,ship);
  const hull=new T.BufferGeometry(),points=[],colors=[],engines=[];
  function face(a,b,c,tint){
    points.push(...a,...b,...c);
    const color=new T.Color(tint);
    for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
  }
  const nose=[0,0,-1.7],spine=[0,.36,.33],keel=[0,-.17,.72];
  for(const s of [-1,1]){
    const root=[s*.45,0,.81],tip=[s*1.67,.08,1.05],edge=[s*.27,.04,-.73];
    face(nose,spine,root,s===1?0x597293:0xc2e0f7);
    face(root,spine,keel,0x243755);
    face(nose,root,keel,0x172842);
    face(edge,tip,root,s===1?0x486488:0x83aacc);
    face(edge,[s*1.66,.08,.91],tip,0x73edff);
    face(root,[s*.78,.54,.88],[s*.55,.08,.02],0xb0cbdf);
    face([0,.12,-1.16],[0,.41,.13],[s*.24,.18,.22],s===1?0x12719c:0x62eaff);
    const engine=new T.Mesh(new T.CylinderGeometry(.15,.21,.76,8),
      new T.MeshBasicMaterial({color:0x182338}));
    engine.rotation.x=-Math.PI/2;
    engine.position.set(s*.48,0,.52);
    ship.add(engine);
    const glow=new T.Sprite(new T.SpriteMaterial({map:texture,color:0x39eaff,blending:T.AdditiveBlending,depthWrite:false}));
    glow.position.set(s*.48,0,.96);
    ship.add(glow);
    const jet=new T.Mesh(new T.ConeGeometry(.13,1,10),new T.MeshBasicMaterial({color:0x99faff,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));
    jet.rotation.x=Math.PI/2;
    jet.position.x=s*.48;
    ship.add(jet);
    engines.push({glow,jet});
  }
  hull.setAttribute('position',new T.Float32BufferAttribute(points,3));
  hull.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ship.add(new T.Mesh(hull,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  ship.scale.setScalar(.044);
  const lines=new T.BufferGeometry(),coords=new T.BufferAttribute(new Float32Array(64*6),3);
  lines.setAttribute('position',coords);
  const trails=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xacf4ff,transparent:true,opacity:.45,depthWrite:false}));
  trails.frustumCulled=false;
  view.add(trails);
  const offset=new T.Vector3(),orbit=new T.Quaternion(),angles=new T.Euler();
  let power=0;
  function update(c,dt,time){
    ship.visible=c.camera!==1;
    ship.position.copy(cam.position);
    ship.quaternion.copy(cam.quaternion);
    ship.rotateZ(-.43*c.turn);
    ship.rotateX(-.15+.13*c.tilt);
    power+=((c.boost?1:c.drive>0 ? .56:Math.min(.4,c.velocity.length()/45))-power)*(1-Math.exp(-8*dt));
    for(const {glow,jet} of engines){
      glow.scale.setScalar(.6+power*.65);
      jet.scale.y=.12+power*(1+.08*Math.sin(time*.06));
      jet.position.z=.9+jet.scale.y/2;
    }
    view.quaternion.copy(cam.quaternion);
    view.position.copy(cam.position);
    if(ship.visible){
      if(c.camera===2)view.quaternion.multiply(orbit.setFromEuler(angles.set(c.elevation,c.azimuth,0,'YXZ')));
      view.position.add(offset.set(0,c.camera===2?0:.146,.51).applyQuaternion(view.quaternion));
    }
    trails.visible=c.boost>0;
    if(trails.visible){
      for(let i=0;i<64;i++){
        const a=i*2.4,r=.24+((time*.0017+i*.618)%1)*1.58;
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        coords.setXYZ(i*2,x,y,-1);
        coords.setXYZ(i*2+1,x*1.16,y*1.16,-1);
      }
      coords.needsUpdate=true;
    }
    view.aspect=cam.aspect;
    view.fov+=(cam.fov+(c.boost?14:0)-view.fov)*(1-Math.exp(-6*dt));
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
  }
  return {view,update};
}
