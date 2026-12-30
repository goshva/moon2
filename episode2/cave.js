'use strict';
let cave;
const hatch={value:0},hatchAt={value:null};
function locateCave(index){
 const [a,b]=borePads[index];
 const angle=Math.random()*tau,offset=6+Math.random()*7;
 survey.a=a+offset*Math.sin(angle);survey.b=b+offset*Math.cos(angle);

 Object.assign(drill,{a,b,name:'Буровая'});
 drill.g.position.set(a,ground(a,b),-b);
 cave.floor=ground(a,b)-18;
 cave.root.position.set(a,cave.floor,-b);
 hatchAt.value=new T.Vector2(a,-b);
}
function buildCave(){
 const floor=0;
 const root=group(scene);
 const basalt=new T.MeshStandardMaterial({color:0x393845,flatShading:true,side:T.DoubleSide});
 const shaft=mesh(root,new T.CylinderGeometry(3.1,3.1,11,40,1,true),basalt,0,12.6,0);
 const lift=group(root,0,18,0);
 mesh(lift,new T.CylinderGeometry(3.06,3.06,.22,48),dark,0,-.1,0);
 hoop(lift,2.7,orange);
 for(const side of [-1,1]){
  box(root,0x535360,side*2.83,9,0,.15,18,.25);
  box(lift,white,side*2.3,.52,0,.14,1.05,1.3);
  box(lift,cyan,side*2.3,1.07,0,.16,.04,1.3,false);
 }
 for(let i=0;i<5;i++){
  const band=mesh(root,new T.TorusGeometry(3,.045,6,56),i%2?orange:cyan,0,8+i*2.4,0,1,1,1,false);
  band.rotation.x=Math.PI/2;
 }
 // Basalt vault, with an open crown above the descending platform.
 const geo=new T.CylinderGeometry(1,1,38,38,52, false);
 const pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++){
  const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
  const relief=1+.07*Math.sin(a*27+b*2)+.08*Math.sin(c*16-b*1.1);
  pos.setXYZ(i,a*7.8*relief,3.4+c*5.25*relief,b-13)
 }
 geo.computeVertexNormals();
 const vault=basalt.clone();
 vault.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 rock;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrock=position;');
  shader.fragmentShader='varying vec3 rock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   if(rock.y>6. && length(rock.xz)<3.1) discard;
   diffuseColor.rgb*=.78+.18*sin(rock.y*24.+sin(rock.z*2.)*4.)+.09*sin(rock.x*64.+rock.z*97.);
  `)
 };
 mesh(root,geo,vault,0,0,0);
 box(root,0x454451,0,-.22,-13,15,.4,38);
 for(let i=0;i<135;i++){
  const a=(i%2?1:-1)*(4.7+1.6*Math.cos(i*13.8)),r=.26+.76*Math.sin(i*84)**2;
  const rock=mesh(root,new T.IcosahedronGeometry(r,0),basalt,a,.03,4-i*.25,1.32,.93,1);
  rock.rotation.set(i,2*i,4*i);
 }
 const lamps=[];
 for(const side of [-1,1]){
  tubePath(root,0xc96a35,.058,[[2*side,.08,-2],[2.5*side,.08,-9],[2.2*side,.08,-16],[2.5*side,.08,-23],[.5*side,.08,-26]]);
  for(let i=0;i<5;i++){
   const h=group(root,side*2.6,0,-4-i*5);
   box(h,dark,0,.54,0,.16,1.08,.16);
   box(h,cyan,0,1.06,0,.19,.3,.19,false);
   glow(h,cyan,1.85,.56).position.y=1.2;
   if(side===(i%2?1:-1)){
    const light=new T.PointLight(cyan,14,10);light.position.y=1.52;h.add(light);lamps.push(light)
   }
  }
 }
 const valve=group(root,0,0,-26);
 hoop(valve,2.85,green);box(valve,dark,0,.91,0,1.6,1.82,.8);
 const wheel=group(valve,0,1.13,.53);
 mesh(wheel,new T.TorusGeometry(.44,.065,10,40),orange,0,0,0);
 for(let i=0;i<3;i++)box(wheel,orange,0,0,0,.89,.06,.06).rotation.z=i*Math.PI/3;
 for(const s of [-1,1]){
  mesh(valve,new T.CylinderGeometry(.34,.34,2,20),white,s*1.15,1,0);
  mesh(valve,new T.CylinderGeometry(.355,.355,.32,20),green,s*1.15,1.5,0,1,1,1,false);
 }
 const lamp=new T.PointLight(0xffdfae,9,12);root.add(lamp);
 const reserve=group(pilot,0,1.25,.4);
 const bottles=[-1,1].map(s=>cylinderPack(reserve,s*.092,0,0,.53));
 const meters=instrumentCave(root,valve,lift);
 cave={root,floor,lift,shaft,lamps,wheel,lamp,reserve,bottles,meters,depth:0,fill:0};
 locateCave(0);resetCave()
}
function resetCave(){
 hatch.value=0;cave.root.visible=cave.reserve.visible=false;
 setBottles(0);cave.depth=cave.fill=0;updateMeters();cave.lift.position.y=18;cave.wheel.rotation.z=0;
 for(const l of cave.lamps){l.color.setHex(cyan);l.intensity=14}
}
function openBore(){
 stage=cave.count===2?9:8;scan=0;route=false;drill.g.visible=false;hatch.value=1;
 cave.root.visible=true;cave.lamp.position.set(0,20,1);
 $('scan').hidden=true;
 tone(890,.55,350);say(stage===9?'Баллоны 2/2 · Подъёмник готов':'Скважина готова · Забери два баллона на станции O₂',3)
}
function resumeBore(){
 for(const s of sites){s.g.visible=false;s.taken=true}
 x=drill.a;z=drill.b;air=114;openBore()
}
function prepareDive(dt){
 $('scan').hidden=true;
 if(stage===8)return;
 if(distanceTo(drill)>2.7||y){scan=0;return}
 scan=keys.has('KeyE')?Math.min(1,scan+dt/.85):0;
 $('scan').hidden=false;$('scan').innerHTML='Удерживай E · Спуститься<progress max="1" value="'+scan+'"></progress>';
 if(scan>=1){
  stage=10;scan=0;keys.clear();resetLook();$('scan').hidden=true;
  cave.startX=x;cave.startZ=z;
  for(const p of impacts){p.m.visible=p.o.visible=false}
  for(const p of particles)p.life=0;
  tone(130,3.4,40,.11,'triangle');say('Спуск на 18 м',1.8)
 }
}
function underground(dt,dx,dz){
 if(air<=0){finish(false);return}
 if(stage===10){
  cave.depth=Math.min(18,cave.depth+dt*4);pilot.rotation.y*=Math.exp(-dt*3);
  const t=clamp(cave.depth/4,0,1);
  x=T.MathUtils.lerp(cave.startX,drill.a,t);z=T.MathUtils.lerp(cave.startZ,drill.b,t);
  cave.lift.position.y=18-cave.depth;
  if(cave.depth===18){stage=11;hatch.value=0;say('Следуй вдоль огней к клапану',2.2);tone(240,.4,650)}
 }else{
  x=clamp(x+dx*dt,drill.a-4,drill.a+4);z=clamp(z+dz*dt,drill.b-1,drill.b+28);
  vy-=8*dt;y=Math.max(0,y+vy*dt);if(!y)vy=0;
  if(dx||dz)pilot.rotation.y=Math.atan2(-dx,dz);
  const active=Math.hypot(x-drill.a,z-drill.b-26)<2.9&&!y;
  $('scan').hidden=!active;
  if(active){
   if(keys.has('KeyE')){
    cave.fill=Math.min(1,cave.fill+dt/7);
    cave.wheel.rotation.z=cave.fill*12;updateMeters();
    for(const l of cave.lamps){
     l.color.setHex(cave.fill>.5?green:cyan);l.intensity=14+38*cave.fill;
    }
    if(time>=nextDust){nextDust=time+.42;tone(180+cave.fill*440,.33,240,.052)}
   }
   $('scan').innerHTML='E · Подача воздуха · '+(cave.fill*101.3).toFixed(1)+' кПа<br>Полость '+Math.floor(100*cave.fill)+' %<progress max="1" value="'+cave.fill+'"></progress>';
   if(cave.fill>=1){caveHud();finish(true);return}
  }
 }
 rig.pose(time,dt,stage===10?0:Math.hypot(dx,dz),y>0);
 cave.lamp.position.set(x-drill.a,20.5-cave.depth+y,drill.b-z+.6)
}
function caveCamera(h){
 const r=Math.min(2.16+1.84*clamp((cave.depth-14)/4,0,1),5.55-Math.abs(x-drill.a),4.8+z-drill.b,drill.b+31-z);
 cam.position.set(x+Math.sin(look.yaw)*r,h+2.35+look.pitch*2+y*.5,-z+Math.cos(look.yaw)*r);
 cam.lookAt(x-Math.sin(look.yaw)*2,h+1.22+y*.5,-z-Math.cos(look.yaw)*2)
}
function caveHud(){
 const s=stage===8?closestPump():stage===9?drill:{a:drill.a,b:drill.b+26};
 const dist=distanceTo(s);
 $('mission').textContent=stage===8?'05 / Баллоны для полости · Любая станция O₂':stage===9?'06 / Подъёмник · Удерживай E':stage===10?'Спуск · '+cave.depth.toFixed(1)+' / 18 м':'07 / Заполни полость воздухом · E';
 $('stats').innerHTML='Скафандр O₂<br><strong>'+air.toFixed(1)+' с</strong><progress max="'+capacity()+'" value="'+air+'"></progress><br><br>'+reserveInfo();
 $('tips').textContent=stage===10?'Подъёмник · Автоматический спуск':'WASD · Мышь — обзор · R — вперёд · '+(stage===8?'Войди в зелёный круг':stage===9?'E — спуститься':'E — открыть клапан');
 $('toast').hidden=time>notice;
 const mark=$('target');
 mark.hidden=stage===10||!$('scan').hidden;
 if(mark.hidden)return;
 projected.set(s.a,stage===11?cave.floor+2.9:ground(s.a,s.b)+3.6,-s.b).project(cam);
 const behind=relative(s).forward<0;
 mark.style.left=clamp(behind?50:50+50*projected.x,18,82)+'%';
 mark.style.top=(behind?67:clamp(50-50*projected.y,30,63))+'%';
 mark.style.color=stage===9?'#ff8b41':'#76ffb8';
 mark.textContent=direction(s)+' · '+(stage===8?'Баллоны · '+s.name:stage===9?'Подъёмник':'Клапан')+' · '+Math.ceil(dist)+' м'
}
