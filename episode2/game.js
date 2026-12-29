'use strict';
const $=id=>document.getElementById(id), T=THREE;
const keys=new Set(), clamp=(v,a,b)=>Math.max(a,Math.min(v,b)), tau=Math.PI*2;
let renderer,scene,cam,pilot,rig,jet,earth,shadow,ring,sites,rocks,impacts,particles;
let state='menu',stage=0,x,z,y,vy,time,air,scan,shake,hit,lastStep,notice,elapsed;
let sound=true,audio;
function tone(freq,duration=.12,end=freq,gain=.06,type='sine'){
 if(!sound||!audio)return;
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 o.type=type;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.value=gain;g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g).connect(audio.destination);o.start();o.stop(t+duration);
}
function dialog(label,title,message,button,action,back=true){
 freeMouse();
 $('veil').hidden=false;$('tag').textContent=label;$('heading').textContent=title;
 $('copy').innerHTML=message;$('ok').textContent=button;$('back').hidden=!back;
 $('ok').onclick=()=>{$('veil').hidden=true;action()};
}
$('sound').onclick=()=>{
 sound=!sound;$('waves').setAttribute('d',sound?'M16 8Q20 12 16 16M19 5Q26 12 19 19':'M16 9L22 15M22 9L16 15');
 if(!audio)audio=new AudioContext();audio.resume();tone(520);
};
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('help').onclick=()=>dialog('Пиркс / 02','Управление',
 '<b>Спуск · Пробел или клик</b> — один тормозной импульс. WASD или мышь задают направление. В центре экрана тяга вертикальна. Голубая точка показывает тягу, оранжевая — пилота, линия — снос. Гаси снос встречным импульсом. Держи стрелку в голубой зоне. У тебя 36 импульсов и 32 секунды. На высоте 2 м модуль отделится. К этому моменту снизь скорость до '+releaseLabel+' м/с. Предел при касании — '+touchLabel+' м/с.<br><br><b>WASD или стрелки</b> — движение<br><b>Shift</b> — спринт &nbsp; · &nbsp; <b>Пробел</b> — прыжок<br><b>E</b> — удерживать при сканировании<br><b>F</b> — удерживать у буровой у маяка с полостью<br><b>После бурения</b> — встань в зелёный круг любой станции O₂ для автоматической выдачи двух баллонов. До бурения их можно взять там же клавишей E. Удерживай E у подъёмника, затем у клапана внизу.<br><b>Q</b> — маршрут к ближайшей станции O₂ и обратно. В зелёном круге баллон наполняется автоматически.<br><b>Мышь</b> — обзор, в полёте удерживай ПКМ. На земле клик закрепляет курсор, R возвращает вид по маршруту.<br><b>Esc</b> — пауза<br><br>После посадки у тебя 13 секунд до потери сознания. Беги к оранжевому ромбу, перепрыгивай валуны и уходи из красных кругов. Принтер и ящики срабатывают при приближении.','ПОНЯТНО',()=>{},false);
function menu(){
 resetVision();state='menu';keys.clear();$('menu').hidden=false;$('veil').hidden=$('hud').hidden=$('pause').hidden=true;
}
$('back').onclick=menu;
function pauseGame(){
 if(!['drop','play'].includes(state))return;
 const prev=state;state='pause';keys.clear();
 dialog('Связь приостановлена','Пауза',prev==='drop'?'WASD / мышь — направление. Пробел или клик — импульс. Верни мышь в центр для вертикальной тяги. Держи стрелку в голубой зоне. Сброс на 2 м · Касание до '+touchLabel+' м/с.':'WASD — движение · Shift — спринт<br>Пробел — прыжок · E — сканирование<br>Q — путь к O₂ · F — бурение<br>Мышь — обзор · R — вернуть камеру','ПРОДОЛЖИТЬ',()=>state=prev);
}
$('pause').onclick=pauseGame;
window.onblur=pauseGame;
window.onkeydown=e=>{
 if(e.code==='Escape'&&!e.repeat){if(state==='pause')$('ok').click();else pauseGame();return}
 if(state==='play'||state==='drop'){
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)brake();if(state==='play'&&stage!==10&&!e.repeat&&y===0){vy=5.1;tone(115,.22,46)}}
  if(state==='play'&&!e.repeat&&e.code==='KeyQ'&&stage&&stage<8&&!atPump){
   route=!route;say(route?'Войди в зелёный круг O₂ · Автозаправка':'Маршрут к заданию',2);
  }
  if(e.code==='KeyR'){resetLook();flight.mx=flight.mz=0;}
  keys.add(e.code);
  if(e.code==='KeyE'&&!e.repeat&&state==='play'&&stage>0&&stage<=8)pump();
 }
 if(e.code==='Enter'&&state==='dead'){$('ok').click();e.preventDefault()}
};
window.onkeyup=e=>keys.delete(e.code);
let seed=1972;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const pits=[[-7,25,5],[6,53,6],[-11,92,9],[7,124,10],[-5,158,7],[12,194,8],[-14,224,6],[9,259,10],[-5,305,16]];
function ground(a,b){
 let h=.48*Math.sin(a*.21+b*.12)+.32*Math.cos(b*.33)+.09*Math.sin(a*.8-b*.63);
 const pit=Math.hypot(a+19,b-305);
 if(pit<12)h-=16*clamp((12-pit)/1.8,0,1);
 for(const [u,v,r] of pits){
  const q=Math.hypot(a-u,b-v)/r;
  if(q<1.4)h+=r*(.09*Math.exp(-((q-1)**2)*42)-.31*Math.max(0,1-q*q));
 }
 const m=Math.max(0,Math.abs(a)-24+6*Math.sin(b*.069),b-310,-b-20);
 return h+Math.min(1,m/38)*(10+4*Math.sin(a*.13+b*.08)+1.5*Math.sin(a*.31-b*.13)+.7*Math.cos(a*.5+b*.39));
}
const boxGeo=new T.BoxGeometry(),ballGeo=new T.SphereGeometry(1,24,16);
function mesh(parent,geo,color,a,b,c,w=1,h=1,d=1,lit=true){
 const obj=new T.Mesh(geo,color.isMaterial?color:lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color}));
 obj.position.set(a,b,c);obj.scale.set(w,h,d);obj.castShadow=lit;obj.receiveShadow=lit;parent.add(obj);return obj
}
const box=(p,...args)=>mesh(p,boxGeo,...args),ball=(p,...args)=>mesh(p,ballGeo,...args);
function group(parent,a=0,b=0,c=0){
 const g=new T.Group();g.position.set(a,b,c);parent.add(g);return g
}
const white=0xe6e4df,dark=0x20232b,orange=0xff5214,cyan=0x44faff;
function hoop(parent,r,color){
 const o=mesh(parent,new T.RingGeometry(r-.09,r,72),color,0,.06,0,1,1,1,false);
 o.rotation.x=-Math.PI/2;o.material.side=T.DoubleSide;return o
}
function glow(parent,color,size,opacity=1){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
 for(const [r,a] of [[0,1],[.08,.82],[.23,.32],[.55,.09],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
 c.fillStyle=g;c.fillRect(0,0,128,128);
 const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
 sprite.scale.setScalar(size);parent.add(sprite);return sprite
}
let flare,dust,sky;
function landscape(){
 const heightAt=lunarSurface();
 flare=group(scene);glow(flare,0xffbb78,170,.55);glow(flare,0xffecbf,46);
 glow(flare,0xffc692,80,.72).scale.set(155,2,1);
 ball(flare,0xffffff,0,0,0,3.8,3.8,3.8,false).material.fog=false;
 dust=glow(scene,0xded7c7,11,.4);

 const stone=new T.DodecahedronGeometry(1,0),dummy=new T.Object3D();
 const gravel=new T.InstancedMesh(stone,new T.MeshStandardMaterial({flatShading:true}),6800);
 for(let i=0;i<gravel.count;i++){
  const a=(rand()-.5)*(i%2?108:340),b=rand()*534-117;
  const edge=clamp((Math.abs(a)-21)/22,0,1);
  const r=(.33+edge*(1.5+Math.sin(.1*a+.07*b)))*rand()**3+.035;
  dummy.position.set(a,heightAt(a,-b)-r*.14,-b);dummy.rotation.set(rand(),rand()*6,rand());dummy.scale.set(r*1.3,r*.72,r);
  dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix);gravel.setColorAt(i,new T.Color(0x85848a).multiplyScalar(rand()+.18));
 }
 scene.add(gravel);
 rocks=[[0,17,2.1],[-2,40,2],[1,62,2.3],[5,65,1.9]];
 for(let i=0;i<84;i++){
  let a=rand()*42-21,b=rand()*279+4;
  if((b<81&&Math.abs(a)<6)||sites.concat(depots).some(s=>Math.hypot(a-s.a,b-s.b)<5))continue;
  rocks.push([a,b,rand()*1.7+.65]);
 }
 for(const [a,b,r] of rocks){
  const o=mesh(scene,stone,0x585761,a,ground(a,b)-.2,-b,r,r*.75,r);
  o.rotation.y=rand()*6;
 }
 const stars=new T.BufferGeometry(),pts=[];
 for(let i=0;i<5800;i++){
  const v=new T.Vector3(rand()-.5,rand()*.65,rand()-.5).normalize().multiplyScalar(440);pts.push(...v.toArray());
 }
 stars.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 sky=group(scene);sky.scale.setScalar(6000);
 sky.add(new T.Points(stars,new T.PointsMaterial({color:0xcedfff,size:4080,fog:false})));
 // Same Blue Marble map as the first episode, embedded for file:// play.
 const globe=new T.TextureLoader().load(earthMap);globe.colorSpace=T.SRGBColorSpace;
 const ocean=new T.MeshBasicMaterial({map:globe,fog:false});
 ocean.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 globeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n globeNormal=mat3(modelMatrix)*normal;');
  shader.fragmentShader=`varying vec3 globeNormal;
   float randomCloud(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float weather(vec3 p){
    vec3 n=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(mix(randomCloud(n),randomCloud(n+vec3(1,0,0)),u.x),
      mix(randomCloud(n+vec3(0,1,0)),randomCloud(n+vec3(1,1,0)),u.x),u.y),
      mix(mix(randomCloud(n+vec3(0,0,1)),randomCloud(n+vec3(1,0,1)),u.x),
      mix(randomCloud(n+vec3(0,1,1)),randomCloud(n+vec3(1,1,1)),u.x),u.y),u.z);
   }
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 N=normalize(globeNormal);
   float sun=dot(N,normalize(vec3(.86,.43,.46)));
   float rim=1.-clamp(dot(N,normalize(vec3(.33,-.18,1.))),0.,1.);
   vec3 p=N*vec3(7.,15.,7.);
   p.y+=2.6*weather(N*5.)+.72*weather(N*17.);
   float fog=.47*weather(p)+.28*weather(p*2.7)+.16*weather(p*5.2)+.09*weather(p*13.);
   outgoingLight=mix(outgoingLight,vec3(.78,.87,1.),smoothstep(.48,.72,fog)*.87);
   outgoingLight=outgoingLight*(.018+1.65*smoothstep(-.09,.57,sun))
    +vec3(.11,.42,.91)*pow(rim,2.8)*smoothstep(-.29,.34,sun);
   #include <opaque_fragment>`);
 };
 earth=mesh(sky,new T.SphereGeometry(25,112,72),ocean,-86,43,-230,1,1,1,false);
 earth.rotation.z=.31;
 sky.add(flare);flare.position.set(129,48,-225);
}
function setup(){
 renderer=new T.WebGLRenderer({antialias:true});document.body.prepend(renderer.domElement);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene=new T.Scene();scene.background=new T.Color(0x02040a);
 cam=new T.PerspectiveCamera(63,1,.12,3200000);
 window.onresize=()=>{
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(innerWidth,innerHeight)
 };window.onresize();
 scene.add(new T.HemisphereLight(0xc3d7ff,0xbaaba0,.83));
 const fill=new T.DirectionalLight(0xc0d9ff,.55);fill.position.set(-5,4,7);scene.add(fill);
 shadow=new T.DirectionalLight(0xfff0d7,3.8);shadow.castShadow=true;
 Object.assign(shadow.shadow.camera,{left:-36,right:36,top:36,bottom:-36,far:155});
 shadow.shadow.mapSize.set(2048,2048);shadow.shadow.normalBias=.035;scene.add(shadow,shadow.target);
 sites=[[0,83,'3D-скафандр'],[-13,110,'Антенна'],[14,146,'Элемент питания'],[-10,180,'Блок радара'],[11,215,'Профиль A'],[-12,249,'Профиль B'],[0,287,'Профиль C']].map(([a,b,name],i)=>{
  const g=group(scene,a,ground(a,b),-b),color=i<4?orange:cyan;
  hoop(g,2.6,color);box(g,dark,0,.15,0,2.5,.35,1.7);
  if(!i){
   const suit=astronaut(g);suit.g.position.y=.35;suit.g.rotation.y=Math.PI;
   for(const side of [-1,1]){
    box(g,white,side*1.14,1.6,0,.24,3,.6);box(g,orange,side*1.14,1.6,.32,.12,2.8,.05,false);
   }
   box(g,white,0,3,0,2.6,.28,.7);
  }else if(i<4){
   box(g,orange,0,.6,0,1.45,.78,1);box(g,white,0,1,0,1.55,.12,1.08);
   for(const s of [-1,1])box(g,dark,s*.48,.69,0,.14,.82,1.1);
  }else{
   box(g,white,0,1,0,.17,2,.17);ball(g,cyan,0,2,0,.22,.22,.22,false);fitBeacon(g,'ABC'[i-4]);
  }
  return {a,b,name,g};
 });
 buildEquipment();landscape();
 rig=astronaut(scene);pilot=rig.g;buildCave();
 jet=group(pilot,0,.03,-.05);jet.scale.set(.77,.96,.89);
 for(const s of [-1,1]){
  const plume=glow(jet,0xff7c21,2.7);plume.position.set(s*.58,.28,.22);
  const tank=group(jet,s*.58,0,.22);
  const metal=new T.MeshStandardMaterial({color:0x9ca5b0,roughness:.36,metalness:.42});
  const cylinder=(top,bottom,h,at,mat)=>mesh(tank,new T.CylinderGeometry(top,bottom,h,24),mat,0,at,0);
  cylinder(.192,.192,1.06,1.13,white);
  ball(tank,metal,0,1.66,0,.192,.15,.192);
  cylinder(.15,.23,.22,.46,metal);
  cylinder(.233,.233,.035,.35,dark);
  cylinder(.19,.132,.11,.58,dark);
  for(const a of [.68,.73,1.36,1.63])cylinder(.203,.203,.044,a,metal);
  cylinder(.197,.197,.16,1.51,orange);
  for(let j=0;j<6;j++)cylinder(.199,.199,.012,.82+.03*j,dark);
  box(tank,dark,.14*s,1.14,.135,.043,.9,.042);
  box(tank,white,0,1.16,.192,.125,.24,.02);
  for(let j=0;j<4;j++)box(tank,dark,0,1.12+j*.026,.205,.104,.012,.01);
  for(const [r,len,tint] of [[.19,2.4,0xff9831],[.145,1.36,0xfff4b8],[.11,.8,0xffffff]]){
   const flame=mesh(jet,new T.CylinderGeometry(r,.003,1,18),tint,s*.58,0,.22,1,1,1,false);
   flame.userData.flame=len;flame.material.transparent=true;flame.material.opacity=.8;
   flame.material.blending=T.AdditiveBlending;flame.material.depthWrite=false;
  }
 }
 for(const v of [.88,1.41])box(jet,0x444854,0,v,.28,1.19,.084,.12);
 box(jet,0x34383b,0,1.16,.31,.52,.73,.26);
 box(jet,0xd1cdc0,0,1.16,.45,.46,.59,.056);
 box(jet,orange,0,1.38,.483,.46,.1,.014);
 for(let i=0;i<6;i++)box(jet,dark,0,1.08+i*.033,.49,.32,.018,.012);
 box(jet,cyan,0,.95,.49,.21,.03,.01,false);
 jet.add(new T.PointLight(0xff7522,45,10));
 buildOrbit();ring=hoop(scene,1,cyan);ring.visible=false;
 particles=Array.from({length:220},()=>({o:box(scene,0xaaa6a0,0,0,0,.09,.09,.09,false),life:0}));
 impacts=Array.from({length:4},()=>({o:hoop(scene,3.3,0xff3215),m:ball(scene,0xffb358,0,0,0,.32,1.3,.32,false)}));
}
let cursor=0;
function burst(a,h,b,n,power,color){
 for(let i=0;i<n;i++){
  const p=particles[cursor++%particles.length],angle=rand()*tau,v=rand()*power;
  p.o.position.set(a,h,-b);p.o.material.color.setHex(color);
  p.o.scale.setScalar(.015+rand()*.062);p.life=.35+rand()*1.25;
  p.dx=v*Math.sin(angle);p.dz=v*Math.cos(angle);p.dy=rand()*power*.63;
 }
}
function say(message,duration=2){
 $('toast').textContent=message;notice=time+duration
}
function begin(checkpoint=false,retry=false){
 if(!checkpoint&&!retry)locateCave(4+Math.floor(Math.random()*3));
 resetModule();resetVision();
 flight.vx=flight.vz=0;
 keys.clear();state=checkpoint?'play':'drop';stage=checkpoint?1:0;
 x=y=vy=time=scan=shake=hit=lastStep=notice=elapsed=0;z=checkpoint?81:0;air=stage?78:13;
 $('hud').hidden=$('pause').hidden=false;$('menu').hidden=true;
 $('scan').hidden=$('toast').hidden=true;
 for(const p of particles)p.life=0;
 impacts.forEach((p,i)=>{p.wait=i*.82+.32;p.o.visible=p.m.visible=false});
 sites.forEach((s,i)=>s.g.visible=i>=stage&&i<7);
 resetEquipment();resetCave();resetLook();ring.visible=false;equip();releasePilot();dust.visible=false;
 for(const p of particles)p.o.visible=false;
 if(!checkpoint){launch();tone(190,1.8,28,.26,'triangle')}
}
function equip(){
 rig.equip(stage>0)
}
$('start').onclick=()=>{
 if(!audio)audio=new AudioContext();audio.resume();
 $('start').blur();
 if(!renderer){
  try{setup()}catch(err){
   console.error(err);renderer=null;
   dialog('Ошибка 3D','Сцена недоступна','Для игры нужен WebGL. Включи аппаратное ускорение браузера и перезагрузи страницу.','ЗАКРЫТЬ',()=>{},false);return;
  }
 }
 begin()
};
function finish(won){
 state=won?'won':'dead';keys.clear();tone(won?360:190,1,won?1050:29,.16);
 if(won){
  dialog('Пиркс / Сеанс завершён','Убежище готово',
   '<svg viewBox="0 0 400 105" style="width:100%;height:auto;background:#111b23;margin-bottom:16px;stroke:none"><path fill="#64717a" d="M0 12L75 5 103 11 109 69 151 73 170 12 244 9 328 13 400 6V105H0Z"/><path fill="#10232f" stroke="#77eaff" d="M151 73Q185 51 228 57T341 54L323 79Q221 86 151 73Z"/><g fill="white" font-size="12"><text x="202" y="34">БАЗАЛЬТ</text><text x="210" y="73">ХОД ≈ 45 М</text></g></svg>Полость заполнена воздухом на 100 %. Шлюз герметичен. Под маяком '+cave.code+' прослеживается ход длиной около 45 м. Координаты переданы экипажу.<br><br>Собрано 3 из 3 модулей · Время '+Math.ceil(elapsed)+' с<br><br>Это игровая реконструкция. <a target="_blank" rel="noopener" href="https://doi.org/10.1038/s41550-024-02302-y">Исследование Mini-RF (2024)</a> указывает на возможный проход длиной в десятки метров. Его точная форма неизвестна.','НОВАЯ ВЫСАДКА',()=>begin())
 }else{
  dialog(stage?'Запас O₂ исчерпан':'Потеря сознания','Сигнал потерян',stage>=8?'Повтор начнётся у готовой скважины. Забери два баллона на любой станции O₂.':stage?'Повтор начнётся у принтера с полным баллоном. Нажми Q, чтобы найти ближайшую заправку. Войди в зелёный круг O₂.':'Зажми W и Shift сразу после посадки. Прыгай за 4–6 м до валуна. До принтера 83 м.','ПОВТОРИТЬ ↵',()=>{
   const retry=stage>=8;begin(stage>0,true);releasePilot();rig.freeze(0);state='play';if(retry)resumeBore()
  });
 }
}
function hazards(dt,dx,dz){
 for(const p of impacts){
  p.wait-=dt;
  if(p.wait>0)continue;
  if(!p.o.visible){
   p.a=clamp(x+dx*.92+(rand()-.5)*5,-21,21);p.b=z+dz*.92+(rand()-.5)*4;
   p.h=ground(p.a,p.b);p.o.position.set(p.a,p.h+.22,-p.b);
   p.o.visible=p.m.visible=true;
   p.o.material.depthTest=false;p.o.material.transparent=true;p.o.material.opacity=.86;p.o.material.depthWrite=false;
   tone(880,.13,540,.035);
  }
  const left=1.38+p.wait;
  p.o.material.color.setHex(Math.sin(left*22)>0?0xff3311:0xff9b54);
  p.m.position.set(p.a+left*8,p.h+left*29,-p.b);p.m.rotation.z=-.27;
  if(left>0)continue;
  burst(p.a,p.h+.2,p.b,42,7,0xffac54);tone(90,.55,24,.21,'triangle');
  shake=Math.max(shake,.19);p.o.visible=p.m.visible=false;p.wait=stage?3.7:2.1;
  if(Math.hypot(x-p.a,z-p.b)<3.3&&y<1){
   air-=stage?6:1.55;hit=.58;say(stage?'Пробой · −6 с O₂':'Удар · −1,55 с',1);
  }
 }
}
function radar(){
 const deep=stage===cave.beacon;
 $('scan').hidden=false;
 $('scan').innerHTML='ГЕОРАДАР · МАЯК '+ 'ABC'[stage-4]+' · '+Math.round(scan*100)+' %<br>'+(scan<.52?'Накопление сигнала':deep?'Второе эхо · Полость на 18 м':'Сплошной базальт')+'<svg viewBox="0 0 360 70" preserveAspectRatio="none"><path stroke="#31616e" d="M0 10H360M0 30H360M0 50H360M90 0V70M180 0V70M270 0V70"/><g style="clip-path:inset(0 '+(100-scan*100)+'% 0 0)"><path d="M0 16L42 11 89 18 115 15 160 20 227 13 311 15 360 11M0 26L56 23 146 32 270 24 360 21"/>'+(deep?'<path fill="#008ca6" d="M70 52Q110 36 154 43T'+'320'+' 39L'+'310'+' 59Q100 66 70 52Z"/>':'<path d="M0 44L90 39 150 45 300 43 360 37"/>')+'</g><path stroke="white" d="M'+360*scan+' 0v70"/></svg>'
}
function play(dt){
 elapsed+=dt;air-=dt;
 const key=(a,b)=>Number(keys.has(a)||keys.has(b));
 const ax=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),az=key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
 const speed=(key('ShiftLeft','ShiftRight')?9:5.4)/Math.max(1,Math.hypot(ax,az));
 const dx=(ax*Math.cos(look.yaw)-az*Math.sin(look.yaw))*speed;
 const dz=(az*Math.cos(look.yaw)+ax*Math.sin(look.yaw))*speed;
 if(stage>=10){underground(dt,dx,dz);return}
 const slide=Math.exp(-dt*7);
 x=clamp(x+dx*dt+flight.vx*(1-slide)/7,-22,22);
 z=clamp(z+dz*dt+flight.vz*(1-slide)/7,-15,291);
 flight.vx*=slide;flight.vz*=slide;
 vy-=8*dt;y=Math.max(0,y+vy*dt);if(!y)vy=0;
 for(const [a,b,r] of rocks){
  const dist=Math.hypot(x-a,z-b);
  if(dist<r+.25&&y<r*.66){
   x=a+(x-a)/Math.max(.001,dist)*(r+.26);z=b+(z-b)/Math.max(.001,dist)*(r+.26);
   if(time>notice)say('Пробел · Прыжок',.5)
  }
 }
 hazards(dt,dx,dz);pump();
 if(air<=0){finish(false);return}
 const moving=ax||az;
 if(moving&&y===0&&time>lastStep){
  burst(x,ground(x,z)+.08,z,6,1.8,0x999495);lastStep=time+1.6/speed;tone(78,.09,36,.12);
 }
 if(moving){
  const turn=Math.atan2(-dx,dz)-pilot.rotation.y;
  pilot.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*17));
 }
 rig.pose(time,dt,Math.hypot(dx,dz),y>0);
 if(stage>=8){prepareDive(dt);return}
 const s=sites[stage],near=Math.hypot(s.a-x,s.b-z)<3.2;
 ring.visible=false;$('scan').hidden=true;
 if(stage===7){bore(dt,near);return}
 if(stage>=4){
  if(near&&y===0){
   if(keys.has('KeyE')){
    scan=Math.min(1,scan+dt/2.6);ring.visible=true;ring.position.set(x,ground(x,z)+.18,-z);ring.scale.setScalar(.5+scan*7);
    if(Math.floor(scan*10)!==Math.floor((scan-dt/2.6)*10))tone(460+scan*520);
   }else say('Удерживай E · Сканировать',.15);
   radar()
  }
  if(scan<1)return;
 }else if(!near)return;
 s.g.visible=false;
 stage=stage===cave.beacon?7:stage+1;scan=0;tone(440,.48,990,.17);ring.visible=false;$('scan').hidden=true;
 if(stage===1){
  for(const p of depots)p.g.visible=true;
  atPump=true;air=78;equip();say('O₂ 78 с · Q покажет ближайшую заправку',3);burst(x,ground(x,z)+1,z,55,3,cyan)
 }else if(stage<=4){
  const gain=Math.min(12,capacity()-air);air+=gain;say(s.name+(gain>=1?' · +'+Math.floor(gain)+' с O₂':'')+(stage===4?' · Георадар готов':''))
 }else if(stage===7){
  drill.g.visible=true;route=false;say('Маяк '+cave.code+' · Полость на 18 м · Удерживай F',3)
 }
 else say('Плотный базальт · Проверь маяк '+'ABC'[stage-4],3);
}
const projected=new T.Vector3();
function hud(){
 if(stage>=8){caveHud();return}
 const s=route?closestPump():sites[stage],dist=distanceTo(s);
 $('stats').innerHTML=(stage?'Кислород O₂':'До потери сознания')+'<br><strong>'+Math.max(0,air).toFixed(1)+' с</strong><br><progress max="'+(stage?capacity():13)+'" value="'+air+'"></progress>'+(stage?pumpHint()+reserveInfo():'');
 $('mission').innerHTML=route?'Заправка · Войди в зелёный круг O₂':stage===7?'04 / Маяк '+cave.code+' · Удерживай F · '+Math.floor(scan*100)+' %':!stage?'01 / Доберись до принтера':stage<4?'02 / Собери георадар · '+(stage-1)+'/3':'03 / Найди полость · Маяк '+'ABC'[stage-4]+' · E';
 $('tips').textContent='WASD · Мышь — обзор · R — вперёд · Shift — бег · Пробел — прыжок'+(stage>=4?stage===7?' · F — бурить':' · E — сканировать':'');
 $('toast').hidden=time>notice;
 const target=$('target');target.hidden=false;
 projected.set(s.a,ground(s.a,s.b)+3.6,-s.b).project(cam);
 const local=relative(s),behind=local.forward< -1;
 const off=behind||Math.abs(projected.x)>1;
 target.style.left=clamp(behind?50+local.right*3:50+50*projected.x,16,84)+'%';
 target.style.top=(behind?74:clamp(50-50*projected.y,29,65))+'%';
 target.style.color=route?'#75ffb4':stage<4||stage===7?'#ff8b41':'#76faff';
 target.textContent=(off?direction(s)+' · ':'')+(route?'O₂ · ':'')+s.name+' · '+Math.ceil(dist)+' м';
 if(dist<3.2&&stage>=4&&!route)target.hidden=true;
 $('flash').style.boxShadow='inset 0 0 15vw rgba(255,35,0,'+Math.max(hit,air<5?.35+.19*Math.sin(time*9):0)+')';
}
let oxygenStress=0,beatAt=0,visionClock=0;
function resetVision(){
 oxygenStress=beatAt=visionClock=0;
 $('vision').style.opacity=0;$('cold').textContent='';
 if(renderer)renderer.domElement.style.filter='';
}
function vision(dt){
 visionClock+=dt;
 const drop=state==='drop';
 const target=drop?.39*(1-flight.alt/82000)**1.5+.13*(1-flight.ice):
  stage?clamp((18-air)/18,0,1):.52+.48*clamp(1-air/13,0,1);
 oxygenStress=T.MathUtils.lerp(oxygenStress,target,1-Math.exp(-dt*5));
 const s=oxygenStress,phase=visionClock-beatAt;
 if(s>.18&&phase>0){
  tone(69,.19,31,s*.14);
  beatAt=visionClock+.98-.57*s;
 }
 const beat=Math.exp(-10*Math.abs(phase));
 $('vision').style.opacity=clamp(s*(.86+.25*beat),0,1);
 renderer.domElement.style.filter=s>.02?'saturate('+(1-.72*s)+') brightness('+(1-.23*s*s)+')':'';
 const ice=Math.round(flight.ice*100);
 $('cold').innerHTML=drop?'Иней · '+ice+' %<br>'+(s>.29?'Дефицит O₂':ice>80?'Криосон':'Пробуждение'):
  !stage?'Дефицит O₂':s>.35?'Мало O₂':'';
 cam.rotateZ(.014*s*s*Math.sin(4*visionClock));
 cam.updateMatrixWorld();
}
function frame(dt){
 time+=dt;hit=Math.max(0,hit-dt);shake=Math.max(0,shake-dt*.72);
 if(state==='drop'){
  descend(dt);
  if(state==='drop'){drawFlight(dt);return}
 }else{tumble(dt);play(dt)}
 dust.visible=time<1&&!stage;
 dust.position.set(flight.px,ground(flight.px,flight.pz)+.04,-flight.pz);dust.material.opacity=clamp(1-time,0,.45);
 if(state==='dead'||state==='won')return;
 const h=stage>=10?cave.floor+18-cave.depth:ground(x,z);
 if(time<.43&&flight.impact){
  if(!time)rig.pose(0,0,0,false);
  rig.brace(flight.impact*Math.sin(Math.PI*(.08+time*.92/.43)));
 }
 pilot.position.set(x,h+y,-z);
 if(stage>=10)caveCamera(h);else orbitGround(h);
 // Keep tanks between the camera and pilot from blocking the view.
 for(const p of depots){
  p.g.visible=stage>0&&stage<10&&!(distanceTo(p)<6.5&&relative(p).forward<-.35)
 }
 cam.near=.12;cam.fov=63;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 lighting();
 for(const p of particles){
  p.o.visible=p.life>0;
  if(!p.o.visible)continue;
  p.life-=dt;p.dy-=5*dt;p.o.position.x+=p.dx*dt;p.o.position.y+=p.dy*dt;p.o.position.z+=p.dz*dt;
 }
 vision(dt);hud();renderer.render(scene,cam);
}
function lighting(){
 const h=ground(x,z);
 sky.position.copy(cam.position);earth.rotation.y=-1.98+elapsed*.002;
 sky.visible=stage<10||cave.depth<6;
 shadow.position.set(x+47,h+28,-z-32);shadow.target.position.set(x,h,-z);
}
let last=0;
function loop(now){
 const dt=Math.min(.06,(now-last)/1000);last=now;
 if(state==='play'||state==='drop')frame(dt);
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop);
