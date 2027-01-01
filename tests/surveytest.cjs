const path=require('node:path');
const output=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'moon2-'));
console.log('Screenshots',output);
const {chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
const p=await browser.newPage({viewport:{width:1200,height:700}});
p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,1200)));
await p.addInitScript(()=>window.requestAnimationFrame=()=>0)
await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../episode2/index.html')).href)
const shot=name=>process.env.FAST?null:p.screenshot({path:path.join(output,name+'.jpg'),quality:90});
await p.evaluate(fast=>{ $('start').click();if(fast)renderer.render=()=>{};frame(.04) },!!process.env.FAST)

await p.evaluate(()=>{begin();flight.alt=4.5;flight.speed=7.8;flight.clock=29;frame(.01);brake();frame(.05);frame(.05);frame(.05);if(!dust.spray.visible)throw Error('dust')})
await shot('spray')
console.log(await p.evaluate(()=>{
 const logs=[],render=renderer.render;renderer.render=()=>{};
 for(const fps of [30,60,90]){
  const dt=1/fps;
  begin();releasePilot();rig.freeze(0);state='play';
  keys.add('KeyW');keys.add('ShiftLeft');
  while(!stage&&state==='play'&&time<13){
   if(!y&&[17,40,62].some(b=>b-z<5&&b>z))vy=5.1;
   frame(dt)
  }
  if(!stage)throw Error('printer '+fps+' '+z+' '+air);
  const arrival=time,start=z;
  keys.clear();
  for(let n=0;n<fps/2;n++)frame(dt);
  if(z-start>.55||motion.vz!==0)throw Error('sliding');
  const stop=z-start;keys.add('KeyS');frame(dt);
  if(Math.abs(pilot.rotation.y)>12.01*dt)throw Error('turn');
  logs.push({fps,arrival,stop})
 }
 renderer.render=render;
 return logs
}))
await p.evaluate(()=>{begin(true);z=96;keys.add('KeyW');keys.add('ShiftLeft');for(let i=0;i<8;i++)frame(.04);look.yaw=1.5;orbitGround(ground(x,z),.01);renderer.render(scene,cam)})
await shot('stride')

await p.evaluate(()=>{begin();flight.alt=100;frame(.01);cam.position.set(.22,flight.foreground.position.y+1.79,.49);cam.lookAt(0,flight.foreground.position.y+1.57,0);renderer.render(scene,cam)})
await shot('hair')
await p.evaluate(()=>{cam.position.set(.2,flight.foreground.position.y+1.7,-.5);cam.lookAt(0,flight.foreground.position.y+1.57,0);renderer.render(scene,cam)})
await shot('face')

console.log(await p.evaluate(()=>{
 const logs=[];const render=renderer.render;renderer.render=()=>{};
 for(const fps of [30,60,90])for(const reaction of [0,.2,.3,.4]){
  begin();keys.add('KeyA');keys.add('KeyW');let delay=0,dt=1/fps;
  while(state==='drop'&&flight.clock<41){
   if(!$('radarWrap').hidden||!$('navigation').hidden||flight.px||flight.pz||pilot.rotation.z||pilot.rotation.x)throw Error('drift or early radar')
   if(flight.speed>1.01*aim(flight.alt)){delay+=dt;if(delay>=reaction){brake();delay=0}}else delay=0;
   frame(dt);
  }
  if(state!=='play')throw Error('landing');
  logs.push([fps,reaction,state,flight.clock.toFixed(2),flight.speed.toFixed(2),flight.fuel]);
  if(state==='play'&&($('radarWrap').hidden||flight.ice||!flight.loose))throw Error('touchdown');
  if(state==='dead')$('veil').hidden=true
 }
 renderer.render=render;
 begin();flight.alt=134;flight.clock=23;flight.speed=34;frame(.01);
 return logs;
}))
await p.evaluate(()=>{begin(true);x=0;z=105;frame(.01)})
await shot('route')
await p.evaluate(()=>{for(const s of sites.slice(1)){x=s.a;z=s.b;frame(.01)}x=survey.a;z=survey.b-19;frame(.01)})
await shot('zone')
console.log(await p.evaluate(()=>{
 const logs=[];const render=renderer.render;renderer.render=()=>{};
 for(const d of depots){
  begin(true);x=d.a;z=d.b;air=capacity();frame(.02);
  if(cave.count)throw Error('premature pickup');
  keys.add('KeyE');frame(.02);
  logs.push([d.name,air,cave.count,cave.bottles.every(b=>b.visible)]);
  if(cave.count!==2)throw Error('missing bottles')
 }
 for(const i of [0,1,2]){
  begin(true);locateCave(i);
  for(const j of [[1,2,3],[3,2,1],[2,1,3]][i]){
   x=sites[j].a;z=sites[j].b;frame(.02);frame(.02);
  }
  if(stage!==4||drill.g.visible)throw Error('assembly');
  // Scan away from O2 stations, where E also picks up both cylinders.
  const side=Math.sign(drill.a-survey.a)||1;
  x=survey.a+19*side;z=survey.b;
  if(distanceTo(closestPump())<3.2)x=survey.a-19*side;
  keys.add('KeyE');frame(.03);
  if(scan||drill.g.visible)throw Error('outside');
  x=drill.a;z=drill.b-1;
  for(let j=0;j<120;j++)frame(.03);
  if(stage!==7||!drill.g.visible)throw Error('scan '+stage);
  x=drill.a;z=drill.b-1;
  keys.clear();keys.add('KeyF');scan=.995;frame(.04);
  if(stage!==8)throw Error('bore '+stage);
  const d=closestPump();keys.clear();x=d.a;z=d.b;air=capacity();frame(.03);
  if(cave.count!==2||stage!==9||air!==150)throw Error('auto pickup '+stage+' '+cave.count);
  x=drill.a;z=drill.b;keys.add('KeyE');
  for(let n=0;n<230&&stage<11;n++)frame(.03);
  if(stage!==11||cave.depth!==18)throw Error('lift');
  keys.add('KeyW');
  for(let n=0;n<190&&z<drill.b+24;n++)frame(.03);
  keys.clear();keys.add('KeyE');
  for(let n=0;n<245&&state==='play';n++)frame(.03);
  logs.push([i,hatchAt.value.toArray(),cave.root.position.toArray(),d.name,state,cave.fill]);
  if(state!=='won')throw Error('fill '+stage+' '+state);
  $('veil').hidden=true
 }
 renderer.render=render;
 begin(true);x=2;z=213;frame(.01);
 return logs
}))
}finally{await browser.close()}})()