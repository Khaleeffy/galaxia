// Fixed identities, even when orbital motion changes world positions.
export function borealIndices(planets, seed) {
  const wild = [];
  planets.forEach((p,i) => { if (p.isWild) wild.push(i); });
  const count = Math.round(wild.length * .03);
  return Array.from({length: count}, (_,i) =>
    wild[(Math.abs(Math.imul(seed ^ (seed >>> 12), 2654435761)) + Math.floor(i * wild.length / count)) % wild.length]);
}

export function intensity(distance) {
  const x = Math.max(0, Math.min(1, (5 - distance) / 3.5));
  return x*x*(3-2*x);
}

// Tileable, band-limited noise. Built once on the CPU, sampled on the GPU.
export function noiseMap(T) {
  const n = 512, values = new Float32Array(n*n);
  let seed = 1729;
  for (let k=4; k<=256; k*=2) {
    const grid = Float32Array.from({length:k*k}, ()=>
      (seed = seed*16807 % 2147483647)/2147483647 - .5);
    const amp = .83 * Math.pow(4/k,.79);
    for (let y=0;y<n;y++) {
      const row = y*k/n, j = Math.floor(row), b = row-j, v=b*b*(3-2*b);
      const r=j*k, s=((j+1)%k)*k;
      for(let x=0;x<n;x++) {
        const col=x*k/n, i=Math.floor(col), h=(i+1)%k, a=col-i, u=a*a*(3-2*a);
        values[y*n+x]+=amp*((grid[r+i]*(1-u)+grid[r+h]*u)*(1-v)
          +(grid[s+i]*(1-u)+grid[s+h]*u)*v);
      }
    }
  }
  const bytes=new Uint8ClampedArray(n*n*4);
  values.forEach((v,i)=>bytes.set([255*(.5+v),0,0,255],4*i));
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function galaxySky(T,scene,planets,seed,scale=1,skyRadius) {
  const noise=noiseMap(T);
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{cloud:{value:noise},boreal:{value:0},phase:{value:(seed%997)/997}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D cloud;
      uniform float phase, boreal;
      varying vec2 coord;
      float field(vec2 p){return texture2D(cloud,p).r-.5;}
      void main(){
        vec2 p=coord+vec2(phase,0.);
        float arc=6.283185*coord.x-1.0;
        float warp=field(p*vec2(3.,1.7));
        float mist=field(p*vec2(9.,6.)+warp*.45);
        float dust=field(p*vec2(32.,17.)+mist*.26);
        float d=abs(p.y-.45-.185*sin(arc)-.035*cos(2.*arc)
                    +warp*.19+mist*.078+dust*.021);
        float fade=smoothstep(.0,.18,min(p.y,1.-p.y));
        float haze=exp(-d*11.)*max(0.,.52+warp+mist+dust*.44);
        float rim=exp(-d*62.)*max(.0,.44+mist+dust*.62);
        float amber=pow(max(0.,cos(arc*3.+.4)),4.);
        vec3 cold=mix(vec3(.065,.41,.56),vec3(.62,.16,.89),boreal);
        vec3 warm=mix(vec3(1.,.61,.32),vec3(1.,.31,.65),boreal);
        vec3 light=cold*haze+rim*mix(cold,warm,amber)*.93;
        gl_FragColor=vec4(vec3(.008,.021,.054)+light*fade,1.);
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(skyRadius || (scale===1?260:2700),64,32),material);
  sky.renderOrder=-1000;
  scene.add(sky);

  // Visible only as a faint violet cloud from afar. No new selectable objects.
  const cv=document.createElement('canvas');
  cv.width=cv.height=128;
  const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,154,234,.56)');
  g.addColorStop(.3,'rgba(159,75,254,.35)');
  g.addColorStop(1,'rgba(78,52,224,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const veil=new T.CanvasTexture(cv);
  const regions=borealIndices(planets,seed).map(index=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:veil,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,rotation:index*.71}));
    sprite.scale.set(8*scale,3.8*scale,1);
    sprite.raycast=()=>{};
    scene.add(sprite);
    return {sprite,index};
  });
  return {
    atlas:noise,
    update(camera,worlds){
      sky.position.copy(camera.position);
      let weight=0;
      for(const {sprite,index} of regions){
        sprite.position.copy(worlds[index].mesh.position);
        const strength=intensity(camera.position.distanceTo(sprite.position)/scale);
        sprite.material.opacity=.68*(1-strength);
        weight=Math.max(weight,strength);
      }
      material.uniforms.boreal.value=weight;
    },
    dispose(){
      regions.forEach(({sprite})=>{scene.remove(sprite);sprite.material.dispose();});
      scene.remove(sky);
      sky.geometry.dispose();material.dispose();noise.dispose();veil.dispose();
    }
  };
}

// A soft, depth-tested corona so planets can eclipse the sun.
export function solarGlow(T,scene,scale=1) {
  const cv=document.createElement('canvas');
  cv.width=cv.height=256;
  const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128);
  g.addColorStop(0,'#fffbe6');
  g.addColorStop(.14,'#ffecbd');
  g.addColorStop(.2,'rgba(255,186,87,.47)');
  g.addColorStop(.36,'rgba(255,151,64,.16)');
  g.addColorStop(1,'rgba(255,118,32,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  const flare=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cv),
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  flare.scale.set(16*scale,16*scale,1);
  scene.add(flare);
  return flare;
}

export function markHome(T,mesh,size) {
  const ring=new T.Mesh(new T.RingGeometry(size*1.66,size*1.705,96),
    new T.MeshBasicMaterial({color:0xffd18a,transparent:true,opacity:.94,
      side:T.DoubleSide,depthWrite:false}));
  ring.rotation.x=Math.PI/2;
  mesh.add(ring);
}

export function atmosphere(T,mesh,planet,home) {
  const palette={Dense:0x5895ff,Légère:0x86cfff,Toxique:0xb1de78,Respirable:0x5dcaff,Tempétueuse:0xba97ff};
  const color=planet.type==="Volcanique"?0xff8148:planet.type==="Désertique"?0xffc399:home?0x50cfff:palette[planet.atmos];
  if(!color)return;
  const air=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},opacity:{value:home ? .48 : .36}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying float glow;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        glow=pow(1.-clamp(dot(normalMatrix*normal,normalize(-mv.xyz)),0.,1.),3.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float glow;
      uniform vec3 tint;
      uniform float opacity;
      void main(){gl_FragColor=vec4(tint,glow*opacity);}
    `
  });
  const shell=new T.Mesh(mesh.geometry,air);
  shell.scale.setScalar(1.015);
  mesh.userData.air=shell;
  mesh.add(shell);
}
