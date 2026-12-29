'use strict';
// A single curved lunar surface. Sample spacing is sub-metre around the
// playable strip, then grows geometrically all the way past the visible limb.
function lunarSurface(){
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
  const soften=clamp(local/48,0,1);
  const shelf=local<180?(ground(a,-b)+(rand()-.5)*.11)*(1-soften)+soften*(10+4*Math.sin(a*.025+b*.033)):0;
  let elev=curve+shelf*Math.max(0,1-local/180);
  for(const size of [530000,54500,5200,470]){
   const weight=clamp((local-10)/(.022*size),0,1);
   if(weight)elev+=weight*size*.013*relief(a/size+.27,b/size+.27)
  }
  pos.setXYZ(i+j*xs.length,a,elev,b);
 }
 geo.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:0x96959a,roughness:1,fog:false});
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
    diffuseColor.rgb*=albedo;
    
    vec2 slope=(a.rg+b.rg-1.)*smoothstep(700.,12000.,nearSite)
     +(c.rg+d.rg-1.)*smoothstep(15.,120.,nearSite)
     +.65*(e.rg+f.rg-1.);
   `)
   .replace('#include <normal_fragment_maps>',`
    normal=normalize(normal+mat3(viewMatrix)*vec3(-slope.x,0.,-slope.y)*1.32);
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
  const i=interval(xs,x),j=interval(zs,z),w=xs.length,k=i+j*w;
  const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
  const b=pos.getY(k+1),c=pos.getY(k+w);
  return u+v<=1?pos.getY(k)*(1-u-v)+b*u+c*v:pos.getY(k+1+w)*(u+v-1)+b*(1-v)+c*(1-u)
 }
}
