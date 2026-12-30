'use strict';
// A single curved lunar surface. Sample spacing is sub-metre around the
// playable strip, then grows geometrically all the way past the visible limb.
function lunarSurface(){
 const terrainHeight=missionRelief();
 const field=regolith(),pixels=field.image.data;
 function relief(a,b){
  const x=a*1024,y=b*1024,u=Math.floor(x),v=Math.floor(y),t=x-u,s=y-v;
  const sample=(i,j)=>pixels[4*((i&1023)+(j&1023)*1024)+2];
  return ((sample(u,v)*(1-t)+sample(u+1,v)*t)*(1-s)+(sample(u,v+1)*(1-t)+sample(u+1,v+1)*t)*s)/255-.5
 }
 function axis(lo,hi){
  const extent=[];
  for(let i=1;i<=180;i++)extent.push(8*Math.expm1(i*.067));
  const inside=Array.from({length:2*(hi-lo)+1},(_,i)=>lo+i*.5);
  return [...extent.map(d=>lo-d).reverse(),...inside,...extent.map(d=>hi+d)]
 }
 const xs=axis(-35,35),zs=axis(-325,30);
 const geo=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1);
 const pos=geo.attributes.position;
 const radius=1737400;
 for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
  const a=xs[i],b=zs[j],dist=Math.hypot(a,b);
  const local=Math.max(0,Math.abs(a)-35,b-30,-b-325);
  const curve=-dist*dist/(radius+Math.sqrt(Math.max(0,radius*radius-dist*dist)));
  const fade=T.MathUtils.smoothstep(local,680,875);
  let elev=curve+(1-fade)*terrainHeight(a,-b);
  for(const size of [530000,54500,5200,470]){
   const weight=T.MathUtils.smoothstep(local,520,520+.022*size);
   if(weight)elev+=weight*size*.013*relief(a/size+.27,b/size+.27)
  }
  pos.setXYZ(i+j*xs.length,a,elev,b);
 }
 geo.computeVertexNormals();
 // Original warm highlands and slope shading, blended into the orbital map.
 const colors=new Float32Array(pos.count*3),step=T.MathUtils.smoothstep;
 for(let i=0;i<pos.count;i++){
  const h=pos.getY(i)*10,hi=step(h,5,140),lo=step(-h,5,140);
  const slope=step(1-geo.attributes.normal.getY(i),0,.6);
  const fade=1-.46*step(Math.hypot(pos.getX(i),pos.getZ(i)),350,850);
  colors[3*i]=fade*(.62+.18*hi-.18*lo-.22*slope);
  colors[3*i+1]=fade*(.60+.17*hi-.17*lo-.22*slope);
  colors[3*i+2]=fade*(.58+.14*hi-.15*lo-.20*slope);
 }
 geo.setAttribute('color',new T.BufferAttribute(colors,3));
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.98,fog:false});
 material.onBeforeCompile=shader=>{
  shader.uniforms.regolithMap={value:field};shader.uniforms.hatch=hatch;shader.uniforms.hatchAt=hatchAt;
  shader.vertexShader='varying vec2 site;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n site=position.xz;');
  shader.fragmentShader='varying vec2 site;uniform sampler2D regolithMap;uniform float hatch;uniform vec2 hatchAt;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    if(hatch>0. && distance(site,hatchAt)<3.05)discard;
    vec3 a=texture2D(regolithMap,site/530000.+.27).rgb;
    vec3 b=texture2D(regolithMap,site/54500.+.27).rgb;
    vec3 c=texture2D(regolithMap,site/5200.+.27).rgb;
    vec3 d=texture2D(regolithMap,site/470.+.27).rgb;
    vec3 e=texture2D(regolithMap,site/43.+.18).rgb;
    vec3 f=texture2D(regolithMap,site/4.7+.35).rgb;
    float nearSite=length(vec2(site.x,site.y-clamp(site.y,-310.,0.)));
    float albedo=.43+.28*a.b+.24*b.b+.2*c.b+.19*d.b+.22*e.b+.15*f.b;
    diffuseColor.rgb*=mix(.68,albedo,smoothstep(220.,850.,nearSite))*.94;
    
    vec2 slope=(a.rg+b.rg-1.)*smoothstep(700.,12000.,nearSite)
     +(c.rg+d.rg-1.)*smoothstep(15.,120.,nearSite)
     +.65*(e.rg+f.rg-1.);
   `)
   .replace('#include <normal_fragment_maps>',`
    normal=normalize(normal+mat3(viewMatrix)*vec3(-slope.x,0.,-slope.y)*mix(.35,1.32,smoothstep(150.,800.,nearSite)));
   `);
 };
 const floor=mesh(scene,geo,material,0,0,0);
 floor.castShadow=false;
 // Match the exact diagonal used by PlaneGeometry, even on coarse outer slopes.
 function interval(axis,x){
  let i=0,end=axis.length-1;
  while(end-i>1){
   const mid=(i+end)>>1;
   if(axis[mid]<=x)i=mid;else end=mid;
  }
  return i
 }
 return function heightAt(x,z){
  x=clamp(x,xs[0],xs.at(-1));z=clamp(z,zs[0],zs.at(-1));
  const i=interval(xs,x),j=interval(zs,z),w=xs.length,k=i+j*w;
  const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
  const b=pos.getY(k+1),c=pos.getY(k+w);
  return u+v<=1?pos.getY(k)*(1-u-v)+b*u+c*v:pos.getY(k+1+w)*(u+v-1)+b*(1-v)+c*(1-u)
 }
}

// Episode I relief, scaled to the EVA route. Keep its random stream separate.
function missionRelief(){
const WORLD_SIZE=21166,WORLD_HALF=WORLD_SIZE/2;
let seed=1976;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const craters = [], domes = [], faults = [];
const CRATER_DEPTH_MULT = 3.0;
const CRATER_TYPES = {
  simple:  { depthRatio: 0.20, rimHeight: 0.18, floorFlat: 0.10, centralPeak: 0.0,  terraceAmp: 0.0,  rimWidth: 0.22 },
  medium:  { depthRatio: 0.18, rimHeight: 0.22, floorFlat: 0.25, centralPeak: 0.05, terraceAmp: 0.05, rimWidth: 0.28 },
  complex: { depthRatio: 0.14, rimHeight: 0.15, floorFlat: 0.35, centralPeak: 0.35, terraceAmp: 0.10, rimWidth: 0.32 },
  basin:   { depthRatio: 0.08, rimHeight: 0.08, floorFlat: 0.55, centralPeak: 0.20, terraceAmp: 0.06, rimWidth: 0.38 }
};
function pickCraterType(r) { if (r < 120) return 'simple'; if (r < 450) return 'medium'; if (r < 1800) return 'complex'; return 'basin'; }
function addCrater(x, z, r) { const type = pickCraterType(r); const p = CRATER_TYPES[type]; const d = r * p.depthRatio * CRATER_DEPTH_MULT; craters.push({ x, z, r, d, type, rimHeight: p.rimHeight, floorFlat: p.floorFlat, centralPeak: p.centralPeak, terraceAmp: p.terraceAmp, rimWidth: p.rimWidth }); }
function addDome(x, z, r, height) { domes.push({ x, z, r, height }); }
function addFault(x, z, len, ang, h, w) { faults.push({ x, z, len, ang, h, w }); }

{
  for (let i = 0; i < 8; i++) addCrater((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 1800 + random() * 1800);
  for (let i = 0; i < 30; i++) addCrater((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 500 + random() * 1200);
  for (let i = 0; i < 120; i++) addCrater((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 200 + random() * 400);
  for (let i = 0; i < 800; i++) addCrater((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 60 + random() * 160);
  for (let i = 0; i < 2200; i++) addCrater((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 15 + random() * 55);
  for (let i = 0; i < 55; i++) addDome((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 150 + random() * 350, 20 + random() * 50);
  for (let i = 0; i < 15; i++) addFault((random()-0.5)*WORLD_SIZE, (random()-0.5)*WORLD_SIZE, 300 + random() * 900, random() * Math.PI, 10 + random() * 30, 60 + random() * 100);
}

const CELL_SIZE = WORLD_SIZE / 18;
const gridCols = Math.ceil(WORLD_SIZE / CELL_SIZE);
const gridRows = Math.ceil(WORLD_SIZE / CELL_SIZE);
const grid = new Array(gridCols * gridRows);
for (let i = 0; i < grid.length; i++) grid[i] = [];
for (let i = 0; i < craters.length; i++) {
  const c = craters[i];
  const totalR = c.r * (1 + c.rimWidth + 0.25);
  const minCol = Math.floor((c.x - totalR + WORLD_HALF) / CELL_SIZE);
  const maxCol = Math.floor((c.x + totalR + WORLD_HALF) / CELL_SIZE);
  const minRow = Math.floor((c.z - totalR + WORLD_HALF) / CELL_SIZE);
  const maxRow = Math.floor((c.z + totalR + WORLD_HALF) / CELL_SIZE);
  for (let col = minCol; col <= maxCol; col++) for (let row = minRow; row <= maxRow; row++) {
    const wc = ((col % gridCols) + gridCols) % gridCols;
    const wr = ((row % gridRows) + gridRows) % gridRows;
    grid[wc * gridRows + wr].push(c);
  }
}

// Bucket the additional landforms too, to keep sub-metre sampling affordable.
for(let i=0;i<grid.length;i++){
 const x=(Math.floor(i/gridRows)+.5)*CELL_SIZE-WORLD_HALF;
 const z=(i%gridRows+.5)*CELL_SIZE-WORLD_HALF;
 const nearby=(obj,r)=>Math.max(Math.abs(wrappedDelta(x-obj.x)),Math.abs(wrappedDelta(z-obj.z)))<=r+CELL_SIZE/2;
 grid[i].domes=domes.filter(d=>nearby(d,d.r));
 grid[i].faults=faults.filter(f=>nearby(f,f.len/2+f.w));
}
function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function fbmNoise(x, z) { let h = 0; const K1 = 2 * Math.PI / 4000;
  h += Math.sin(x*K1)*Math.cos(z*K1)*21.6;
  h += Math.sin(x*K1*2.3+1.3)*Math.cos(z*K1*2.1+2.1)*10.8;
  h += Math.sin(x*K1*5.1+0.7)*Math.cos(z*K1*4.7+1.5)*4.8;
  h += Math.sin(x*K1*11.3+2.7)*Math.cos(z*K1*13.1+0.3)*2.16;
  h += Math.sin(x*K1*23.7+4.1)*Math.cos(z*K1*27.3+5.9)*0.96;
  h += Math.sin(x*K1*53.1+7.3)*Math.cos(z*K1*61.7+3.1)*0.42;
  return h;
}
function wrappedDelta(d) { if (d > WORLD_HALF) d -= WORLD_SIZE; else if (d < -WORLD_HALF) d += WORLD_SIZE; return d; }
function craterHeight(c, dx, dz) {
  const d = Math.sqrt(dx*dx + dz*dz); const t = d / c.r; const outer = 1 + c.rimWidth + 0.25;
  if (t >= outer) return 0;
  let h = 0;
  if (t < 1) {
    if (t < c.floorFlat) h -= c.d;
    else { const tN = (t - c.floorFlat) / (1 - c.floorFlat); const s = smoothstep(0, 1, tN); h -= c.d * (1 - s); }
    if (c.centralPeak > 0 && t < 0.4) { const pf = 1 - smoothstep(0, 0.4, t); h += c.d * c.centralPeak * pf * pf; }
    if (c.terraceAmp > 0 && t > 0.35 && t < 0.9) { const z = smoothstep(0.35, 0.45, t) * (1 - smoothstep(0.8, 0.9, t)); h += c.d * c.terraceAmp * z * (Math.sin(t * 4 * Math.PI + c.x * 0.001) * 0.5 - 0.25); }
  }
  if (t > 0.9 && t < outer) { const rt = (t - 0.9) / (outer - 0.9); h += c.d * c.rimHeight * Math.sin(rt * Math.PI); }
  return h;
}
function domeHeight(dm, dx, dz) { const d = Math.sqrt(dx*dx + dz*dz), t = d / dm.r; if (t >= 1) return 0; return dm.height * 0.5 * (1 + Math.cos(t * Math.PI)) * (1 - smoothstep(0.7, 1, t) * 0.3); }
function faultHeight(f, dx, dz) { const cos = Math.cos(f.ang), sin = Math.sin(f.ang); const along = dx * cos + dz * sin, perp = -dx * sin + dz * cos; if (Math.abs(along) > f.len / 2) return 0; if (Math.abs(perp) / f.w >= 1.5) return 0; return f.h * (smoothstep(-1.5, 1.5, perp / f.w) - 0.5); }
function computeGroundH(x, z) {
  let h = fbmNoise(x, z);
  const wx = ((x + WORLD_HALF) % WORLD_SIZE + WORLD_SIZE) % WORLD_SIZE - WORLD_HALF;
  const wz = ((z + WORLD_HALF) % WORLD_SIZE + WORLD_SIZE) % WORLD_SIZE - WORLD_HALF;
  const col = Math.floor((wx + WORLD_HALF) / CELL_SIZE), row = Math.floor((wz + WORLD_HALF) / CELL_SIZE);
  const wc = ((col % gridCols) + gridCols) % gridCols, wr = ((row % gridRows) + gridRows) % gridRows;
  const bucket = grid[wc * gridRows + wr];
  if (bucket) for (let i = 0; i < bucket.length; i++) { const c = bucket[i]; h += craterHeight(c, wrappedDelta(x - c.x), wrappedDelta(z - c.z)); }
  for (const dm of bucket.domes) { const dx = wrappedDelta(x - dm.x), dz = wrappedDelta(z - dm.z); if (Math.abs(dx) > dm.r || Math.abs(dz) > dm.r) continue; h += domeHeight(dm, dx, dz); }
  for (const f of bucket.faults) { const dx = wrappedDelta(x - f.x), dz = wrappedDelta(z - f.z); const md = f.len / 2 + f.w; if (Math.abs(dx) > md || Math.abs(dz) > md) continue; h += faultHeight(f, dx, dz); }
  return h;
}


const scale=.1;
function raw(a,b){return scale*computeGroundH(a/scale,(b-145)/scale)}
const origin=raw(0,0);
function land(a,b){
 const across=smoothstep(14,86,Math.max(Math.abs(a),-b,b-300));
 const pad=smoothstep(0,18,Math.max(Math.abs(a)-20,b-12,-14-b));
 return (raw(a,b)-origin)*(.62+.38*across)*pad;
}
const pads=siteLayout.concat(pumpLayout,borePads).map(([a,b])=>[a,b,land(a,b)]);
return (a,b)=>{
 let h=land(a,b);
 if(Math.abs(a)<30)for(const [u,v,level] of pads){
  if(Math.abs(b-v)>8)continue;
  h+=(level-h)*(1-smoothstep(3.5,7.5,Math.hypot(a-u,b-v)));
 }
 return h;
}
}
