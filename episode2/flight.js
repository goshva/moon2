'use strict';
// A repeatable crater field with a baked relief gradient. Several independent
// scales stay in view as the projected footprint shrinks during descent.
function regolith(){
 const n=1024,mask=n-1,heights=new Float32Array(n*n),data=new Uint8Array(n*n*4);
 const idx=(u,v)=>(u&mask)+(v&mask)*n;
 let seed=38127;
 function random(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let step=256;step;step>>=1){
  const grid=Float32Array.from({length:(n/step)**2},()=>random()-.5);
  const size=n/step,at=(u,v)=>grid[(u%size)+(v%size)*size];
  for(let j=0;j<n;j++){
   const v=Math.floor(j/step),d=j/step-v,fy=d*d*(3-2*d);
   for(let i=0;i<n;i++){
    const u=Math.floor(i/step),e=i/step-u,fx=e*e*(3-2*e);
    heights[idx(i,j)]+=step**.77*.37*((at(u,v)*(1-fx)+at(u+1,v)*fx)*(1-fy)+(at(u,v+1)*(1-fx)+at(u+1,v+1)*fx)*fy)
   }
  }
 }
 for(let k=0;k<6400;k++){
  const cx=random()*n,cy=random()*n,r=1.3+90/(1+k*.17)**.68,depth=.35+random()*.65;
  for(let j=Math.floor(cy-r*1.6);j<=cy+r*1.6;j++)for(let i=Math.floor(cx-r*1.6);i<=cx+r*1.6;i++){
   const q=Math.sqrt((i-cx)**2+(j-cy)**2)/r;
   const lip=Math.max(0,1-Math.abs(q-1)*3);
   heights[idx(i,j)]+=depth*r*(lip*lip*.113-.31*Math.min(.8,Math.max(0,1-q*q)));
  }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const p=idx(i,j)*4;
  data[p]=clamp(128+68*(heights[idx(i+1,j)]-heights[idx(i-1,j)]),0,255);
  data[p+1]=clamp(128+68*(heights[idx(i,j+1)]-heights[idx(i,j-1)]),0,255);
  data[p+2]=clamp(124+5*heights[p/4],0,255);data[p+3]=255;
 }
 const tex=new T.DataTexture(data,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
 return tex
}

let flight;
function buildOrbit(){
 const foreground=group(scene);
 const ship=group(foreground);
 // Separating service module, radiator panels, nozzle and antennae.
 const tube=(r1,r2,len,color,h)=>mesh(ship,new T.CylinderGeometry(r1,r2,len,24),color,0,h,0);
 tube(4,4,13,white,0);tube(2.2,4,3,dark,8);tube(2.2,3.8,4,0x645a4f,-8);
 for(const side of [-1,1]){
  box(ship,dark,side*13,1,0,20,.42,.42);
  for(let i=0;i<5;i++){
   box(ship,0x48536a,side*(6+i*3.6),1,0,3.52,7,.21);
   for(let j=-3;j<=3;j++)box(ship,0x9ca6b7,side*(6+i*3.6),1+j,0,3.54,.06,.24);
  }
  box(ship,white,side*2,11,0,.12,7,.12);
  glow(ship,orange,3).position.set(side*2,14.5,0);
 }
 for(let j=-6;j<=6;j+=2)tube(4.12,4.12,.36,j===4?orange:dark,j);
 ship.rotation.set(.5,.2,1.08);
 const dot=glow(foreground,0xffdca2,10),core=ball(foreground,0xffffff,0,0,0,1,1,1,false);
 const scraps=Array.from({length:34},(_,i)=>{
  const o=box(foreground,i%4?white:orange,0,0,0,.2+i%4*.19,.12,1);
  return {o,dx:Math.sin(i*37)*18-9,dy:Math.cos(i*13)*11+6,dz:Math.cos(i)*8}
 });
 flight={foreground,ship,dot,core,scraps};foreground.visible=false;
}
const RELEASE=2,SAFE_SPEED=5.6,MAX_BURNS=40,FLIGHT_LIMIT=40;
// Round guidance down so the displayed speed always permits a safe landing.
const speedLabel=v=>(Math.floor(v*100)/100).toFixed(2).replace('.',',');
const touchLabel=speedLabel(SAFE_SPEED),releaseLabel=speedLabel(Math.sqrt(SAFE_SPEED**2-3.24*RELEASE));
function resetModule(){
 if(flight.loose)scene.remove(flight.loose.pivot);
 pilot.add(jet);jet.position.set(0,.03,-.05);jet.rotation.set(0,0,0);jet.scale.set(.77,.96,.89);
 flight.loose=null;flight.impact=0;flight.ice=0;flight.clock=0;flight.px=flight.pz=0;
 rig.freeze(0);
}
function ejectModule(){
 const f=flight;
 // Preserve the module's world orientation and rotate it about its centre of mass.
 const pivot=group(scene,f.px,ground(f.px,f.pz)+RELEASE+1.08,-f.pz+.2);
 pivot.attach(jet);jet.position.set(0,-1.05,-.25);
 for(const part of jet.children){
  if(part.isSprite||part.userData.flame)part.visible=false;
  if(part.isPointLight)part.intensity=0;
 }
 f.cool=0;
 f.loose={pivot,vx:3.3,vy:1.05-f.speed,vz:1.1,age:0,rest:false};
 tone(410,.13,65,.14,'triangle');tone(102,.26,38,.22);
}
function tumble(dt){
 const m=flight.loose;
 if(!m||m.rest)return;
 const p=m.pivot.position;
 m.age+=dt;
 p.x+=dt*m.vx;p.z+=dt*m.vz;p.y+=dt*(m.vy-.81*dt);m.vy-=1.62*dt;
 m.pivot.rotation.set(Math.min(Math.PI*.5,m.age*1.75),m.age*.74,-Math.min(.33,m.age*.55));
 const floor=ground(p.x,-p.z)+.49;
 if(p.y<=floor){
  p.y=floor;m.rest=true;
  tone(86,.32,35,.12);burst(p.x,floor-.31,-p.z,25,2,0xa8a3a0)
 }
}
function launch(){
 Object.assign(flight,{alt:82000,speed:1380,fuel:MAX_BURNS,cool:0,clock:0,warning:0,px:0,pz:0,recoil:0,kick:0});
 flight.ice=1;rig.freeze(1);
 flight.foreground.visible=true;flight.foreground.add(pilot);pilot.position.set(0,0,0);jet.visible=true;
 $('flight').hidden=false;$('target').hidden=true;$('flash').style.boxShadow='none';
}
function brake(){
 if(state!=='drop'||flight.loose||flight.cool>0||!flight.fuel)return;
 const f=flight;
 // Limit a late tap to the lower edge of the safe band, never reverse thrust.
 const guide=aim(f.alt);
 if(f.speed<=guide*.73)return;
 f.speed=Math.max(guide*.73,f.speed-Math.max(4,.22*guide));
 f.kick+=3.8;
 f.cool=.16;f.fuel--;
 rig.shed(f.ice);
 if(f.alt<32)dust.pulse(f);
 tone(175,.19,32,.16,'triangle');tone(78,.27,24,.13);
}
function aim(h){return Math.sqrt(20*Math.max(0,h-RELEASE)+9)}
function releasePilot(){
 flight.foreground.visible=false;scene.add(pilot);pilot.rotation.set(0,0,0);jet.visible=!!flight.loose;$('flight').hidden=true;
}
function crash(reason){
 state='dead';keys.clear();tone(108,.9,21,.34,'triangle');
 dialog('Пиркс / Срыв посадки',reason,
 'Скорость '+flight.speed.toFixed(1)+' м/с · Осталось импульсов '+flight.fuel+'<br><br>Пробел или клик тормозит строго по вертикали. Следи за голубой зоной торможения. Модуль отлетает на 2 м. К этому моменту снизь скорость до '+releaseLabel+' м/с, чтобы коснуться грунта на скорости до '+touchLabel+' м/с. На спуск есть 40 секунд.',
 'ЕЩЁ РАЗ ↵',()=>begin())
}
function momentum(dt){
 const f=flight;
 const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
 for(let i=0;i<steps;i++){
  f.kick+=(-160*f.recoil-15*f.kick)*h;
  f.recoil+=f.kick*h;
 }
}
function descend(dt){
 const f=flight;
 f.cool=Math.max(0,f.cool-dt);f.clock+=dt;
 const iceGoal=Math.max(0,1-(MAX_BURNS-f.fuel)/20);
 f.ice=T.MathUtils.lerp(f.ice,iceGoal,1-Math.exp(-dt*15));
 // Time compression eases off on final approach. Integrate the final partial
 // step exactly so landing speed is independent of the display frame rate.
 const approach=f.loose?1:.45+.55*Math.min(1,f.alt/100);
 const step=dt*approach*Math.min(9,1+.055*Math.sqrt(f.alt));
 const fall=f.speed*step+.81*step*step;
 const active=fall>=f.alt?dt*(Math.sqrt(f.speed*f.speed+3.24*f.alt)-f.speed)/(1.62*step):dt;
 if(!f.loose&&f.alt-fall<=RELEASE){
  const toRelease=f.alt<=RELEASE?0:2*(f.alt-RELEASE)/(Math.sqrt(f.speed*f.speed+3.24*(f.alt-RELEASE))+f.speed);
  const fraction=clamp(toRelease/step,0,1);
  momentum(dt*fraction);
  ejectModule();
  flight.loose.vy-=1.62*toRelease;
  tumble(active-dt*fraction);
  momentum(active-dt*fraction);
 }else{
  tumble(active);momentum(active);
 }

 if(fall>=f.alt){
  f.speed=Math.sqrt(f.speed*f.speed+3.24*f.alt);f.alt=0;
 }else{f.alt-=fall;f.speed+=1.62*step}
 // Emergency warming finishes even if the player used very few impulses.
 f.ice=Math.min(f.ice,clamp((f.alt-100)/400,0,1));
 if(f.ice<.002)f.ice=0;
 rig.freeze(f.ice);
 if(f.clock>FLIGHT_LIMIT&&!f.loose){crash('Ресурс модуля исчерпан');return}
 if(!f.alt){
  if(f.speed>SAFE_SPEED){crash('Жёсткая посадка');return}
  x=f.px;z=f.pz;f.impact=f.speed/SAFE_SPEED;
  rig.freeze(0);releasePilot();state='play';shake=.48;time=0;elapsed=f.clock;
  burst(x,ground(x,z)+.1,z,135,12,0xcac1b2);tone(120,.81,23,.32,'triangle');
  say('Касание '+f.speed.toFixed(1)+' м/с · Беги! W + Shift',1.8);
 }
}
window.addEventListener('pointerdown',e=>{
 if(e.button===0&&!look.drag&&e.target===renderer?.domElement){brake()}
});
function flightHud(){
 const {alt,speed,clock,cool,fuel}=flight,ratio=speed/aim(alt);
 const hot=ratio>1.01,slow=ratio<.73;
 const color=hot?'#ff753f':slow?'#ffce87':'#79e5fa';
 $('stats').innerHTML='Высота<br><strong>'+(alt>=1000?(alt/1000).toFixed(2)+' км':alt.toFixed(1)+' м')+'</strong><br><br>Скорость ↓<br><strong style="color:'+color+'">'+speed.toFixed(1)+' м/с</strong>';
 $('mission').innerHTML='<span class="accent">'+(clock<2?'Отделение':alt>1000?'Орбитальный спуск':alt>50?'Сближение':'Посадка')+'</span><br>Сброс на 2 м · Касание ≤ '+touchLabel+' м/с';
 $('tips').textContent='Пробел / клик · Торможение     ПКМ · Обзор';
 const f=flight;
 if(alt<20)$('mission').innerHTML=(f.loose?'Модуль отделён':'До сброса '+(alt-RELEASE).toFixed(1)+' м')+'<br>Скорость '+speed.toFixed(2)+' / '+(f.loose?touchLabel:releaseLabel)+' м/с';
 $('flight').style.setProperty('--pos',clamp((ratio-.25)*70,0,100)+'%');
 $('cue').style.color=color;
 $('cue').textContent=!fuel?'Бак пуст':hot?'Тормози':slow?'Жди':cool>.04?'Импульс':'В норме';
 $('reserve').textContent='Импульсы '+fuel+' / '+MAX_BURNS;
 $('battery').textContent=(FLIGHT_LIMIT-clock).toFixed(1)+' с';
 $('battery').style.color=clock>FLIGHT_LIMIT-5?'#ff723e':'white';
 $('flash').style.boxShadow='inset 0 0 12vw rgba(255,87,28,'+clamp((ratio-1.08)*.72,0,.45)+')';
 if(f.loose){
  $('cue').textContent='Свободное падение';$('cue').style.color='#9be9ff';
  $('tips').textContent='После касания · W + Shift к принтеру';
  $('battery').textContent='—';$('reserve').textContent='Тяга отключена';
  $('flash').style.boxShadow='none';
 }
 if(!f.loose&&hot&&clock>flight.warning){flight.warning=clock+.58;tone(745,.08,520,.044)}
}
function drawFlight(dt){
 const {alt,clock,cool,ship,foreground,dot,core,scraps}=flight;
 const smooth=(a,b)=>{const u=clamp((alt-a)/(b-a),0,1);return u*u*(3-2*u)};
 const wide=smooth(0,600),high=smooth(1600,82000);
 const close=smooth(12,110)*(1-smooth(170,580));
 const dist=5.1+480*Math.pow(alt/82000,.77)-5.9*close;
 const fire=clamp(cool*6,0,1);
 // Tilt toward the impact footprint while the jets can still fire.
 const footprint=smooth(0,3.8)*(1-smooth(12,40));
 const pitch=.18+.67*smooth(10,95)-.71*high-.56*close+.61*footprint;
 const focus=1.25+.18*close,range=dist*Math.cos(pitch);
 // The flight path and the ground game share the same origin and camera.
 const f=flight;
 foreground.position.set(f.px,ground(f.px,f.pz)+alt,-f.pz);
 cam.near=.12+dist*.025;cam.fov=63-9*wide;cam.updateProjectionMatrix();
 cam.position.set(0,focus+dist*Math.sin(pitch)+.67*(1-wide)*(1-close),range).add(foreground.position);
 cam.lookAt(new T.Vector3(0,focus-.51*f.recoil-.93*footprint,-4.1*(1-smooth(0,55))*(1-footprint)).add(foreground.position));
 orbitFlight(dt,cam,foreground.position);cam.updateMatrixWorld();
 pilot.rotation.set(0,0,0);
 pilot.position.set(0,f.recoil*smooth(0,2),0);
 rig.pose(clock,0,0,true,true,fire,f.recoil);
 if(f.loose)rig.brace(.22*(1-smooth(0,2)));
 rig.shards(clock);
 for(const part of jet.children){
  if(part.isSprite){part.visible=fire>0;part.scale.set(2.5+dist*.06,5+dist*.05+rand()*2,1).multiplyScalar(fire)}
  else if(part.isPointLight)part.intensity=16*fire;
  else if(part.userData.flame){
   part.visible=fire>0;
   const length=fire*part.userData.flame*(.88+.12*Math.sin(clock*180));
   part.scale.y=length;part.position.y=.32-length/2;
  }
 }
 dot.position.set(0,1,0);dot.scale.setScalar(dist*(.027+fire*.075));dot.material.opacity=smooth(500,12000);
 core.position.copy(dot.position);core.scale.setScalar(dist*.0028);core.visible=alt>12000;
 ship.visible=clock<6;
 ship.position.set(-4-64*clock,6+clock*35,4-clock*4);ship.rotation.y=.2+clock*.12;
 for(const {o,dx,dy,dz} of scraps){
  o.visible=clock<7;o.position.set(dx*clock,dy*clock,dz*clock);o.rotation.set(clock*dx,clock*dy,0);
 }
 lighting();
 dust.update(dt);
 vision(dt);renderer.render(scene,cam);
 flightHud();
}

// A reusable set of grains and soft unresolved sprays. Each jet imparts
// radial velocity once, then particles follow ballistic arcs in vacuum.
function lunarDust(){
 const count=4800,geo=new T.BufferGeometry();
 const positions=new T.BufferAttribute(new Float32Array(count*3),3);
 const appearance=new T.BufferAttribute(new Float32Array(count*3),3);
 geo.setAttribute('position',positions);geo.setAttribute('grain',appearance);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{pixels:{value:1}},
  vertexShader:`
   attribute vec3 grain;
   uniform float pixels;
   varying vec3 tint;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(grain.x*pixels/max(.1,-p.z),1.,112.);
    tint=grain;
   }`,
  fragmentShader:`
   varying vec3 tint;
   void main(){
    vec2 d=gl_PointCoord*2.-1.;
    float fade=max(0.,1.-dot(d,d));
    gl_FragColor=vec4(mix(vec3(.34,.32,.30),vec3(1.,.97,.91),tint.z),tint.y*fade*fade);
   }`
 });
 const spray=new T.Points(geo,material);spray.frustumCulled=false;scene.add(spray);
 const pool=Array.from({length:count},()=>({age:0,life:0}));
 let cursor=0;
 function reset(){spray.visible=false;for(const p of pool)p.life=0}
 function pulse(f){
  const force=1-f.alt/32;
  for(let n=0;n<350+1450*force;n++){
   const p=pool[cursor++%count],a=rand()*tau,r=.1+rand()*(.25+.062*f.alt);
   const dx=Math.cos(a),dz=Math.sin(a),speed=(1+rand()*7)*(.48+force);
   p.x=f.px+(n%2?.45:-.45)+dx*r;p.z=-f.pz+.15+dz*r;
   p.h=ground(p.x,-p.z)+.035;p.vx=dx*speed;p.vz=dz*speed;
   p.vy=(.32+rand()**2*1.35)*(.55+.55*force);p.life=p.vy/.81;
   p.age=-rand()*.1;p.size=n%3?.012+.022*rand():.34+.65*rand();
   p.alpha=(n%3?.97:.35)*force;p.light=rand()*.55+.45*Math.max(0,dx);
  }
  spray.visible=true;
 }
 function update(dt){
  if(!spray.visible)return;
  let live=0;
  for(const p of pool){
   if(p.age>=p.life)continue;
   const t=p.age+=dt;
   if(t<0||t>=p.life)continue;
   positions.setXYZ(live,p.x+t*p.vx,p.h+t*(p.vy-.81*t),p.z+t*p.vz);
   appearance.setXYZ(live++,p.size*(1+t*.4),p.alpha*(1-t/p.life),p.light)
  }
  geo.setDrawRange(0,live);spray.visible=live>0||pool.some(p=>p.age<0);
  material.uniforms.pixels.value=renderer.domElement.height*.84;
  positions.needsUpdate=appearance.needsUpdate=true
 }
 return {reset,pulse,update,spray}
}
