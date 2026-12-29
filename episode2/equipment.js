'use strict';
let depots,drill,route=false,atPump=false,nextDust=0;
const green=0x65ffac;
const distanceTo=s=>Math.hypot(s.a-x,s.b-z);
const closestPump=()=>depots.reduce((a,b)=>distanceTo(a)<distanceTo(b)?a:b);
const capacity=()=>cave.count===2?150:78+12*clamp(stage-1,0,3);
function direction(s){
 const {right:dx,forward:dz}=relative(s);
 if(distanceTo(s)<3.2)return 'Здесь';
 const vertical=Math.abs(dz)>Math.max(1.8,Math.abs(dx)*.3)?(dz>0?'W ↑':'S ↓'):'';
 const horizontal=Math.abs(dx)>Math.max(1.8,Math.abs(dz)*.3)?(dx>0?'D →':'A ←'):'';
 return [vertical,horizontal].filter(Boolean).join(' + ')
}
function buildEquipment(){
 depots=[[0,83,'Принтер'],[6,146,'Склад'],[2,215,'Маяк A'],[-3,249,'Маяк B'],[-8,279,'Резерв у кратера']].map(([a,b,name])=>{
  const g=group(scene,a,ground(a,b),-b);
  const boundary=[];
  for(let i=0;i<80;i++){
   const dx=Math.cos(i*tau/80)*3.2,dz=Math.sin(i*tau/80)*3.2;
   boundary.push(new T.Vector3(dx,ground(a+dx,b-dz)-g.position.y+.09,dz))
  }
  mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(boundary,true),96,.047,6,true),green,0,0,0,1,1,1,false);
  box(g,dark,0,.24,0,1.8,.48,1);
  for(const s of [-1,1]){
   const u=s*.34;
   mesh(g,new T.CylinderGeometry(.28,.28,1.45,24),white,u,1.2,0);
   ball(g,white,u,1.91,0,.28,.22,.28);
   mesh(g,new T.CylinderGeometry(.289,.289,.32,24),green,u,1.54,0,1,1,1,false);
   box(g,dark,u,2.13,0,.15,.22,.15);
  }
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=120;
  const c=canvas.getContext('2d');c.fillStyle='#063729';c.fillRect(0,0,256,120);
  c.fillStyle='#73ffb1';c.font='bold 86px Arial';c.fillText('+ O₂',25,88);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:texture}));
  g.add(sign);sign.position.y=2.85;sign.scale.set(2.2,1.03,1);
  return {a,b,name,g,...fitStation(g)}
 });
 const a=sites[4].a,b=sites[4].b,g=group(scene,a,ground(a,b),-b);
 hoop(g,3.15,orange);
 for(const side of [-1,1]){
  box(g,dark,side*.8,.18,0,.55,.35,2.2);
  box(g,orange,side*.68,1.77,0,.18,3.2,.25);
  box(g,white,side*.68,2.55,0,.19,.32,.26);
 }
 box(g,dark,0,3.3,0,1.8,.28,.7);
 const motor=group(g,0,2.66,0);
 box(motor,orange,0,0,0,1.32,.55,.85);
 box(motor,cyan,0,0,.44,.74,.1,.04,false);
 const bit=group(motor);
 mesh(bit,new T.CylinderGeometry(.125,.125,2.5,20),0x6a7280,0,-1.45,0);
 const points=[];
 for(let i=0;i<100;i++)points.push([.17*Math.sin(i*.48),-.29-i*.024,.17*Math.cos(i*.48)]);
 tubePath(bit,white,.044,points);
 for(const s of [-1,1]){
  tubePath(g,dark,.047,[[s*.6,3.2,0],[s*1.1,2.95,0],[s*1.19,.81,0],[s*.86,.34,0]]);
  for(let i=0;i<12;i++)box(g,white,s*.685,.56+i*.2,.136,.11,.022,.021);
 }
 panel(g,0,3.38,.36,1.56,.39,'DRILL / 18 m');
 drill={a,b,name:'Буровая',g,motor,bit};
 sites.push(drill)
}
function resetEquipment(){
 route=atPump=false;nextDust=0;
 for(const p of depots)p.g.visible=stage>0;
 drill.motor.position.y=2.66;drill.bit.rotation.y=0;
}
function pump(){
 if(!stage)return;
 const station=closestPump();
 const near=distanceTo(station)<3.2&&y===0;
 if(near){
  air=capacity();route=false;
  if(!atPump){
   say(cave.count===2?'Скафандр заправлен':'Скафандр заправлен · E — взять 2 баллона для полости',2);
   tone(490,.39,960,.11)
  }
  // The suit and the two portable cylinders are separate inventory items.
  if(cave.count<2&&(stage===8||keys.has('KeyE'))){
   setBottles(2,station);
   if(stage===8)stage=9;
   air=capacity();
   say('Баллоны для полости 2/2 · '+(stage===9?'Вернись на подъёмник':'Закреплены на ранце'),2.7);
   tone(550,.42,1220)
  }
 }
 atPump=near;
}
function pumpHint(){
 const station=closestPump();
 return '<div style="color:#76ffb8;line-height:1.55;margin-top:8px">'+(atPump?'Скафандр заправлен':('O₂ · '+station.name+' · '+Math.ceil(distanceTo(station))+' м<br>'+direction(station)+'<br>Q · '+(route?'К заданию':'К баллону')))+'</div>'
}
function bore(dt,near){
 if(!near||y>0)return;
 const active=keys.has('KeyF');
 if(active){
  scan=Math.min(1,scan+dt/5);
  drill.motor.position.y=2.66-1.82*scan;
  drill.bit.rotation.y+=dt*tau*6;
  if(time>=nextDust){
   nextDust=time+.12;shake=Math.max(shake,.045);
   burst(drill.a,drill.g.position.y+.16,drill.b,7,2.5,0xa19fa3);
   tone(115-35*scan,.16,42,.059,'triangle')
  }
 }
 $('scan').hidden=false;
 const depth=(scan*18).toFixed(1);
 $('scan').innerHTML=(active?'Бурение':'Удерживай F · Бурить')+' · '+depth+' / 18 м'+
 '<br><span style="font-size:11px">МАЯК '+cave.code+' · '+(active?'360 ОБ/МИН · ПОДАЧА 3,6 М/С':'ПРИВОД ОСТАНОВЛЕН')+'</span>'+
 '<svg viewBox="0 0 360 70"><path fill="#485158" stroke="none" d="M0 5H360V65H0Z"/><path fill="#031115" d="M36 58Q100 44 179 53T334 51L316 68H43Z"/><path stroke="#ff8347" stroke-width="6" d="M180 0V'+(5+51*scan)+'"/></svg>';
 if(scan>=1)openBore()
}
