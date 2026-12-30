'use strict';
const minimapCanvas = document.getElementById('minimapCanvas');
const mmCtx = minimapCanvas.getContext('2d');
let mmSize = 340;
const mmDpr = Math.min(devicePixelRatio, 2);
let navVisible = true;

let radarSweepAngle = 0;
let radarSmoothedAngle = 0;

function resizeMinimap() {
  const rect = minimapCanvas.getBoundingClientRect();
  if(!rect.width)return;
  mmSize = Math.round(rect.width);
  if(minimapCanvas.width===Math.floor(mmSize*mmDpr))return;
  minimapCanvas.width  = mmSize * mmDpr;
  minimapCanvas.height = mmSize * mmDpr;
  mmCtx.setTransform(mmDpr, 0, 0, mmDpr, 0, 0);
}
new ResizeObserver(resizeMinimap).observe(minimapCanvas);

function updateMinimap(dt) {
  const below=stage>=10;
  $('radarWrap').hidden=!navVisible||!$('scan').hidden;
  $('navigation').hidden=!navVisible;
  if(!navVisible)return;
  const pump=closestPump();
  const goal=below?{a:drill.a,b:drill.b+26,name:'Клапан'}:
    stage===8?pump:stage===9?drill:surfaceGoal();
  const target=route&&stage<8?pump:goal;
  const px=x,pz=z;
  const dist=s=>Math.hypot(s.a-px,s.b-pz);
  const remaining=s=>Math.ceil(Math.max(0,dist(s)-(s.radius||0)));
  const row=(s,label)=>label+'<span>'+(s===survey&&!remaining(s)?'В зоне · E':remaining(s)+' м · '+direction(s))+'</span>';
  $('navGoal').hidden=stage===8;
  $('navGoal').innerHTML=row(goal,goal.name);
  $('navPump').hidden=below||!stage;
  $('navPump').innerHTML=row(pump,'O₂ · '+pump.name);
  if($('radarWrap').hidden)return;
  const extent=stage<7?Math.max(dist(target),dist(survey)+survey.radius):dist(target);
  const range=below?36:Math.max(stage===4?48:120,Math.ceil(extent*1.08/16)*16);
  const seconds=Math.max(0,air);
  $('radarRange').textContent=Math.ceil(range)+' M';
  $('radarMode').textContent=below?'CAVE':'WALK';
  $('radarAlt').textContent=Math.round(below?-cave.depth:y);
  $('radarNear').textContent=target===pump?'O₂':below?'VALVE':stage>=7?'LIFT':stage>=4?'ZONE':stage?'BOX':'SITE';
  $('radarDist').textContent=remaining(target);
  $('radarO2').textContent=Math.round(seconds*100/(stage?capacity():13));
  $('radarTime').textContent=[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
  if(mmSize!==minimapCanvas.clientWidth||minimapCanvas.width!==Math.floor(mmSize*mmDpr))resizeMinimap();
  const w = mmSize, h = mmSize;
  const cx = w / 2, cy = h / 2;
  const R_OUTER = w / 2 - 2;
  const R_INNER = w * 0.005;
  const RING_COUNT = 6;

  mmCtx.clearRect(0, 0, w, h);

  mmCtx.save();
  mmCtx.beginPath();
  mmCtx.arc(cx, cy, R_OUTER, 0, Math.PI * 2);
  mmCtx.clip();
  mmCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  mmCtx.lineWidth = 0.6;
  const gridStep = w / 14;
  for (let x = 0; x < w; x += gridStep) {
    mmCtx.beginPath(); mmCtx.moveTo(x, 0); mmCtx.lineTo(x, h); mmCtx.stroke();
  }
  for (let y = 0; y < h; y += gridStep) {
    mmCtx.beginPath(); mmCtx.moveTo(0, y); mmCtx.lineTo(w, y); mmCtx.stroke();
  }
  mmCtx.restore();

  mmCtx.beginPath();
  mmCtx.arc(cx, cy, R_OUTER, 0, Math.PI * 2);
  mmCtx.strokeStyle = 'rgba(255,255,255,0.55)';
  mmCtx.lineWidth = 1.2;
  mmCtx.stroke();

  mmCtx.strokeStyle = 'rgba(255,255,255,0.30)';
  mmCtx.lineWidth = 0.7;
  for (let i = 1; i <= RING_COUNT; i++) {
    const r = R_INNER + (R_OUTER - R_INNER) * (i / RING_COUNT);
    mmCtx.beginPath();
    mmCtx.arc(cx, cy, r, 0, Math.PI * 2);
    mmCtx.stroke();
  }

  mmCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  mmCtx.lineWidth = 0.6;
  for (let a = 0; a < 360; a += 10) {
    const rad = (a - 90) * Math.PI / 180;
    const x1 = cx + Math.cos(rad) * R_INNER;
    const y1 = cy + Math.sin(rad) * R_INNER;
    const x2 = cx + Math.cos(rad) * R_OUTER;
    const y2 = cy + Math.sin(rad) * R_OUTER;
    mmCtx.beginPath();
    mmCtx.moveTo(x1, y1);
    mmCtx.lineTo(x2, y2);
    mmCtx.stroke();
  }

  mmCtx.fillStyle = 'rgba(255,255,255,0.75)';
  mmCtx.font = `${Math.max(8, w * 0.028)}px ui-monospace, monospace`;
  mmCtx.textAlign = 'center';
  mmCtx.textBaseline = 'middle';
  for (let a = 0; a < 360; a += 10) {
    const rad = (a - 90) * Math.PI / 180;
    const labelR = R_OUTER - w * 0.045;
    const tx = cx + Math.cos(rad) * labelR;
    const ty = cy + Math.sin(rad) * labelR;
    const label = a === 0 ? '0' : String(a);
    mmCtx.fillText(label, tx, ty);
  }

  radarSweepAngle = (radarSweepAngle + 84*dt) % 360;
  const sweepRad = (radarSweepAngle - 90) * Math.PI / 180;
  const sweepWidth = 55 * Math.PI / 180;

  const sweepGrad = mmCtx.createRadialGradient(cx, cy, R_INNER, cx, cy, R_OUTER);
  sweepGrad.addColorStop(0.0, 'rgba(255,255,255,0.45)');
  sweepGrad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  sweepGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');

  mmCtx.beginPath();
  mmCtx.moveTo(cx, cy);
  mmCtx.arc(cx, cy, R_OUTER, sweepRad - sweepWidth / 2, sweepRad + sweepWidth / 2);
  mmCtx.closePath();
  mmCtx.fillStyle = sweepGrad;
  mmCtx.fill();

  mmCtx.beginPath();
  mmCtx.moveTo(cx, cy);
  mmCtx.lineTo(
    cx + Math.cos(sweepRad + sweepWidth / 2) * R_OUTER,
    cy + Math.sin(sweepRad + sweepWidth / 2) * R_OUTER
  );
  mmCtx.strokeStyle = 'rgba(255,255,255,0.9)';
  mmCtx.lineWidth = 1.5;
  mmCtx.shadowColor = 'rgba(255,255,255,0.9)';
  mmCtx.shadowBlur = 8;
  mmCtx.stroke();
  mmCtx.shadowBlur = 0;

  let angDiff = (-look.yaw) - radarSmoothedAngle;
  while (angDiff > Math.PI) angDiff -= 2 * Math.PI;
  while (angDiff < -Math.PI) angDiff += 2 * Math.PI;
  radarSmoothedAngle += angDiff * (1-Math.exp(-12*dt));
  const cosA = Math.cos(radarSmoothedAngle);
  const sinA = Math.sin(radarSmoothedAngle);
  const R_PX = R_OUTER - w * 0.02;

  function project(worldX, worldZ) {
    const dx = worldX - px;
    const dz = worldZ - pz;
    const rx = dx * cosA - dz * sinA;
    const rz = dx * sinA + dz * cosA;
    const dist = Math.hypot(rx, rz);
    if (dist > range) return { x: 0, y: 0, inside: false };
    return {
      x: cx + (rx / range) * R_PX,
      y: cy - (rz / range) * R_PX,
      inside: true
    };
  }

  function drawCross(x, y, color, size) {
    mmCtx.save();
    mmCtx.strokeStyle = color;
    mmCtx.lineWidth = 2;
    mmCtx.shadowColor = color;
    mmCtx.shadowBlur = 6;
    const s = size * 3;
    mmCtx.beginPath();
    mmCtx.moveTo(x - s, y); mmCtx.lineTo(x + s, y);
    mmCtx.moveTo(x, y - s); mmCtx.lineTo(x, y + s);
    mmCtx.stroke();
    mmCtx.restore();
  }

  function mark(s,color,size){
    const p=project(s.a,s.b);
    if(p.inside)drawCross(p.x,p.y,color,size);
  }
  if(stage<7){
    const p=project(survey.a,survey.b),r=survey.radius*R_PX/range;
    mmCtx.save();
    mmCtx.beginPath();mmCtx.arc(p.x,p.y,r,0,tau);
    mmCtx.fillStyle='rgba(34,224,220,.25)';mmCtx.fill();
    mmCtx.clip();
    mmCtx.strokeStyle='rgba(92,255,255,.36)';mmCtx.lineWidth=1;
    mmCtx.beginPath();
    for(let i=-2*r;i<2*r;i+=6){
      mmCtx.moveTo(p.x+i-r,p.y+r);mmCtx.lineTo(p.x+i+r,p.y-r)
    }
    mmCtx.stroke();mmCtx.restore();
    mmCtx.save();mmCtx.beginPath();mmCtx.arc(p.x,p.y,r,0,tau);
    mmCtx.strokeStyle='#65fff6';mmCtx.lineWidth=1.6;mmCtx.setLineDash([5,3]);mmCtx.stroke();mmCtx.restore();
    for(const crate of sites.slice(1))if(!crate.taken&&crate!==target)mark(crate,'#ff9944',2);
  }
  if(!below&&stage)for(const d of depots)mark(d,'#639fff',2.5);
  // Fixed player chevron, the map turns with the camera.
  mmCtx.beginPath();mmCtx.moveTo(cx,cy-7);mmCtx.lineTo(cx+5,cy+5);
  mmCtx.lineTo(cx,cy+3);mmCtx.lineTo(cx-5,cy+5);mmCtx.closePath();
  mmCtx.fillStyle='white';mmCtx.fill();
  if(target===survey)return;
  mark(target,target===pump?'#74b9ff':'#ff4242',4);
  const selected=project(target.a,target.b);
  mmCtx.strokeStyle='white';mmCtx.lineWidth=1.3;
  mmCtx.beginPath();mmCtx.arc(selected.x,selected.y,9,0,Math.PI*2);mmCtx.stroke();
}
