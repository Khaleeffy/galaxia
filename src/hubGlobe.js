import * as T from 'three';
import {biomes,shoreline,surfaceStyle} from './planetSurface';

// The north pole is row zero. Quantize signed height relative to the playable shoreline.
export function heightTexture(field){
  const {GW,GH,grid,seaLevel}=field||{GW:1,GH:1,grid:[0],seaLevel:0};
  const data=new Uint8ClampedArray(GW*GH*4);
  grid.forEach((v,i)=>{data[i*4]=128+255*(v-seaLevel);data[i*4+3]=255;});
  const tex=new T.DataTexture(new Uint8Array(data.buffer),GW,GH,T.RGBAFormat);
  tex.wrapS=T.RepeatWrapping;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

const vertexShader=`
varying vec3 local,normalW,eye;
varying vec2 coord;
void main(){
  local=normal;
  normalW=mat3(modelMatrix)*normal;
  eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
  coord=vec2(uv.x,1.-uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shared=`
varying vec3 local,normalW,eye;
varying vec2 coord;
uniform vec3 sunlight,air;
uniform float density;
`;
const surface=shared+shoreline+`
uniform sampler2D atlas,terrain;
uniform vec3 lowland,highland;
uniform float time,kind,clouds,settled;
uniform vec2 salt;
float f(vec2 p){return texture2D(atlas,p+salt).r-.5;}
float noise3d(vec3 pos,vec3 w){
  return dot(w,vec3(f(pos.yz),f(pos.zx+.23),f(pos.xy+.56)));
}
void main(){
  vec3 n=normalize(normalW),v=normalize(eye),p=normalize(local);
  float day=dot(n,sunlight),mu=max(0.,dot(n,v));
  vec3 w=p*p;
  w=w*w/dot(w,w);
  float a=noise3d(p*.87,w)*1.32;
  float b=noise3d(p*2.7+a*.21,w);
  float c=noise3d(p*9.+b*.18,w);
  float grit=noise3d(p*39.+c*.13,w);
  float h=texture2D(terrain,coord+vec2(.5/192.,.5/96.)).r-128./255.+.066*b+.037*c+.016*grit;
  float land=smoothstep(-.006,.004,h);
  float ridge=1.-smoothstep(.0,.21,abs(b+.4*c+.15*grit));
  float peak=h*.78+a*.19+.16*ridge+.1*c;
  vec3 base=mix(lowland,highland,smoothstep(-.21,.55,peak+.35*a+.11*grit));
  vec3 emission=vec3(0.);
  float sea=0.;
  if(kind<1.5){
    float snow=smoothstep(.78,.97,abs(p.y)+.11*b+.07*c+.28*peak);
    vec3 ocean=mix(vec3(.014,.092,.235),vec3(.035,.56,.64),exp(min(0.,h)*27.));
    ocean=seaColor(ocean,-h,b);
    if(styleId>.5)snow*=.16;
    if(styleId<-.5)base=exposedRock(base,peak,b);
    ocean*=1.+.42*a+.19*b+.09*c;
    if(kind<.5){
      base=mix(base,styleId<-.5?vec3(.53,.355,.245):vec3(.42,.39,.33),smoothstep(.32,.54,peak));
      base=mix(base,vec3(.9,.91,.89),smoothstep(.47,.65,peak)*(styleId>.5?.25:1.));
      base=mix(base,vec3(.79,.71,.46),.75*exp(-abs(h)*112.));
    }else{
      ocean=mix(ocean,vec3(.38,.76,.9),.43);
      snow=max(snow,smoothstep(.01,.21,peak));
    }
    base=mix(mix(ocean,base,land),vec3(.78,.88,.95),snow);
    sea=(1.-land)*(1.-snow);
  }else if(kind<2.5){
    float terrace=.5+.5*sin(76.*peak+7.*b);
    base*=.88+.23*terrace+.32*c;
  }else if(kind<3.5){
    float lava=exp(-abs(a+.38*b+.17*c+.08*grit)*88.)*smoothstep(-.23,.14,b);
    emission=vec3(1.,.24,.025)*lava*2.7;
    base*=.78+ridge*.25;
  }else{
    float y=p.y+.072*a+.025*b+.009*c;
    float band=.5+.33*sin(28.*y)+.13*sin(96.*y)+.07*sin(310.*y);
    base=mix(lowland,highland,clamp(band+.3*c,.0,1.));
  }
  // Recover the terrain slope in screen space, independent of zoom.
  vec3 dx=dFdx(-eye),dy=dFdy(-eye);
  float relief=peak*(1.-sea)*.005;
  vec3 slope=normalize(cross(dx+n*dFdx(relief),dy+n*dFdy(relief)));
  float light=mix(day,dot(slope,sunlight),kind>3.5?.04:.46*smoothstep(.0,.42,mu));
  float diffuse=pow(max(0.,light),.69);
  float spec=pow(max(0.,dot(n,normalize(sunlight+v))),72.)*sea;
  vec3 lit=base*(vec3(.056,.085,.15)+vec3(1.16,1.13,1.06)*diffuse)*(1.+.36*grit+.18*c);
  lit+=spec*vec3(.44,.49,.48);
  if(settled>.5&&kind<3.5){
    float cities=smoothstep(.01,.26,a+b)*smoothstep(.09,.27,grit+.45*c);
    emission+=vec3(1.,.59,.18)*cities*land*(.27+.85*exp(-abs(h)*14.))*(1.-smoothstep(-.36,.04,day));
  }
  float angle=time*.008;
  vec3 flow=vec3(mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz,p.y);
  flow+=.12*vec3(a,-a,b);
  vec3 fw=flow*flow;
  fw=fw*fw/dot(fw,fw);
  float swirl=noise3d(flow*.93,fw);
  float warp=noise3d(flow*2.1+swirl*.37,fw);
  float weather=swirl+.74*warp+.46*noise3d(flow*7.+warp*.34,fw)+.22*noise3d(flow*28.+warp*.23,fw);
  float cover=smoothstep(.135,.475,weather)*clouds*(styleId>.5?.54:styleId<-.5?.73:1.);
  lit=mix(lit+emission,vec3(.92,.97,1.)*(.085+pow(max(0.,day+.055),.63)),cover);
  float rim=pow(1.-mu,3.);
  lit+=air*(.036+1.06*rim)*(.14+smoothstep(-.48,.65,day))*density;
  gl_FragColor=vec4(lit,1.);
}`;

export function hubGlobe(planet,field,atlas,sunlight){
  const [lo,hi,tint,kind]=biomes[planet.type]||biomes.Tellurique;
  const terrain=heightTexture(field);
  const uniforms={};
  const values={styleId:surfaceStyle(planet.type),sunlight,atlas,terrain,kind,time:0,lowland:new T.Color(lo),highland:new T.Color(hi),
    air:new T.Color(tint),density:planet.atmos==='Aucune'?.12:1,settled:planet.isWild?0:1,
    clouds:kind===4||planet.atmos==='Aucune'?0:Math.min(.94,planet.clouds*1.6),
    salt:new T.Vector2((planet.seed%727)/727,(planet.seed%857)/857)};
  Object.entries(values).forEach(([k,value])=>{uniforms[k]={value};});
  const geometry=new T.SphereGeometry(1,112,72);
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader:surface,uniforms,extensions:{derivatives:true}});
  const mesh=new T.Mesh(geometry,mat);
  mesh.rotation.z=planet.tilt*Math.PI/180;
  const glow=new T.ShaderMaterial({vertexShader,uniforms,side:T.BackSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,fragmentShader:shared+`
    void main(){
      vec3 n=normalize(normalW);
      float edge=pow(max(0.,-dot(n,normalize(eye))),3.);
      float intensity=.08+smoothstep(-.6,.65,dot(n,sunlight));
      gl_FragColor=vec4(air,edge*intensity*density*.7);
    }`});
  const shell=new T.Mesh(geometry,glow);
  shell.scale.setScalar(1.046);mesh.add(shell);
  return {mesh,update(t){uniforms.time.value=t;},dispose(){terrain.dispose();geometry.dispose();mat.dispose();glow.dispose();}};
}

// Prefer an opening view with several accessible territories and room around the limb.
export function hubView(continents,tilt){
  const axis=new T.Vector3(0,0,1);
  const anchors=(continents||[]).map(c=>new T.Vector3(-c.cx,c.cy,c.cz)
    .normalize().applyAxisAngle(axis,tilt*Math.PI/180));
  let theta=0,phi=Math.PI/2,best=-1;
  for(const pitch of [0,.48,-.48,.96,-.96]){
    for(let i=0;i<24;i++){
      const yaw=i*Math.PI/12;
      const view=new T.Vector3(Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch));
      let score=-.34*Math.abs(pitch);
      for(const anchor of anchors){
        const cosine=view.dot(anchor);
        if(cosine>.49)score+=.4+cosine*cosine*(anchor===anchors[0]?2.1:1.);
      }
      if(score>best){best=score;theta=yaw;phi=Math.PI/2-pitch;}
    }
  }
  const light=new T.Vector3(.58,.47,.74).normalize()
    .applyAxisAngle(axis,Math.PI/2-phi).applyAxisAngle(new T.Vector3(0,1,0),-theta);
  return {theta,phi,light};
}

export function arrangeLabels(points,width,height){
  const placed=[];
  for(const p of points){
    if(!p.visible)continue;
    p.x=Math.max(42,Math.min(width-42,p.x));
    const y=Math.max(23,Math.min(height-23,p.y));
    p.y=y;
    for(const dy of [0,-43,43,-86,86]){
      const next=y+dy;
      if(next<22||next>height-22)continue;
      if(placed.every(other=>Math.abs(p.x-other.x)>82||Math.abs(next-other.y)>41)){
        p.y=next;break;
      }
    }
    placed.push(p);
  }
  return points;
}
