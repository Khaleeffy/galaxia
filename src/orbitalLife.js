import * as T from 'three';
const V=T.Vector3, UP=new V(0,1,0), TAU=Math.PI*2;
const moonRadius=[.175,.113,.087,.067];
const rockColor=[0x998474,0xb7b5b3,0x697281,0xad8a66];
export const crossingTime=5;

// Distances are in parent radii. The first orbit crosses the stellar direction.
export function orbit(index,seed,seconds){
  const radius=2.85+index*1.17;
  const rate=.082*Math.pow(2.85/radius,1.5);
  const angle=seconds*rate+index*2.35+(seed%73)*.09;
  return {radius,rate,angle,tilt:index*.44+(seed%19)*.012};
}

function orbitBasis(pos,tilt){
  const light=pos.clone().normalize().negate();
  const tangent=new V().crossVectors(light,UP).normalize().applyAxisAngle(light,tilt);
  return {light,tangent};
}

// Choose a time just before conjunction, with the observer above the limb.
export function eclipseView(world){
  const {pos,size,planet}=world;
  const {radius,rate,angle,tilt}=orbit(0,planet.seed,0);
  const {light,tangent}=orbitBasis(pos,tilt);
  const transit=Math.asin(1.23/radius);
  const observer=pos.clone().addScaledVector(tangent,1.23*size)
    .addScaledVector(light,(radius*Math.cos(transit)-1.95)*size);
  return {observer,offset:(transit-angle)/rate-crossingTime};
}

function moonMaterial(atlas,index){
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},salt:{value:index*.37},tone:{value:new T.Color(rockColor[index])}},
    vertexShader:`
      varying vec3 q,n,light;
      void main(){
        q=normal; n=normalize(mat3(modelMatrix)*normal);light=-modelMatrix[3].xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 q,n,light;
      uniform sampler2D atlas;
      uniform float salt;
      uniform vec3 tone;
      void main(){
        vec2 st=q.xy+q.z*vec2(.31,.43)+salt;
        float basin=texture2D(atlas,st*.83).r;
        float dust=texture2D(atlas,st*4.).r;
        float rock=.41+basin*.52+dust*.39;
        float d=length(fract(st*3.+.15*dust)-.5);
        rock+=smoothstep(.0,.22,basin-.38)*(.24*exp(-abs(d-.24)*64.)-.23*(1.-smoothstep(.15,.24,d)));
        float sun=max(0.,dot(normalize(n),normalize(light)));
        gl_FragColor=vec4(tone*rock*(.048+pow(sun,.65)),1.);
      }`
  });
}

function satellite(){
  const group=new T.Group();
  const block=(x,y,z,w,h,d,color)=>{
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({
      color,roughness:.48,metalness:.27,emissive:color,emissiveIntensity:.13
    }));
    part.position.set(x,y,z);group.add(part);
  };
  block(0,0,0,.25,.32,.28,0xffd692);
  block(0,0,0,1.7,.04,.05,0xc0c9d1);
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++)block(sign*(.32+i*.24),0,0,.223,.43,.039,0x397bbb);
  }
  block(0,.18,0,.08,.08,.08,0xff6339);
  return group;
}

function localSystem(scene,atlas){
  const geometry=new T.SphereGeometry(1,28,18);
  const moons=moonRadius.map((r,i)=>{
    const body=new T.Mesh(geometry,moonMaterial(atlas,i));
    body.visible=false;scene.add(body);return body;
  });
  const craft=satellite();
  scene.add(craft);
  let current=null,axes=[];
  return {
    moons,craft,
    update(world,t,offset){
      if(current!==world){
        if(current)current.mesh.material.uniforms.moonCount.value=0;
        current=world;
        if(world)axes=moons.map((_,i)=>orbitBasis(world.pos,orbit(i,world.planet.seed,0).tilt));
      }
      craft.visible=!!world&&!world.planet.isWild&&world.planet.type!=='Gazeuse';
      const count=world?Math.min(world.planet.moons,moons.length):0;
      if(world)world.mesh.material.uniforms.moonCount.value=count;
      for(let i=0;i<moons.length;i++){
        const body=moons[i];
        body.visible=i<count;
        if(!body.visible)continue;
        const {light,tangent}=axes[i];
        const {angle,radius}=orbit(i,world.planet.seed,t+offset);
        const {size,pos,mesh}=world;
        body.position.copy(pos).addScaledVector(light,size*radius*Math.cos(angle))
          .addScaledVector(tangent,size*radius*Math.sin(angle));
        body.scale.setScalar(size*moonRadius[i]);
        body.rotation.y=angle;
        mesh.material.uniforms.moons.value[i].set((body.position.x-pos.x)/size,
          (body.position.y-pos.y)/size,(body.position.z-pos.z)/size,moonRadius[i]);
      }
      if(craft.visible){
        const {light,tangent}=axes[0],a=t*.26+.6;
        craft.position.copy(world.pos).addScaledVector(light,1.35*world.size*Math.cos(a))
          .addScaledVector(tangent,1.35*world.size*Math.sin(a));
        craft.scale.setScalar(.142*world.size);
        craft.lookAt(0,0,0);craft.rotateZ(a*.6);
      }
    }
  };
}

export const beltRadius=358;
// Three irregular meshes, each drawn as a single instanced batch.
function asteroidBelt(scene,atlas){
  let seed=49873;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const obj=new T.Object3D(),rocks=[],batches=[];
  for(let k=0;k<3;k++){
    const geo=new T.IcosahedronGeometry(1,1);
    const points=geo.attributes.position;
    for(let j=0;j<points.count;j++){
      const x=points.getX(j),y=points.getY(j),z=points.getZ(j);
      const r=.87+.14*Math.sin(x*5+y*3+k)+.12*Math.cos(y*7-z*6+k);
      points.setXYZ(j,x*r,y*r,z*r);
    }
    geo.computeVertexNormals();
    const batch=new T.InstancedMesh(geo,new T.ShaderMaterial({
      uniforms:{atlas:{value:atlas},tone:{value:new T.Color(rockColor[k])}},
      vertexShader:`
        varying vec3 q;
        varying float sun;
        void main(){
          vec3 center=instanceMatrix[3].xyz;
          vec3 n=normalize(mat3(instanceMatrix)*normal);
          sun=max(0.,dot(n,normalize(-center)));
          q=position;
          float scale=1.-smoothstep(70.,115.,distance(center,cameraPosition));
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*scale,1.);
        }`,
      fragmentShader:`
        varying vec3 q;
        varying float sun;
        uniform sampler2D atlas;
        uniform vec3 tone;
        void main(){
          vec2 st=q.xy+q.z*vec2(.31,.43);
          float rock=.12+.92*texture2D(atlas,st*.62).r+.64*texture2D(atlas,st*4.).r;
          gl_FragColor=vec4((tone*(sun*.93+.09)+vec3(.039,.042,.058))*rock,1.);
        }`
    }),170);
    for(let j=0;j<batch.count;j++){
      const a=j<120?random()*.42-.07:random()*TAU;
      const r=beltRadius+(random()-.5)*23;
      const size=.16+Math.pow(random(),3)*2.1;
      obj.position.set(r*Math.cos(a),(random()-.5)*15,r*Math.sin(a));
      if(Math.abs(r-beltRadius)<2.7&&Math.abs(obj.position.y)<2.7)obj.position.y+=obj.position.y<0?-3:3;
      obj.rotation.set(random()*6,random()*6,random()*6);
      obj.scale.set(size,size*(.52+random()*.43),size*(.6+random()*.57));
      obj.updateMatrix();batch.setMatrixAt(j,obj.matrix);
      rocks.push({pos:obj.position.clone(),radius:size*1.08+.1});
    }
    batch.frustumCulled=false;scene.add(batch);batches.push(batch);
  }
  return {rocks,batches};
}

export function orbitalLife(scene,atlas,worlds){
  const system=localSystem(scene,atlas);
  const {rocks,batches}=asteroidBelt(scene,atlas);
  let elapsed=0,transitWorld=null,offset=0;
  const delta=new V();
  function avoid(cam,velocity,pos,radius){
    if(cam.position.distanceToSquared(pos)>=radius*radius)return;
    delta.subVectors(cam.position,pos).normalize();
    cam.position.copy(pos).addScaledVector(delta,radius);
    velocity.addScaledVector(delta,-Math.min(0,velocity.dot(delta)));
  }
  return {
    eclipse(world,cam){
      const view=eclipseView(world);
      transitWorld=world;offset=view.offset-elapsed;
      cam.position.copy(view.observer);cam.lookAt(0,0,0);
    },
    update(cam,velocity,dt){
      elapsed+=dt;
      let nearest=null,best=40*40;
      for(const w of worlds){
        const d=cam.position.distanceToSquared(w.pos);
        if(d<best){nearest=w;best=d;}
      }
      system.update(nearest,elapsed,nearest===transitWorld?offset:0);
      for(const moon of system.moons)if(moon.visible)avoid(cam,velocity,moon.position,moon.scale.x+.1);
      const gap=Math.abs(cam.position.length()-beltRadius);
      for(const batch of batches)batch.visible=gap<130&&Math.abs(cam.position.y)<125;
      if(gap<18&&Math.abs(cam.position.y)<12){
        for(const rock of rocks)avoid(cam,velocity,rock.pos,rock.radius);
      }
    }
  };
}
