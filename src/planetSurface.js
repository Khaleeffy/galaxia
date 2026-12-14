import * as T from 'three';

// Both views reuse the same terrain seed, noise atlas and sphere meshes.
const far = new T.SphereGeometry(1,20,14);
const close = new T.SphereGeometry(1,96,64);
far.userData.sharedSphere=close.userData.sharedSphere=true;
const clock = {value:0};
export const biomes = {
  Tellurique:[0x566131,0xe6a45e,0x91c0ff,0],
  Forestière:[0x163f31,0x92a66b,0x79d2ed,0],
  Océanique:[0x07675f,0x8ac88a,0x3cdffd,0],
  Glaciale:[0x6998b4,0xf6ffff,0x91eaff,1],
  Désertique:[0x833e28,0xffd095,0xffad74,2],
  Volcanique:[0x231e21,0x97837d,0xff7640,3],
  Gazeuse:[0x965538,0xfce6b6,0xffc798,4]
};

// Separate the visual treatment from elevation, water percentage and playable land.
export function surfaceStyle(type){
  return type==='Océanique'?1:type==='Tellurique'?-1:0;
}
export const shoreline=`
uniform float styleId;
vec3 seaColor(vec3 original,float depth,float variation){
  if(styleId>.5){
    float shelf=exp(-max(depth,0.)*10.);
    vec3 blue=mix(vec3(.006,.045,.24),vec3(.008,.33,.74),shelf);
    return mix(blue,vec3(.045,.91,.83),smoothstep(.48,.99,shelf+.13*variation));
  }
  if(styleId<-.5){
    return mix(vec3(.034,.12,.19),vec3(.14,.37,.42),exp(-max(depth,0.)*23.));
  }
  return original;
}
vec3 exposedRock(vec3 ground,float elevation,float detail){
  float rock=smoothstep(.04,.31,elevation+.24*detail);
  return mix(ground,vec3(.76,.415,.205)*(.9+.48*detail),rock*.82);
}
`;

const vertexShader=`
varying vec3 sphere, worldNormal, viewDir, sun;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  sphere=normal;
  worldNormal=normalize(mat3(modelMatrix)*normal);
  viewDir=cameraPosition-world.xyz;
  sun=-modelMatrix[3].xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const fragmentShader=`
${shoreline}
varying vec3 sphere,worldNormal,viewDir,sun;
uniform vec3 lowland,highland,air;
uniform sampler2D atlas;
uniform float water,clock,kind,cloudiness,quality,civilized;
uniform vec2 seed;
uniform int moonCount;
uniform vec4 moons[4];
float field(vec2 p){return texture2D(atlas,p+seed).r-.5;}
// Continuous Cartesian sampling keeps the poles and date line seamless.
float rock(vec3 p){
  return field(p.xy+p.z*vec2(.46,-.38))+.65*field(p.zy+p.x*vec2(-.37,.68)+.31);
}
void main(){
  vec3 p=normalize(sphere);
  vec3 N=normalize(worldNormal), V=normalize(viewDir), L=normalize(sun);
  float daylight=dot(N,L);
  float shadow=1.;
  for(int i=0;i<4;i++){
    if(i>=moonCount)break;
    vec3 ray=moons[i].xyz-N;
    float depth=dot(ray,L);
    if(depth>0.){
      float separation=length(ray-L*depth);
      float penumbra=depth*clamp(18./length(sun),.008,.24);
      shadow*=mix(.12,1.,smoothstep(moons[i].w-penumbra,moons[i].w+penumbra,separation));
    }
  }
  float light=pow(max(0.,daylight),.62)*shadow;
  float rim=1.-clamp(dot(N,V),0.,1.);
  float latitude=abs(p.y);
  float broad=rock(p*.68);
  float ridge=rock(p*2.35+broad*.34);
  float detail=0.;
  if(quality>.5)detail=rock(p*7.8+ridge*.26)+.45*rock(p*24.);
  float height=broad+.28*ridge+.095*detail;
  float tone=clamp(.43+height+ridge*.66+detail*.58,0.,1.);
  vec3 color=mix(lowland,highland,tone);
  vec3 glow=vec3(0.);
  float glint=0.;
  float settlement=kind>3.5?0.:1.;
  if(kind>3.5){
    float storm=field(vec2(p.x*.65+p.z*.29,p.y*3.5));
    float bands=p.y+.034*storm+.027*ridge;
    float stripes=.45+.21*sin(59.*bands)+.12*sin(148.*bands)+.09*cos(215.*bands);
    color=mix(lowland,highland,clamp(stripes+.42*storm+.16*detail,0.,1.));
  } else if(kind>2.5){
    float fissure=abs(height+.08);
    float lava=(1.-smoothstep(.0,.046,fissure))*smoothstep(-.28,.14,ridge+.36*detail);
    glow=vec3(1.,.24,.024)*lava*1.6+vec3(.92,.12,.009)*exp(-fissure*10.)*max(0.,ridge+.3);
    color*=.53+detail*.54;
  } else if(kind>1.5){
    float dunes=sin(185.*(p.y+.14*broad+.045*ridge));
    color*=.97+.052*dunes+.3*detail;
  } else {
    float coast=height-(water-.5)*.67;
    float land=smoothstep(-.004,.008,coast);
    vec3 ocean=mix(vec3(.018,.083,.194),vec3(.036,.40,.48),exp(min(0.,coast)*15.));
    ocean=seaColor(ocean,-coast,ridge);
    if(styleId<-.5)color=exposedRock(color,coast,ridge);
    float ice=smoothstep(.78,.97,latitude+.19*ridge+.11*height);
    if(styleId>.5)ice*=.16;
    if(kind>.5)ice=smoothstep(-.37,.19,height+latitude*.53);
    color=mix(ocean,color,land);
    color=mix(color,vec3(.82,.93,.97)*(.9+.28*detail),ice);
    glint=pow(max(dot(reflect(-L,N),V),0.),65.)*(1.-land)*(1.-ice);
    settlement=land*(1.-ice)*(.49+.51*exp(-abs(coast)*10.));
  }
  // Patchy amber conurbations, with fine connecting ridges.
  if(civilized>.5 && quality>.5 && daylight<.1 && settlement>0.){
    vec2 grid=p.xy+p.z*vec2(.45,-.58);
    float region=smoothstep(-.08,.21,field(grid*2.7+.24*ridge));
    float district=field(grid*14.+broad*.35);
    float road=exp(-abs(district)*50.);
    float lights=smoothstep(-.035,.13,field(grid*54.+.24*detail));
    float network=region*(.41*road+lights*(.24+smoothstep(.06,.22,district)));
    glow+=vec3(1.,.66,.25)*network*settlement*2.6*(1.-smoothstep(-.38,.05,daylight));
  }
  float clouds=0.;
  if(quality>.5 && kind<3.5){
    float spin=clock*.011+p.y*.42;
    vec3 q=p;
    q.xz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xz;
    float weather=rock(q*1.38);
    float vapour=rock(q*vec3(2.,4.,2.)+.54*weather);
    float w=weather+.45*vapour+.18*rock(q*10.+vapour*.4);
    clouds=smoothstep(.035,.49,w)*cloudiness*(styleId>.5?.54:styleId<-.5?.73:1.);
    color*=1.-.4*smoothstep(.04,.27,w);
    color=mix(color,vec3(.98,.985,1.),clouds);
  }
  vec3 lit=color*(vec3(.049,.063,.109)+light*vec3(1.13,1.08,1.01));
  lit+=glow*(1.-clouds)+glint*shadow*vec3(.67,.62,.48)*(.71+.51*detail)*(1.-clouds);
  lit+=air*(.06*light+.83*pow(rim,3.8)*(.19+.81*smoothstep(-.48,.5,daylight)));
  lit+=vec3(.009,.015,.029);
  gl_FragColor=vec4(lit,1.);
}`;

export function planetMesh(planet,size,atlas){
  const [a,b,c,kind]=biomes[planet.type]||biomes.Tellurique;
  const uniform=value=>({value});
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
    styleId:uniform(surfaceStyle(planet.type)),moonCount:uniform(0),moons:uniform(Array.from({length:4},()=>new T.Vector4())),
    atlas:uniform(atlas),clock,quality:uniform(0),kind:uniform(kind),
    seed:uniform(new T.Vector2((planet.seed%727)/727,(planet.seed%857)/857)),
    lowland:uniform(new T.Color(a)),highland:uniform(new T.Color(b)),air:uniform(new T.Color(c)),
    civilized:uniform(planet.isWild?0:1),water:uniform(planet.water/100),
    cloudiness:uniform(kind===3 ? .28 : kind===2 ? .37 : Math.min(1,.52+planet.clouds))
  }});
  const mesh=new T.Mesh(far,material);
  mesh.scale.setScalar(size);
  if(planet.hasRings){
    const rings=new T.Mesh(new T.RingGeometry(1.28,2.1,100),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 disc;void main(){disc=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 disc;void main(){float r=length(disc);
        float opacity=(.39+.1*sin(120.*r)+.06*cos(242.*r))*smoothstep(.01,.035,abs(r-1.83));
        gl_FragColor=vec4(.92,.79,.64,opacity);}`
    }));
    rings.rotation.x=Math.PI/2+planet.ringTilt;
    mesh.add(rings);
  }
  return mesh;
}
export function updateDetail(worlds,cam,now){
  clock.value=now*.001;
  for(const {mesh,size} of worlds){
    const near=cam.position.distanceToSquared(mesh.position)<size*size*400;
    mesh.geometry=near?close:far;
    if(mesh.userData.air)mesh.userData.air.geometry=mesh.geometry;
    mesh.material.uniforms.quality.value=near?1:0;
  }
}
