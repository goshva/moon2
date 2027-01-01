'use strict';
const look={yaw:0,pitch:0,drag:false,pan:0,tilt:0,height:null};
function resetLook(){
 look.yaw=look.pitch=look.pan=look.tilt=0;look.drag=false;look.height=null;
}
function centerLook(){
 look.pan=-Math.atan2(Math.sin(look.yaw),Math.cos(look.yaw));look.tilt=-look.pitch;
}
function smoothLook(dt){
 const k=1-Math.exp(-dt*30);
 look.yaw=(look.yaw+look.pan*k)%tau;look.pitch+=look.tilt*k;
 look.pan*=1-k;look.tilt*=1-k;
}
function freeMouse(){
 look.drag=false;
 if(document.pointerLockElement===renderer?.domElement)document.exitPointerLock();
}
function relative(site){
 const a=site.a-x,b=site.b-z,c=Math.cos(look.yaw),s=Math.sin(look.yaw);
 return {right:c*a+s*b,forward:c*b-s*a}
}
function orbitGround(h,dt){
 const level=h+y*.5;
 if(look.height===null)look.height=level;
 look.height+=clamp(level-look.height,-1,1)*(1-Math.exp(-dt*11));
 look.height=clamp(look.height,level-.42,level+.42);
 const c=Math.cos(look.yaw),s=Math.sin(look.yaw);
 const radius=5.1*Math.cos(look.pitch);
 const a=x+s*radius,b=z-c*radius;
 const up=Math.max(look.height+2.85+5.1*Math.sin(look.pitch),ground(a,b)+.6);
 cam.position.set(a,up+shake*.29*Math.sin(time*47),-b);
 cam.lookAt(x-s*4.1+shake*.22*Math.sin(time*39),look.height+y*.05+1.25-2.7*Math.sin(look.pitch),-z-c*4.1)
}
function orbitFlight(dt,lens,center){
 if(!look.drag){
  look.yaw=Math.atan2(Math.sin(look.yaw),Math.cos(look.yaw))*Math.exp(-dt*7);
  look.pitch*=Math.exp(-dt*7)
 }
 const pivot=center.clone();pivot.y+=1.2;
 const offset=lens.position.clone().sub(pivot);
 const rotation=new T.Quaternion().setFromEuler(new T.Euler(-look.pitch,look.yaw,0,'YXZ'));
 lens.position.copy(offset.applyQuaternion(rotation).add(pivot));
 lens.position.y=Math.max(lens.position.y,ground(lens.position.x,-lens.position.z)+.6);
 lens.quaternion.premultiply(rotation)
}
window.addEventListener('contextmenu',e=>{
 if(e.target===renderer?.domElement)e.preventDefault()
});
window.addEventListener('pointerdown',e=>{
 if(e.target!==renderer?.domElement)return;
 if(e.button===2&&(state==='drop'||state==='play')){
  look.drag=true;
  renderer.domElement.setPointerCapture(e.pointerId);
 }
 if(state==='play'&&e.button===0&&!document.pointerLockElement){
  renderer.domElement.requestPointerLock?.()?.catch(()=>{});
 }
});
function stopDrag(){look.drag=false}
window.addEventListener('pointerup',e=>{if(e.button===2)stopDrag()});
window.addEventListener('pointercancel',stopDrag);
window.addEventListener('mousemove',e=>{
 if(state!=='play'&&!(state==='drop'&&look.drag))return;
 if(!look.drag&&e.target!==renderer.domElement&&document.pointerLockElement!==renderer.domElement)return;
 const pan=-e.movementX*Math.max(.0045,tau/innerWidth);
 if(state==='play'){
  look.pan+=pan;
  look.tilt=clamp(look.pitch+look.tilt+e.movementY*.0035,-.4,.91)-look.pitch;
  return
 }
 look.yaw=(look.yaw+pan)%tau;
 look.pitch=clamp(look.pitch+e.movementY*.0035,-.4,.91)
});
