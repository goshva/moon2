'use strict';
const reserveColor=0xffbb48;
function cylinderPack(parent,x,y,z,size){
 const g=group(parent,x,y,z);g.scale.setScalar(size);
 const metal=new T.MeshStandardMaterial({color:0x9aa9b3,metalness:.5,roughness:.36});
 function band(h,r,len,mat){
  mesh(g,new T.CylinderGeometry(r,r,len,18),mat,0,h,0)
 }
 band(0,.141,.62,white);
 for(const side of [-1,1]){
  ball(g,metal,0,side*.305,0,.142,.094,.142);
  band(side*.24,.15,.043,dark);
  band(side*.19,.145,.024,orange)
 }
 band(.39,.052,.095,metal);band(.442,.081,.027,orange);
 band(.06,.144,.146,reserveColor);
 box(g,dark,0,.06,.142,.106,.08,.008);
 box(g,cyan,0,.06,.15,.065,.016,.009,false);
 return g
}
function panel(parent,x,y,z,w,h,label){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const face=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}),x,y,z,1,1,1,false);
 function write(value,lit='#ffcb73'){
  ctx.fillStyle='#061521';ctx.fillRect(0,0,512,160);
  ctx.strokeStyle='#699094';ctx.lineWidth=7;ctx.strokeRect(4,4,504,152);
  ctx.fillStyle=lit;ctx.font='bold 61px Consolas, monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(value,256,84,480);map.needsUpdate=true
 }
 write(label);return {write,face}
}
function fitStation(g){
 const rack=group(g,1.52,0,0),stock=group(rack);
 box(rack,dark,0,.98,0,1.12,1.96,.6);
 box(rack,0x596573,0,.92,.3,.92,1.26,.09);
 for(const side of [-1,1]){
  box(rack,orange,side*.5,.92,.4,.06,1.72,.1);
  cylinderPack(stock,side*.22,.91,.48,1.17);
  tubePath(g,0x272d38,.046,[[side*.34,2.1,0],[side*.34,2.35,.17],[1.35,2.25,.04],[1.52,1.9,0]]);
 }
 const display=panel(rack,0,1.75,.39,1,.32,'AIR / 02');
 for(let i=0;i<6;i++)box(rack,i<5?green:orange,-.34+i*.135,.17,.34,.094,.052,.025,false);
 return {stock,display}
}
function fitBeacon(g,code){
 const signal=group(g,0,1.76,0);
 box(signal,dark,0,0,0,.98,.44,.28);
 panel(signal,0,0,.15,.91,.35,'GPR • '+code);
 for(let i=0;i<3;i++){
  const arm=group(g);arm.rotation.y=tau*i/3;
  box(arm,0x71777a,0,.75,.41,.075,1.35,.09).rotation.x=-.57;
  ball(arm,orange,0,.19,.77,.13,.075,.13);
 }
 for(let i=0;i<3;i++){
  const r=hoop(g,.47-i*.095,cyan);r.position.y=2.15+i*.095;
 }
}
function instrumentCave(root,valve,lift){
 const meters=[];
 for(const side of [-1,1]){
  const rack=group(valve,2.24*side,0,0);
  box(rack,0x293d49,0,1.48,0,1.3,2.94,.65);
  box(rack,0x637886,0,1.63,.32,1.14,2.41,.1);
  const gauge=group(rack,0,2.05,.406);
  for(const [radius,color,z] of [[.45,dark,0],[.39,white,.054]]){
   const disc=mesh(gauge,new T.CylinderGeometry(radius,radius,.06,32),color,0,0,z);
   disc.rotation.x=Math.PI/2;
  }
  for(let i=0;i<=12;i++){
   const tick=group(gauge);tick.rotation.z=(i/12-.5)*4.4;
   box(tick,i===12?orange:dark,0,.318,.098,.021,.073,.02)
  }
  const pointer=group(gauge);box(pointer,0xff5322,0,.146,.114,.038,.31,.024,false);
  ball(gauge,dark,0,0,.12,.064,.064,.035);
  const label=panel(rack,0,1.26,.42,1.08,.32,'');
  for(let i=0;i<6;i++)box(rack,dark,0,.52+i*.08,.39,.86,.036,.034);
  const leds=[];
  for(let i=0;i<10;i++)leds.push(box(rack,green,-.45+i*.1,2.68,.4,.074,.11,.027,false));
  meters.push({pointer,label,leds});
  tubePath(root,0x818994,.084,[[side*2.22,2.8,-26],[side*2.61,3.54,-26.4],[side*3.1,3.55,-26.5],[side*3.38,.26,-26.2],[side*1,.23,-25.5]]);
  tubePath(valve,orange,.047,[[side*1.1,2,.15],[side*1.1,2.4,.15],[side*.68,2.28,.27],[side*.68,1.31,.45]]);
  for(let i=0;i<6;i++)box(lift,orange,side*1.8,.028,(i-2.5)*.4,.31,.025,.17).rotation.y=side*.38;
  for(let i=0;i<22;i++)box(root,0x88969c,side*2.81,8+i*.45,.17,.23,.074,.14);
 }
 panel(valve,0,3.55,0,3.2,.84,'ATM • 01');
 return meters
}
function updateMeters(){
 const pct=Math.min(100,Math.floor(cave.fill*100));
 cave.meters.forEach(({pointer,label,leds},i)=>{
  const value=i?cave.fill:1-cave.fill;
  pointer.rotation.z=(.5-value)*4.4;
  if(label.pct===pct)return;
  label.pct=pct;
  label.write(i?(101.3*cave.fill).toFixed(1)+' kPa':'AIR '+(100-pct)+'%',i?'#62f4ff':'#ffce7e');
  leds.forEach((lamp,k)=>lamp.material.color.setHex(k<Math.ceil(value*10)?green:0x203544))
 })
}
function setBottles(count,station){
 for(const p of depots){
  p.stock.visible=p!==station;
  p.display.write(p.stock.visible?'AIR / 02':'AIR / 00')
 }
 cave.count=count;
 cave.reserve.visible=count>0;
 cave.bottles.forEach((o,i)=>o.visible=i<count)
}
function reserveInfo(){
 const pct=Math.floor(cave.fill*100);
 return '<div style="color:#ffcb73;margin-top:8px;line-height:1.55">Для полости · '+cave.count+'/2'+
  (stage>=10?'<br>Запас '+(100-pct)+' % · Подано '+pct+' %<br>Давление '+(101.3*cave.fill).toFixed(1)+' кПа':
   atPump&&cave.count<2?'<br>E · Взять оба баллона':cave.count===2?'<br>Баллоны закреплены':'')+'</div>'
}
