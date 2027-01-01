'use strict';
// Circumference profiles in metres, local forward is -Z.
function profile(parent,mat,rows,wrinkle=0,detail=28,sculpt=null){
 const vertices=[],uv=[],faces=[],cols=detail+1;
 for(let j=0;j<rows.length;j++){
  const [h,w,d=w,offset=0]=rows[j];
  for(let i=0;i<cols;i++){
   const a=tau*(i/detail-.5);
   const ripple=wrinkle*(.6*Math.sin(h*128+1.9*Math.sin(a*2+h*17))+.4*Math.sin(h*197+a*4));
   let x=Math.sin(a)*(w+ripple),z=offset-Math.cos(a)*(d+ripple);
   let u=i/detail,v=j/(rows.length-1);
   if(sculpt)[x,z,u,v]=sculpt(x,h,z,a);
   vertices.push(x,h,z);uv.push(u,v);
   if(j&&i){const k=j*cols+i;faces.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)}
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);geo.computeVertexNormals();
 return mesh(parent,geo,mat,0,0,0)
}
function tubePath(parent,mat,r,points){
 const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 return mesh(parent,new T.TubeGeometry(spline,20,r,7,false),mat,0,0,0)
}
const faceMap=new T.TextureLoader().load(portrait);faceMap.colorSpace=T.SRGBColorSpace;
function pilotHead(parent){
 const skin=new T.MeshStandardMaterial({color:0xb97855,roughness:.79});
 const hair=new T.MeshStandardMaterial({color:0x49332a,roughness:.77,vertexColors:true,side:T.DoubleSide});
 const head=group(parent);
 const rows=[];
 for(let i=0;i<=64;i++){
  const t=i/64;
  const w=.081*Math.sqrt(Math.max(.001,1-(2*t-1)**2))**.72;
  const back=.105*Math.sqrt(Math.max(.001,1-((t-.56)/.56)**2));
  rows.push([.237*t,w,back,.016]);
 }
 const facial=new T.MeshStandardMaterial({map:faceMap,roughness:.84});
 profile(head,facial,rows,0,80,(x,h,z,a)=>{
  const t=h/.237,front=Math.max(0,Math.cos(a));
  const lobe=(u,v,w,d)=>Math.exp(-(((Math.abs(x)-u)/w)**2+((t-v)/d)**2));
  const shape=.032*lobe(0,.37,.014,.072)+.018*lobe(0,.47,.011,.11)
    +.008*lobe(.035,.615,.034,.05)-.009*lobe(.032,.545,.021,.043)
    +.012*lobe(.046,.43,.028,.082)+.016*lobe(0,.23,.041,.105)
    +.029*lobe(0,.094,.038,.105);
  z-=front*shape;
  if(t<.25)z-=.063*(1-t*4);
  if(t>.72){
   const taper=Math.sqrt(1-((t-.72)/.28)**2);
   x*=taper;z=.016+(z-.016)*taper
  }
  const u=.50-x/.255;
  return [x,z,front>0?u:.50-Math.sign(x)*.246,.039+.958*t]
 });
 // Swept locks share one continuous scalp mesh, including the nape.
 const crown=new T.SphereGeometry(1,240,64),pos=crown.attributes.position;
 const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3);
 for(let i=0;i<pos.count;i++){
  const a=Math.atan2(pos.getX(i),-pos.getZ(i)),f=Math.cos(a);
  const u=Math.acos(clamp(pos.getY(i),-1,1))/Math.PI;
  const edge=1.76-.66*f-.07*Math.cos(4*a)+.012*Math.sin(13*a)+.015*Math.sin(47*a);
  const b=u*edge,front=Math.max(0,f);
  const flow=a+.42*Math.cos(b)+.1*Math.sin(3*b+2*a);
  const locks=.52*Math.sin(41*flow+Math.sin(11*a))+.32*Math.sin(73*flow+3)+.16*Math.sin(98*flow);
  const lift=(.013*front*(1-u*u)+locks*.003)*Math.sin(b);
  const r=Math.sin(b)*(1+lift*5);
  pos.setXYZ(i,.094*Math.sin(a)*r-.009*(1-u),.122+.129*Math.cos(b)+lift,.016-.122*f*r);
  const light=.84+.21*locks+.12*Math.sin(102*flow)+.1*Math.cos(b);
  colors.setXYZ(i,light,light,light)
 }
 crown.setAttribute('color',colors);crown.computeVertexNormals();mesh(head,crown,hair,0,0,0);
 const comm=new T.MeshStandardMaterial({color:0x30363b,metalness:.37,roughness:.48});
 tubePath(head,comm,.0025,[[.094,.098,.01],[.094,.072,-.045],[.07,.043,-.092],[.038,.047,-.106]]);
 ball(head,comm,.036,.047,-.106,.013,.006,.007);
 for(const side of [-1,1]){
  ball(head,comm,side*.094,.105,.004,.009,.021,.017);
  ball(head,0xb36a38,side*.102,.105,.004,.002,.013,.01);
  const ear=ball(head,skin,side*.08,.101,.009,.014,.03,.019);ear.rotation.x=.24;
  ball(head,0x854c39,side*.091,.104,.007,.004,.018,.011);
  tubePath(head,0x23252a,.005,[[side*.086,.115,.027],[side*.094,.134,.006],[side*.094,.105,-.011],[side*.061,.065,.063]]);
 }
 return head
}
// Object-local frost stays attached to the face, clothing and articulated limbs.
function frostLayer(root,cloth){
 const amount={value:0},materials=new Set();
 root.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)materials.add(o.material)});
 for(const material of materials){
  if(material.onBeforeCompile!==T.Material.prototype.onBeforeCompile)continue;
  const fabric=material===cloth;
  material.customProgramCacheKey=()=>fabric?'fabric-frost':'frost';
  material.onBeforeCompile=shader=>{
   shader.uniforms.iceAmount=amount;
   shader.vertexShader='varying vec3 localIce;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalIce=position;');
   shader.fragmentShader=`
    varying vec3 localIce;
    uniform float iceAmount;
    float grain(vec3 p){
     p=fract(p*vec3(.1031,.1030,.0973));
     p+=dot(p,p.yzx+33.33);
     return fract((p.x+p.y)*p.z);
    }
    float frostNoise(vec3 p){
     vec3 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);
     return mix(mix(mix(grain(k),grain(k+vec3(1,0,0)),u.x),
      mix(grain(k+vec3(0,1,0)),grain(k+vec3(1,1,0)),u.x),u.y),
      mix(mix(grain(k+vec3(0,0,1)),grain(k+vec3(1,0,1)),u.x),
      mix(grain(k+vec3(0,1,1)),grain(k+vec3(1,1,1)),u.x),u.y),u.z);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 pt=localIce;
    float fine=grain(floor(pt*530.));
    float patchIce=.56*frostNoise(pt*13.)+.29*frostNoise(pt*51.)+.15*fine;
    float ice=smoothstep(.42,.69,patchIce+1.22*(iceAmount-.5));
    ${fabric?'diffuseColor.rgb*=.87+.13*fine+.06*sin(pt.y*1180.)*sin(pt.x*1220.);':''}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.79,.96)*(.49+.51*fine),ice*.91);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.15+.26*fine,ice);
   `).replace('#include <opaque_fragment>',`
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
    outgoingLight+=ice*vec3(.38,.72,1.)*(.13+.48*edge+.41*smoothstep(.91,1.,fine));
    #include <opaque_fragment>`);
  };
 }
 const bits=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0xb6edff,roughness:.16,emissive:0x274159}),48);
 bits.frustumCulled=false;bits.visible=false;root.add(bits);
 const dummy=new T.Object3D();
 let start=-1,scale=0;
 function shed(ice){
  if(ice<.03)return;
  scale=ice;start=flight.clock;
 }
 function shards(t){
  const age=t-start;
  bits.visible=age>=0&&age<.52&&amount.value>.002;
  if(!bits.visible)return;
  bits.count=Math.ceil(48*scale);
  for(let i=0;i<bits.count;i++){
   const angle=i*2.4,r=.14+age*(.48+(i%7)*.14);
   dummy.position.set(Math.sin(angle)*r,.24+(i*17%47)*.032-age*(.4+i%4*.32),Math.cos(angle)*r);
   dummy.rotation.set(i+age*7,age*11,angle);
   const size=(1-age/.52)*(.008+.003*(i%4));
   dummy.scale.set(size,.45*size,1.9*size);dummy.updateMatrix();bits.setMatrixAt(i,dummy.matrix);
  }
  bits.instanceMatrix.needsUpdate=true;
 }
 return {amount,shed,shards,freeze(value){amount.value=value;if(value===0){bits.visible=false;start=-1}}}
}
// Fine woven relief shared by both the printed suit and the wearable shell.
function fabricMap(){
 const size=128,data=new Uint8Array(size*size);
 for(let i=0;i<data.length;i++){
  const u=(i%size)*Math.PI/4,v=Math.floor(i/size)*Math.PI/4;
  data[i]=128+45*Math.cos(2*u)+45*Math.cos(2*v)+30*Math.sin(u)*Math.sin(v);
 }
 const map=new T.DataTexture(data,size,size,T.RedFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(6,4);
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;return map
}
const weave=fabricMap();
function astronaut(parent){
 const g=group(parent),hips=group(g,0,.94,0),spine=group(hips,0,.055),joints=[];
 const cloth=new T.MeshStandardMaterial({color:0x586371,roughness:.94,bumpMap:weave,bumpScale:.0012});
 const rubber=new T.MeshStandardMaterial({color:0x22252c,roughness:.74});
 const alloy=new T.MeshStandardMaterial({color:0xa4a8aa,metalness:.45,roughness:.36});
 const trim=new T.MeshStandardMaterial({color:0xe75a20,roughness:.68});
 const shell=new T.MeshStandardMaterial({color:0xe0ded2,roughness:.5});
 const sleeve=(p,rows)=>{
  const dense=[];
  for(let i=1;i<rows.length;i++){
   const prev=rows[i-1],next=rows[i],n=Math.ceil((next[0]-prev[0])/.008);
   for(let j=0;j<n;j++)dense.push(prev.map((x,k)=>x+(next[k]-x)*j/n))
  }
  dense.push(rows.at(-1));return profile(p,cloth,dense,.0036)
 };
 const band=(p,mat,h,r,len,d=r)=>profile(p,mat,[[h-len/2,r,d],[h+len/2,r,d]]);
 sleeve(spine,[[-.055,.16,.12],[.08,.154,.109],[.19,.168,.113],[.31,.203,.135],[.402,.212,.12],[.456,.173,.089],[.495,.072,.077]]);
 sleeve(hips,[[-.112,.086,.084],[-.068,.173,.131],[.052,.172,.12],[.09,.152,.108]]);
 band(hips,rubber,.068,.174,.064,.13);
 box(hips,alloy,0,.069,-.132,.083,.05,.014);
 const neck=group(spine,0,.51,-.015);
 ball(neck,0xb67c5c,0,-.013,.018,.065,.09,.068);
 const head=pilotHead(neck);
 // Flight harness, bio-monitor and cooling lines stowed under the pressure shell.
 const liner=group(spine);
 for(const side of [-1,1]){
  tubePath(liner,alloy,.004,[[side*.075,.453,.085],[side*.091,.37,.123],[side*.082,.22,.11],[side*.059,.07,.111]]);
  tubePath(liner,trim,.006,[[side*.15,.41,.069],[side*.113,.35,.12],[side*.107,.16,.098],[side*.11,.068,.084]]);
  box(liner,rubber,side*.107,.12,.112,.046,.078,.024);
  box(liner,alloy,side*.107,.13,.129,.034,.027,.009);
  for(let i=0;i<3;i++)box(liner,trim,side*.107,.109-.008*i,.128,.021,.003,.006);
 }
 tubePath(liner,rubber,.008,[[0,.46,-.09],[0,.32,-.138],[0,.18,-.116],[0,.04,-.118]]);
 box(liner,rubber,0,.33,.138,.134,.155,.029);
 box(liner,alloy,0,.335,.154,.113,.121,.009);
 box(liner,rubber,0,.345,.16,.099,.075,.007);
 for(let i=0;i<6;i++)box(liner,i===5?trim:cyan,.014*i-.035,.342,.165,.009,.018+.022*Math.sin(i)**2,.004,false);
 for(let i=0;i<4;i++)box(liner,rubber,0,.28-.022*i,.122,.102,.017,.024);
 box(liner,alloy,.071,.32,-.143,.09,.062,.015);
 box(liner,trim,.071,.335,-.153,.076,.012,.006);
 for(let i=0;i<4;i++)box(liner,rubber,.045+.017*i,.309,-.153,.011,.014,.006);
 band(spine,rubber,.476,.102,.057,.105);
 const kit=group(spine);
 const helmet=group(kit,0,.646,-.012);
 ball(helmet,shell,0,0,.008,.168,.179,.172);
 ball(helmet,rubber,0,.002,-.05,.166,.152,.166);
 const visor=ball(helmet,0xb16824,0,.003,-.059,.161,.143,.165);
 visor.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float rim=smoothstep(.02,.045,r.y+.045*sin(r.x*19.)+.015*sin(r.x*52.));
   vec3 sand=vec3(.85,.38,.07)*(.35+.06*sin(22.*r.y+sin(r.x*23.))+.035*sin(92.*r.y));
   outgoingLight=mix(sand,vec3(.038,.019,.008),rim)+vec3(1.,.52,.1)*pow(max(0.,dot(r,normalize(vec3(.4,.24,1.)))),48.)+outgoingLight*.17;
   #include <opaque_fragment>`);
 };
 for(const v of [.46,.49])band(kit,alloy,v,.165,.025,.157);
 const pack=group(kit,0,.224,.222);
 box(pack,shell,0,0,0,.32,.49,.18);
 box(pack,rubber,0,.023,.099,.28,.32,.022);
 box(pack,trim,0,.198,.101,.302,.058,.02);
 for(let i=0;i<7;i++)box(pack,alloy,0,.12-i*.021,.115,.215,.008,.009);
 box(pack,cyan,0,-.085,.115,.134,.016,.009,false);
 for(const s of [-1,1]){
  const leg=group(hips,s*.091,0),knee=group(leg,0,-.433),foot=group(knee,0,-.419);
  const arm=group(spine,s*.216,.403),elbow=group(arm,0,-.299),hand=group(elbow,0,-.257);
  joints.push({s,leg,knee,foot,arm,elbow,hand});
  sleeve(leg,[[-.46,.061,.061],[-.382,.069,.077],[-.235,.081,.088],[-.095,.092,.11],[.014,.085,.092]]);
  ball(knee,rubber,0,0,0,.072,.08,.08);
  sleeve(knee,[[-.407,.053,.061],[-.323,.058,.061],[-.178,.073,.085],[-.084,.07,.075],[.016,.063,.071]]);
  ball(knee,cloth,0,-.006,-.047,.062,.086,.046);
  band(knee,trim,-.283,.068,.029,.071);
  band(knee,rubber,-.349,.066,.048,.075);
  profile(foot,rubber,[[-.09,.062,.138,-.055],[-.064,.067,.145,-.055],[-.023,.065,.137,-.055],[.014,.064,.099,-.019],[.091,.064,.073,0]]);
  profile(foot,alloy,[[-.062,.068,.146,-.055],[-.054,.068,.146,-.055]]);
  box(leg,cloth,s*.078,-.186,.01,.05,.145,.12);
  box(leg,rubber,s*.104,-.158,.01,.008,.022,.111);
  ball(arm,cloth,0,0,0,.078,.078,.089);
  sleeve(arm,[[-.307,.049,.053],[-.193,.061,.064],[-.087,.072,.077],[.004,.073,.079],[.055,.05,.057]]);
  band(arm,trim,-.087,.075,.052,.082);
  band(arm,alloy,-.126,.074,.009,.076);
  ball(elbow,rubber,0,0,0,.054,.062,.058);
  sleeve(elbow,[[-.252,.039,.043],[-.164,.051,.056],[-.068,.059,.067],[.018,.048,.048]]);
  band(elbow,rubber,-.231,.05,.054,.052);
  band(elbow,trim,-.207,.051,.013,.055);
  ball(hand,rubber,0,-.041,0,.035,.063,.049);
  for(let i=0;i<4;i++)ball(hand,rubber,-s*.01,-.103+.005*Math.abs(i-1),.023*i-.034,.015,.04,.013).rotation.z=-s*.42;
  ball(hand,rubber,-s*.024,-.042,-.041,.019,.04,.017).rotation.x=.47;
  // Harness, buckles and helmet plumbing.
  tubePath(spine,rubber,.025,[[s*.116,.044,.091],[s*.14,.31,.11],[s*.142,.449,.076],[s*.138,.469,-.048],[s*.118,.334,-.112],[s*.125,.039,-.085]]);
  for(const z of [-1,1]){
   box(spine,alloy,s*.137,.317,z*.126,.055,.054,.012);
   box(spine,rubber,s*.137,.317,z*.134,.038,.029,.008);
  }
  ball(helmet,alloy,s*.161,0,0,.025,.073,.073);
  ball(helmet,trim,s*.179,0,0,.011,.055,.055);
  tubePath(kit,rubber,.018,[[s*.145,.579,.06],[s*.192,.433,.167],[s*.176,.148,.215],[s*.14,.11,.195]]);
  box(pack,alloy,s*.138,0,.113,.012,.448,.01);
 }

 // The removable pressure garment follows each segment of the skeleton.
 const seals=[];
 const sealAt=parent=>{const p=group(parent);seals.push(p);return p};
 const quilt=new T.MeshStandardMaterial({color:0xe6e1d3,roughness:.88,bumpMap:weave,bumpScale:.0016});
 const gasket=new T.MeshStandardMaterial({color:0x505054,roughness:.85});
 const port=(p,x,y,z,r,material)=>{
  const o=mesh(p,new T.CylinderGeometry(r,r,.017,16),material,x,y,z);
  o.rotation.x=Math.PI/2;
 };
 // Rear service hatch, high-pressure bottles and flexible return lines.
 box(pack,gasket,0,-.183,.101,.262,.111,.022);
 box(pack,quilt,0,-.18,.117,.24,.084,.022);
 box(pack,trim,0,-.185,.131,.15,.014,.006);
 box(pack,rubber,0,.259,0,.236,.028,.14);
 tubePath(pack,alloy,.009,[[-.097,.24,.08],[-.086,.283,.08],[.086,.283,.08],[.097,.24,.08]]);
 for(const s of [-1,1]){
  const cylinder=group(pack,s*.161,-.005,.044);
  profile(cylinder,alloy,[[-.206,.012],[-.189,.036],[-.16,.045],[.132,.045],[.16,.033],[.174,.015]]);
  for(const yy of [-.118,.088])band(cylinder,rubber,yy,.047,.021);
  band(cylinder,trim,.042,.046,.026);
  band(cylinder,alloy,.189,.016,.034);
  tubePath(kit,gasket,.018,[[s*.16,.033,.266],[s*.183,-.005,.215],[s*.205,.036,.088],[s*.187,.134,-.052],[s*.118,.167,-.154]]);
  port(kit,s*.118,.167,-.16,.032,alloy);
  port(kit,s*.118,.167,-.174,.022,s>0?trim:rubber);
  const lamp=group(helmet,s*.139,.094,-.095);
  box(lamp,rubber,0,0,0,.055,.048,.083);
  port(lamp,0,0,-.045,.022,alloy);
  ball(lamp,0xd1e8ff,0,0,-.055,.016,.016,.006,false);
  tubePath(helmet,quilt,.009,[[s*.152,-.045,.062],[s*.115,.045,.128],[s*.073,.14,.088],[s*.049,.167,-.054],[s*.087,.124,-.141]]);
  for(const yy of [-.21,.2])port(pack,s*.132,yy,.124,.007,rubber);
 }
 // Chest-mounted controls, recessed display, and tactile switches.
 box(kit,shell,0,.321,-.145,.219,.153,.083);
 box(kit,rubber,0,.343,-.189,.176,.066,.013);
 box(kit,cyan,-.029,.342,-.198,.091,.014,.005,false);
 for(let i=-1;i<=1;i++)port(kit,i*.06,.278,-.192,.016,i===1?trim:gasket);
 for(const {s,arm,elbow,hand,leg,knee,foot} of joints){
  const upper=sealAt(arm),wrist=sealAt(elbow),glove=sealAt(hand);
  const thigh=sealAt(leg),shin=sealAt(knee),boot=sealAt(foot);
  ball(upper,quilt,0,.001,0,.094,.1,.104);
  band(upper,gasket,-.14,.079,.023,.082);
  band(upper,shell,-.159,.078,.012,.08);
  for(let i=0;i<5;i++){
   const k=i*.013;
   band(wrist,gasket,-.008-k,.061,.008,.066);
   band(shin,gasket,-.022-k,.077,.009,.088);
  }
  band(wrist,alloy,-.229,.057,.032,.06);
  band(wrist,trim,-.25,.056,.011,.058);
  ball(glove,quilt,0,-.048,0,.041,.067,.053);
  box(glove,alloy,s*.036,-.055,0,.012,.05,.058);
  box(thigh,quilt,s*.08,-.225,.042,.066,.159,.128);
  box(thigh,gasket,s*.086,-.191,.11,.053,.019,.008);
  band(thigh,rubber,-.349,.078,.023,.087);
  ball(shin,shell,0,-.048,-.068,.068,.098,.049);
  band(shin,quilt,-.19,.079,.165,.09);
  band(shin,alloy,-.32,.072,.028,.082);
  profile(boot,quilt,[[-.049,.073,.15,-.052],[.005,.072,.145,-.05],[.048,.071,.104,-.023],[.108,.068,.079]]);
  box(boot,gasket,0,-.026,.082,.119,.06,.035);
  for(let i=0;i<6;i++)box(boot,rubber,0,-.091,.066-i*.047,.128,.012,.021);
 }
 // Pressure seams, zipper, utility pockets and harness locks.
 tubePath(spine,rubber,.006,[[0,.07,-.113],[0,.225,-.12],[0,.33,-.139],[0,.447,-.101]]);
 box(spine,alloy,0,.38,-.131,.013,.036,.009);
 for(const s of [-1,1]){
  const pocket=group(spine,.072*s,.286,-.127);
  pocket.rotation.y=-s*.18;
  box(pocket,cloth,0,0,0,.096,.106,.017);
  box(pocket,rubber,0,.038,-.01,.094,.014,.006);
  box(pocket,alloy,0,.037,-.014,.016,.018,.006);
  tubePath(spine,alloy,.0025,[[s*.127,.08,.08],[s*.145,.29,.098],[s*.135,.442,.077]]);
  box(hips,rubber,s*.15,.058,.06,.062,.083,.061);
  box(hips,alloy,s*.15,.058,.093,.028,.032,.006);
 }
 box(spine,trim,0,.27,.139,.174,.044,.009);
 function equip(sealed){
  for(const p of seals)p.visible=!!sealed;
  kit.visible=!!sealed;head.visible=liner.visible=!sealed;
  cloth.color.setHex(sealed?0xd4d3ca:0x586371);
  for(const l of joints){
   l.arm.scale.set(sealed?1.19:1,1,sealed?1.19:1);
   l.leg.scale.set(sealed?1.07:1,1,sealed?1.12:1)
  }
 }
 const frost=frostLayer(g,cloth);
 let phase=0,stride=0,jump=0,landing=0,wasAir=false;
 function resetGait(){phase=stride=jump=landing=0;wasAir=false}
 function pose(t,dt,speed,airborne,flightMode=false,thrust=0,recoil=0,bank=0){
  const mix=T.MathUtils.lerp;
  if(flightMode)resetGait();
  const pace=clamp(speed/9,0,1);
  stride+=(Math.sqrt(pace)-stride)*(1-Math.exp(-dt*15));
  jump+=((airborne&&!flightMode?1:0)-jump)*(1-Math.exp(-dt*17));
  if(wasAir&&!airborne)landing=1;
  wasAir=airborne&&!flightMode;
  const absorb=4*landing*(1-landing);
  landing*=Math.exp(-dt*9);
  const old=phase;
  phase+=dt*(6.8+5.1*pace)*Math.min(1,speed/2)*(1-.9*jump);
  const swing=Math.sin(phase),lift=Math.cos(phase),weight=stride*(1-jump);
  const contact=Math.floor((phase-1.08)/Math.PI);
  const stepped=!airborne&&speed>1&&contact!==Math.floor((old-1.08)/Math.PI);
  const breath=flightMode?0:.004*Math.sin(2.6*t)*(1-stride);
  hips.position.y=.94+weight*(.062*swing*swing-.041)-.078*absorb+breath;
  hips.position.x=.024*weight*lift;
  hips.rotation.y=.095*swing*weight;
  hips.rotation.z=.034*weight*lift+.046*bank;
  spine.rotation.set(-.19*stride-.07*thrust-.12*absorb,-.24*swing*weight,.105*bank-.055*weight*lift);
  neck.rotation.set(.13*stride+.035*Math.sin(t*3),.12*Math.sin(t*1.6)+.13*swing*weight+.22*bank,-.07*bank);
  if(flightMode){
   spine.rotation.x-=.6*recoil;
   neck.rotation.x+=.9*recoil;
  }
  for(const {s,leg,knee,foot,arm,elbow,hand} of joints){
   const f=s*swing*weight;
   // Solve the thigh and shin against the ankle's rolling path.
   const recovery=Math.max(0,s*lift);
   const reach=.45*f, rise=weight*(.29*recovery*recovery+.068*swing*swing);
   const drop=hips.position.y-.092-rise-s*hips.rotation.z*.091;
   const length=clamp(Math.hypot(reach,drop),.20,.851);
   const bend=Math.acos(clamp((length*length-.433**2-.419**2)/(2*.433*.419),-1,1));
   const thigh=Math.atan2(reach,drop)+Math.atan2(.419*Math.sin(bend),.433+.419*Math.cos(bend));
   leg.rotation.x=flightMode?.41+.19*s*Math.sin(t*2):mix(thigh,.53+s*.29,jump);
   leg.rotation.z=s*(flightMode?.18:.025)-hips.rotation.z*.65;
   knee.rotation.x=flightMode?-.65-.17*s*Math.sin(t*2):mix(-bend,-1.04+s*.09,jump);
   foot.rotation.x=flightMode?-.26:mix(bend-thigh-.55*weight*recovery+.13*f,-.12,jump);
   const drive=s*Math.sin(phase-.22)*weight;
   arm.rotation.set(flightMode?.48-.12*thrust:-.17-.67*drive+.15*jump,0,s*(flightMode?.29:.13+stride*.07+.21*jump));
   elbow.rotation.x=flightMode?1.03:.31+stride*.87-.2*drive+.14*jump;
   hand.rotation.x=-.11-.09*drive;
   if(flightMode){
    leg.rotation.x-=recoil*.9;
    knee.rotation.x+=recoil*1.35;
    arm.rotation.z+=s*recoil*.7;
    arm.rotation.x-=recoil*1.12;
    elbow.rotation.x-=.8*recoil;
    const frozen=frost.amount.value;
    leg.rotation.x=T.MathUtils.lerp(leg.rotation.x,.08,frozen);
    knee.rotation.x=T.MathUtils.lerp(knee.rotation.x,-.14,frozen);
    arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,.07,frozen);
    elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,.18,frozen);
    arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*.14,frozen);
   }
  }
  if(flightMode){
   const freedom=1-frost.amount.value;
   neck.rotation.set(neck.rotation.x*freedom,neck.rotation.y*freedom,neck.rotation.z*freedom);
  }
  return stepped?(contact%2?-1:1):0
 }
 equip(true);pose(0,0,0,false);
 function brace(weight){
  hips.position.y-=.14*weight;
  spine.rotation.x-=.4*weight;
  neck.rotation.x+=.2*weight;
  for(const {leg,knee,arm,s} of joints){
   leg.rotation.x+=.5*weight;knee.rotation.x-=1.01*weight;
   arm.rotation.z+=s*.42*weight;
  }
 }
 return {g,equip,pose,resetGait,brace,...frost}
}
