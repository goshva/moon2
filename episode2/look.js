'use strict';
const look={yaw:0,pitch:0,drag:false};
function resetLook(){
 look.yaw=look.pitch=0;look.drag=false;
}
function freeMouse(){
 look.drag=false;
 if(document.pointerLockElement===renderer?.domElement)document.exitPointerLock();
}
function relative(site){
 const a=site.a-x,b=site.b-z,c=Math.cos(look.yaw),s=Math.sin(look.yaw);
 return {right:c*a+s*b,forward:c*b-s*a}
}
function orbitGround(h){
 const c=Math.cos(look.yaw),s=Math.sin(look.yaw);
 const radius=5.1*Math.cos(look.pitch);
 const a=x+s*radius,b=z-c*radius;
 const up=Math.max(h+2.85+y*.5+5.1*Math.sin(look.pitch),ground(a,b)+.6);
 cam.position.set(a,up+shake*(rand()-.5),-b);
 cam.lookAt(x-s*4.1+shake*(rand()-.5),h+y*.55+1.25-2.7*Math.sin(look.pitch),-z-c*4.1)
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
 look.yaw=(look.yaw-e.movementX*Math.max(.0045,tau/innerWidth))%tau;
 look.pitch=clamp(look.pitch+e.movementY*.0035,-.4,.91)
});
