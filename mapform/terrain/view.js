// Shared engine for every area. An area folder holds:
//  meta.json     size, contour interval, legend and hills
//  grid.txt      elevations in decimeters (base64 gzip)
//  contours.txt  contour lines traced from the area's 5 m DEM (base64 gzip), every fifth line first
// Positions are meters from the north-west corner of the grid.
const dir=document.body.dataset.dir,V=document.body.dataset.v
const M=await (await fetch(dir+'meta.json?v='+V)).json()
const{W,H,cell,interval}=M,CX=W*cell/2,CY=H*cell/2,HILLS=M.hills
// The scene is scaled so that every area has about the same size on screen as San Francisco (14 km).
const K=Math.max(W,H)*cell/14150,KM=1/(1000*K),LEVELS=Math.floor(M.max/interval),fine=interval+' m'
const VIEWS={
 lines:{t:'Lines',s:M.major?`Contours every ${interval*5}\u00a0m, and every ${interval}\u00a0m up close.`:`A contour line for every ${interval} m of height.`,yaw:-.5,pitch:1.02,ex:3},
 ripple:{t:'Ripple',s:'Tap anywhere to send a ripple from that spot.',yaw:-.35,pitch:.85,ex:3},
 blocks:{t:'Blocks',s:'Each layer of blocks is 30 m of height.',yaw:-.6,pitch:.98,ex:3},
 color:{t:'Color',s:'Low ground is blue, high ground is orange.',yaw:0,pitch:0,ex:3}}
if(M.yaw!=null)for(const v of['lines','ripple','blocks']){VIEWS[v].yaw=M.yaw;VIEWS[v].pitch-=.08}
const $=id=>document.getElementById(id),cv=$('gl'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches
const fail=m=>{$('wait').hidden=false;$('waitText').textContent=m}
let got=0
async function load(name){
 const r=await fetch(dir+name+'?v='+V);if(!r.ok)throw Error(name+' '+r.status)
 const rd=r.body.getReader(),dec=new TextDecoder();let text=''
 for(;;){const{done,value}=await rd.read();if(done)break;text+=dec.decode(value,{stream:true});got+=value.length
  $('waitText').textContent=`Loading ${M.label}… ${Math.min(99,Math.round(got/M.bytes*100))}%`}
 const bytes=Uint8Array.from(atob(text.trim()),c=>c.charCodeAt(0))
 return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
const gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
if(!gl)fail('This view needs WebGL 2, which this browser does not offer.')
else Promise.all([load('grid.txt'),load('contours.txt')]).then(start).catch(e=>{console.error(e);fail('The elevation data did not load. Check your connection and reload.')})

function start([gb,cb]){
 // decode
 const grid=new Uint16Array(W*H),n=W*H
 for(let y=0,i=0;y<H;y++)for(let x=0,v=0;x<W;x++,i++){v=(v+(gb[i]|gb[i+n]<<8))&65535;grid[i]=v}
 if(M.zq){for(let i=W;i<n;i++)grid[i]=grid[i]+grid[i-W]&65535;for(let i=0;i<n;i++)grid[i]*=M.zq}
 const dv=new DataView(cb.buffer,cb.byteOffset),nl=dv.getUint32(0,true),nv=dv.getUint32(4,true)
 let o=8;const col=k=>{const a=new Uint16Array(k);for(let i=0;i<k;i++)a[i]=cb[o+i]|cb[o+k+i]<<8;o+=2*k;return a}
 const lev=col(nl),len=col(nl),dx=col(nv),dy=col(nv),verts=new Uint16Array(nv*4)
 for(let l=0,i=0;l<nl;l++)for(let k=0,x=0,y=0;k<len[l];k++,i++){x=(x+dx[i])&65535;y=(y+dy[i])&65535;verts.set([x,y,lev[l],k===len[l]-1?1:0],i*4)}
 const hAt=(x,y)=>{ // meters, bilinear
  x=x/cell-.5;y=y/cell-.5;const i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=W-1||j>=H-1)return 0
  const a=x-i,b=y-j,p=j*W+i;return((grid[p]*(1-a)+grid[p+1]*a)*(1-b)+(grid[p+W]*(1-a)+grid[p+W+1]*a)*b)/10}

 // GL helpers
 const COMMON=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform mat4 uVP;uniform vec3 uEye;uniform float uEx,uTop,uR,uFade,uT;uniform vec2 uO;uniform int uMode;uniform usampler2D uG;
const vec2 C=vec2(${CX}.,${CY}.);
float tx(ivec2 p){return float(texelFetch(uG,clamp(p,ivec2(0),ivec2(${W-1},${H-1})),0).r)*.1;}
float hgt(vec2 m){vec2 q=m/${cell}.-.5;ivec2 i=ivec2(floor(q));vec2 f=fract(q);
 return mix(mix(tx(i),tx(i+ivec2(1,0)),f.x),mix(tx(i+ivec2(0,1)),tx(i+ivec2(1,1)),f.x),f.y);}
float bump(float d){return uMode==1?uFade*${(45*Math.min(2.5,K)).toFixed(2)}*exp(-pow((d-uR)/${(280*K).toFixed(1)},2.)):0.;}
vec3 world(vec2 m,float z){return vec3(m.x-C.x,C.y-m.y,z*uEx)*${KM.toExponential(6)};}
`
 function prog(vs,fs){
  const p=gl.createProgram()
  for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const h=gl.createShader(t);gl.shaderSource(h,COMMON+s);gl.compileShader(h)
   if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h))
   gl.attachShader(p,h)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const u={};for(let i=0,c=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<c;i++){const a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}
  return{p,u}
 }
 const RIM=`vec3 rim(vec3 c,float d){if(uMode!=1)return c;float w=fwidth(d);float a=1.-smoothstep(w*.9,w*2.,abs(d-uR));
 float g=exp(-abs(d-uR)/${(260*K).toFixed(1)})*.22;return c+vec3(1.,.42,.12)*uFade*max(a,g);}`
 const sea=prog(`in vec2 a;out vec2 m;void main(){m=C+a*${(40000*K).toFixed(1)};gl_Position=uVP*vec4(world(m,-1.),1.);}`,
 `in vec2 m;out vec4 o;${RIM}
 void main(){vec3 c=uMode==3?vec3(.035,.075,.17):vec3(.016,.027,.036);
 if(uMode!=3){vec2 k=m/${K>2?'5000':'1000'}.;vec2 w=fwidth(k);vec2 g=1.-smoothstep(w*.5,w*1.4,abs(fract(k-.5)-.5));
  float far=1.-smoothstep(${(7000*K).toFixed(1)},${(15000*K).toFixed(1)},distance(m,C));c+=vec3(.10,.14,.17)*max(g.x,g.y)*far*.75;}
 o=vec4(rim(c,distance(m,uO)),1.);}`)
 const S=Math.max(30,Math.ceil(Math.max(W,H)*cell/900/cell)*cell),NX=Math.floor(W*cell/S)+1,NY=Math.floor(H*cell/S)+1
 const land=prog(`out vec2 m;out float z;void main(){int i=gl_VertexID;m=vec2(float(i%${NX}),float(i/${NX}))*${S}.;
 float h=hgt(m);z=h;h=min(h,uTop);gl_Position=uVP*vec4(world(m,(uMode==3?h:h-${(S/10).toFixed(1)})+(h>0.?bump(distance(m,uO)):0.)),1.);}`,
 `in vec2 m;in float z;out vec4 o;${RIM}
 vec3 ramp(float t){vec3 s[6]=vec3[6](vec3(24,53,127),vec3(91,134,214),vec3(223,234,240),vec3(243,199,155),vec3(232,122,48),vec3(201,74,18));
 float p[6]=float[6](0.,.22,.42,.6,.8,1.);vec3 c=s[0];for(int i=0;i<5;i++)c=mix(c,s[i+1],clamp((t-p[i])/(p[i+1]-p[i]),0.,1.));return c/255.;}
 void main(){float h=hgt(m);if(h<.05&&z<.3)discard;
 vec2 e=vec2(${(cell*1.5).toFixed(1)},0.);vec3 n=normalize(vec3(hgt(m-e.xy)-hgt(m+e.xy),hgt(m+e.yx)-hgt(m-e.yx),${(cell*3).toFixed(1)}/uEx));
 float l=max(0.,dot(n,normalize(vec3(-1.,1.,1.4))));vec3 c;
 if(uMode==3){c=ramp(sqrt(clamp(h/${M.max.toFixed(1)},0.,1.)))*mix(.62,1.12,l);}
 else c=vec3(.022,.034,.044)+vec3(.03,.042,.05)*l;
 o=vec4(rim(c,distance(m,uO)),1.);}`)
 const line=prog(`in vec4 a;in vec4 b;uniform vec2 uPx;uniform float uW,uFine,uMaj;out vec4 c;out float e;
 void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 A=a.xy*${M.unit.toFixed(2)},B=b.xy*${M.unit.toFixed(2)};float L=a.z,z=L*${interval}.;
 float q=uMode==0?clamp(uT*${(LEVELS/2.2).toFixed(2)}-L,0.,6.)/6.:1.;q=1.-pow(1.-q,3.);float drop=(1.-q)*${(90*K).toFixed(1)};
 vec3 pa=world(A,z+drop+bump(distance(A,uO))),pb=world(B,z+drop+bump(distance(B,uO)));
 pa+=normalize(uEye-pa)*${(S*1.5*KM).toFixed(5)};pb+=normalize(uEye-pb)*${(S*1.5*KM).toFixed(5)};
 vec4 ca=uVP*vec4(pa,1.),cb=uVP*vec4(pb,1.);
 if(a.w>.5||ca.w<.05||cb.w<.05||q<=0.){gl_Position=vec4(2.,2.,2.,1.);c=vec4(0.);e=0.;return;}
 vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uPx;d=length(d)<1e-4?vec2(1.,0.):normalize(d);vec2 nn=vec2(-d.y,d.x);
 vec4 v=k.x<.5?ca:cb;float w=uW*.5+.7;v.xy+=(nn*(k.y*2.-1.)*w+d*(k.x*2.-1.)*.3)/uPx*2.*v.w*.5;gl_Position=v;e=(k.y*2.-1.)*w;
 bool major=mod(L,5.)<.5;float al=major?1.:uFine;vec3 col=mix(vec3(.42,.55,.64),vec3(.97,.98,1.),smoothstep(0.,${(LEVELS*.7).toFixed(1)},L));
 if(uMode==1){float D=distance(k.x<.5?A:B,uO),s=uR-D;float near=exp(-max(s,0.)/${(900*K).toFixed(1)});
  al*=(s>0.?1.:0.)*mix(.5,1.,near)*uFade;col=mix(col,vec3(1.,.5,.2),near*.75);}
 if(uMode==3){col=vec3(.05,.1,.24);al*=major?.55*uMaj:.32;}
 c=vec4(col,al*q);}`,
 `in vec4 c;in float e;uniform float uW;out vec4 o;void main(){float a=c.a*clamp(uW*.5+.5-abs(e),0.,1.);if(a<.004)discard;o=vec4(c.rgb,a);}`)
 const block=prog(`in vec3 p;in vec3 n;in vec4 i;out vec3 N;out float z,top,r;
 void main(){float lay=1.+floor(i.z/30.),s=clamp((uT-i.w*.5)*${(M.max/30/3).toFixed(2)},0.,lay),f=fract(s);f=1.-pow(1.-f,3.);
 top=min(lay,floor(s)+f)*30.;r=i.w;z=p.z*top;N=n;vec3 w=world(i.xy+p.xy*vec2(1.,-1.)*${(M.block*.84).toFixed(1)},z);
 gl_Position=s<=0.?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);}`,
 `in vec3 N;in float z,top,r;out vec4 o;void main(){float t=smoothstep(0.,${M.max.toFixed(1)},top);
 vec3 c=mix(vec3(.17,.25,.34),vec3(.80,.83,.83),pow(t,.75));c*=.88+.24*r;
 if(N.z>.5)c=mix(c*1.35,vec3(.97,.98,.96),.18+.5*t);
 else{c*=N.y<-.5?.62:(abs(N.x)>.5?.42:.34);float k=z/30.,w=fwidth(k);float g=1.-smoothstep(w*.6,w*1.6,abs(fract(k+.5)-.5));
  c*=1.-.6*g*(1.-smoothstep(.12,.45,w));}
 o=vec4(c,1.);}`)

 const buf=(d,t=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b}
 const vao=f=>{const v=gl.createVertexArray();gl.bindVertexArray(v);const r=f();gl.bindVertexArray(null);return Object.assign(v,r)}
 const at=(p,name,size,type,stride,off,div=0)=>{const l=gl.getAttribLocation(p.p,name);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,type,false,stride,off);gl.vertexAttribDivisor(l,div)}
 const vSea=vao(()=>{buf(new Float32Array([-1,-1,1,-1,-1,1,1,1]));at(sea,'a',2,gl.FLOAT,0,0)})
 const vLand=vao(()=>{ // only triangles that touch land
  const ix=[],h30=new Float32Array(NX*NY);for(let i=0;i<NX*NY;i++)h30[i]=hAt((i%NX)*S,(i/NX|0)*S)
  for(let y=0;y<NY-1;y++)for(let x=0;x<NX-1;x++){const a=y*NX+x;if(h30[a]||h30[a+1]||h30[a+NX]||h30[a+NX+1])ix.push(a,a+1,a+NX,a+1,a+NX+1,a+NX)}
  buf(new Uint32Array(ix),gl.ELEMENT_ARRAY_BUFFER);return{n:ix.length}})
 const vLine=vao(()=>{buf(verts);at(line,'a',4,gl.UNSIGNED_SHORT,8,0,1);at(line,'b',4,gl.UNSIGNED_SHORT,8,8,1)})
 const vBlock=vao(()=>{
  const F=[[0,0,1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]],q=[]
  for(const N of F){const c=N[2]?[[-.5,-.5,1],[.5,-.5,1],[.5,.5,1],[-.5,.5,1]]:N[0]?[[N[0]/2,-.5,0],[N[0]/2,.5,0],[N[0]/2,.5,1],[N[0]/2,-.5,1]]:[[-.5,N[1]/2,0],[.5,N[1]/2,0],[.5,N[1]/2,1],[-.5,N[1]/2,1]]
   for(const k of[0,1,2,0,2,3])q.push(...c[k],...N)}
  buf(new Float32Array(q));at(block,'p',3,gl.FLOAT,24,0);at(block,'n',3,gl.FLOAT,24,12)
  const I=[],b=M.block/cell;for(let y=0;y+b<=H;y+=b)for(let x=0;x+b<=W;x+=b){let s=0,c=0;for(let j=0;j<b;j++)for(let k=0;k<b;k++){const v=grid[(y+j)*W+x+k];if(v){s+=v;c++}}
   if(c>b*b/2){const v=Math.sin(x*12.9898+y*78.233)*43758.5453;I.push((x+b/2)*cell,(y+b/2)*cell,s/c/10,v-Math.floor(v))}}
  buf(new Float32Array(I));at(block,'i',4,gl.FLOAT,0,0,1);return{n:I.length/4}})
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,W,H,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,grid)
 for(const [k,v] of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)

 // camera: target on the ground (km), distance, pitch 0 = straight down
 const FOV=.6;let view='lines',ex=3,cam,from,goal,moveT=1,drift=true,t0=0,now=0,origin=M.origin,dirty=true,names=true,vp,eye
 const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
 function matrices(){
  const{x,y,d,yaw,pitch}=cam,sp=Math.sin(pitch),cp=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw)
  const R=[cy,sy,0],U=[-sy*cp,cy*cp,sp],B=[sy*sp,-cy*sp,cp]
  eye=[x+B[0]*d,y+B[1]*d,B[2]*d]
  const dot=a=>-(a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2])
  const V=[R[0],U[0],B[0],0,R[1],U[1],B[1],0,R[2],U[2],B[2],0,dot(R),dot(U),dot(B),1]
  const f=1/Math.tan(FOV/2),a=innerWidth/innerHeight,N=Math.max(.01,d*.03),Fz=d+80
  vp=mul([f/a,0,0,0,0,f,0,0,0,0,(Fz+N)/(N-Fz),-1,0,0,2*Fz*N/(N-Fz),0],V)
  cam.R=R;cam.U=U;cam.B=B
 }
 // sample points of the city, used to frame it between the title and the dock
 const TOP=M.max*KM*1.06,shape=[],sk=Math.ceil(Math.max(W,H)/56);for(let y=0;y<H;y+=sk)for(let x=0;x<W;x+=sk)if(grid[y*W+x])shape.push([(x*cell-CX)*KM,(CY-y*cell)*KM,grid[y*W+x]/10])
 function home(v){
  const p=VIEWS[v],keep=cam,wide=innerHeight<460,h1=$('say').getBoundingClientRect().bottom,L=12,Rt=innerWidth-12
  const T=(innerWidth>900||wide?20:h1)+34,B=$('dock').getBoundingClientRect().top-12
  cam={x:0,y:0,d:40,yaw:p.yaw,pitch:p.pitch}
  for(let i=0;i<14;i++){
   matrices();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
   for(const q of shape){const c=proj([q[0],q[1],q[2]*ex*KM]);if(!c)continue;x0=Math.min(x0,c[0]);x1=Math.max(x1,c[0]);y0=Math.min(y0,c[1]);y1=Math.max(y1,c[1])}
   pan((L+Rt)/2-(x0+x1)/2,(T+B)/2-(y0+y1)/2)
   cam.d=Math.min(80,cam.d*Math.max((x1-x0)/(Rt-L),(y1-y0)/Math.max(80,B-T)))}
  const g={...cam};cam=keep;return g
 }
 const ground=(px,py)=>{ // ray through a screen point
  const t=Math.tan(FOV/2),a=(px/innerWidth*2-1)*t*innerWidth/innerHeight,b=(1-py/innerHeight*2)*t
  return[0,1,2].map(i=>cam.R[i]*a+cam.U[i]*b-cam.B[i])}
 const m2=(p)=>[p[0]/KM+CX,CY-p[1]/KM]
 function hit(px,py){ // first terrain or sea point under the screen point
  const r=ground(px,py);if(r[2]>=-1e-4)return null
  const zt=TOP*ex,s0=Math.max(0,(zt-eye[2])/r[2]),s1=-eye[2]/r[2]
  for(let i=0;i<=700;i++){const s=s0+(s1-s0)*i/700,p=eye.map((e,k)=>e+r[k]*s),[x,y]=m2(p),h=hAt(x,y);if(p[2]<=h*ex*KM+1e-6)return{x,y,h}}
  return null}
 const seen=(w)=>{for(let i=2;i<60;i++){const f=i/60*.985,p=w.map((v,k)=>eye[k]+(v-eye[k])*f);if(p[2]>TOP*ex)continue;const[x,y]=m2(p);if(hAt(x,y)*ex*KM>p[2]+.03)return false}return true}
 const proj=w=>{const c=[0,1,3].map(r=>vp[r]*w[0]+vp[4+r]*w[1]+vp[8+r]*w[2]+vp[12+r]);return c[2]<.05?null:[(c[0]/c[2]+1)/2*innerWidth,(1-c[1]/c[2])/2*innerHeight]}
 const el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e},ft=h=>Math.round(h*3.28084)
 const tags=HILLS.map(([n,x,y,h,rough])=>{const e=el('span'),b=el('b',n),p=el('i');b.append(el('small',Math.round(h)+' m'));e.append(b);$('names').append(p,e);return{e,p,n,x,y,h,rough}})
 let picked=null
 let tagSize
 function label(){
  tagSize??=tags.map(t=>[t.e.offsetWidth,t.e.offsetHeight])
  const wide=innerWidth>=1000&&!$('hills').hidden?innerWidth-330:innerWidth,used=[],dock=$('dock').getBoundingClientRect(),hd=document.querySelector('header').getBoundingClientRect(),order=picked?[picked,...tags.filter(t=>t!==picked)]:tags
  for(const t of tags){
   const top=view==='blocks'?(1+Math.floor(t.h/30))*30:t.h,p=proj(t.w=[(t.x-CX)*KM,(CY-t.y)*KM,top*ex*KM])
   t.at=p&&p[0]>0&&p[0]<innerWidth&&p[1]>0&&p[1]<innerHeight&&(t===picked||seen(t.w))?p:null
   t.p.style.visibility=t.at&&names?'visible':'hidden'
   if(t.at)t.p.style.transform=`translate(${p[0]}px,${p[1]}px) scale(${cam.d>18?.6:1})`}
  for(const t of order){
   const p=t.at,[a,b]=tagSize[tags.indexOf(t)]
   let ok=!!p&&(names||t===picked)&&p[0]>a/2&&p[0]<wide-a/2&&p[1]>b&&p[1]<dock.top&&!(p[1]-b<hd.bottom&&p[0]-a/2<hd.right)
   if(ok){const q=[p[0]-a/2-4,p[1]-b-2,p[0]+a/2+4,p[1]+2];ok=!used.some(u=>q[0]<u[2]&&q[2]>u[0]&&q[1]<u[3]&&q[3]>u[1]);if(ok)used.push(q)}
   t.e.style.visibility=ok?'visible':'hidden';t.e.classList.toggle('on',t===picked)
   if(ok)t.e.style.transform=`translate(${p[0]-a/2}px,${p[1]-b}px)`}
 }
 // fly to a hill, keeping the current angle
 function go(t){
  const keep=cam,dk=$('dock').getBoundingClientRect(),y=(document.querySelector('header').getBoundingClientRect().bottom+dk.top)/2+30
  cam={...keep,d:Math.max(1.6,4.2/Math.sqrt(K))};if(view!=='color'&&cam.pitch<.3)cam.pitch=VIEWS[view].pitch
  const top=view==='blocks'?(1+Math.floor(t.h/30))*30:t.h
  for(let i=0;i<8;i++){matrices();const p=proj([(t.x-CX)*KM,(CY-t.y)*KM,top*ex*KM]);if(!p){cam.x=(t.x-CX)*KM;cam.y=(CY-t.y)*KM;continue}pan((innerWidth>=1000&&!$('hills').hidden?innerWidth-330:innerWidth)/2-p[0],y-p[1])}
  goal={...cam};cam=keep;from={...keep};drift=false;picked=t;$('tip').hidden=true
  if(calm){cam={...goal};moveT=1}else moveT=0
  dirty=true
 }
 $('count').textContent=HILLS.length+(M.short||' hills, highest first')
 for(const t of [...tags].sort((a,b)=>b.h-a.h)){const li=el('li'),b=el('button');b.append(el('strong',t.n),el('span',(t.rough?'≈ ':'')+Math.round(t.h)+' m'),el('span',ft(t.h)+' ft'));b.onclick=()=>{go(t);if(innerWidth<1000)hillsOpen(false)};li.append(b);$('list').append(li)}
 function hillsOpen(o){$('hills').hidden=!o;$('hillBtn').setAttribute('aria-expanded',o);dirty=true}
 $('hillBtn').onclick=()=>hillsOpen($('hills').hidden)
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('hills').hidden){hillsOpen(false);$('hillBtn').focus()}})
 // drawing
 const SPEED=2600*K
 function draw(){
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr)
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  matrices()
  const mode=['lines','ripple','blocks','color'].indexOf(view),t=calm?1e3:(now-t0)/1000
  let R=1e6,fade=1,live=false
  if(mode===1&&!calm){const far=Math.max(...[[0,0],[W*cell,0],[W*cell,H*cell],[0,H*cell]].map(c=>Math.hypot(c[0]-origin[0],c[1]-origin[1])))
   const run=far/SPEED,cyc=run+3.2,k=t%cyc;R=k*SPEED+60*K;fade=k<run+2?1:Math.max(0,1-(k-run-2)/1.1);live=true}
  const top=mode===0?Math.max(0,(t*LEVELS/2.2-3)*interval):1e4
  if(mode===0&&t<3||mode===2&&t<4.2)live=true
  gl.viewport(0,0,w,h);gl.clearColor(.016,.027,.036,1);if(mode===3)gl.clearColor(.035,.075,.17,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST)
  const use=s=>{gl.useProgram(s.p);const u=s.u;gl.uniformMatrix4fv(u.uVP,false,vp);u.uEye&&gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uEx,ex);u.uTop&&gl.uniform1f(u.uTop,top)
   u.uR&&gl.uniform1f(u.uR,R);u.uFade&&gl.uniform1f(u.uFade,fade);u.uT&&gl.uniform1f(u.uT,t);u.uO&&gl.uniform2fv(u.uO,origin);u.uMode&&gl.uniform1i(u.uMode,mode);u.uG&&gl.uniform1i(u.uG,0);return u}
  gl.disable(gl.BLEND);gl.depthMask(false);use(sea);gl.bindVertexArray(vSea);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(true)
  if(mode===2){use(block);gl.bindVertexArray(vBlock);gl.drawArraysInstanced(gl.TRIANGLES,0,30,vBlock.n)}
  else{
   use(land);gl.bindVertexArray(vLand);gl.drawElements(gl.TRIANGLES,vLand.n,gl.UNSIGNED_INT,0)
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
   const u=use(line),mpp=cam.d*2*Math.tan(FOV/2)/innerHeight/KM // meters per CSS pixel
   const all=!M.major||mpp<interval*4.5;gl.uniform2f(u.uPx,w/2,h/2);gl.uniform1f(u.uW,(mpp<12*Math.min(K,3)?1.25:1)*dpr);gl.uniform1f(u.uMaj,Math.min(1,Math.max(.25,6.5*interval/mpp)));gl.uniform1f(u.uFine,all?Math.min(.85,Math.max(M.major?.12:.3,1.4*interval/mpp)):0)
   gl.bindVertexArray(vLine);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,(all?nv:M.major)-1);gl.depthMask(true)}
  gl.bindVertexArray(null);label();return live
 }
 const mix=(a,b,k)=>a+(b-a)*k
 function frame(ts){
  const dt=Math.min(.2,(ts-now)/1000);now=ts;let live=false
  if(moveT<1){moveT=Math.min(1,moveT+dt/1.1);const k=moveT*moveT*(3-2*moveT);for(const q of['x','y','d','yaw','pitch'])cam[q]=mix(from[q],goal[q],k);live=true}
  else if(drift&&!calm&&(view==='lines'||view==='blocks')&&ts-t0<30000){cam.yaw+=dt*.035;live=true}
  if(live||dirty||busy){dirty=false;busy=draw()}
  requestAnimationFrame(frame)
 }
 let busy=true
 function show(v,jump){
  if(!VIEWS[v])v='lines'
  view=v;$('title').textContent=VIEWS[v].t;$('say').textContent=VIEWS[v].s;$('key').hidden=v!=='color';$('tip').hidden=true
  document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v))
  goal=home(v);drift=true;t0=now
  if(jump||calm||!cam){cam={...goal};moveT=1}else{from={...cam};from.yaw=Math.atan2(Math.sin(cam.yaw),Math.cos(cam.yaw));moveT=0}
  dirty=true}
 const stop=()=>{drift=false;moveT=1;$('tip').hidden=true;dirty=true}
 const zoom=(f,px=innerWidth/2,py=innerHeight/2)=>{const nd=Math.min(80,Math.max(1.2/Math.min(K,4),cam.d*f));f=nd/cam.d
  const r=ground(px,py);if(r[2]<-.05){const s=-eye[2]/r[2];if(s<cam.d*3){cam.x=mix(eye[0]+r[0]*s,cam.x,f);cam.y=mix(eye[1]+r[1]*s,cam.y,f)}}cam.d=nd;clamp()}
 const clamp=()=>{cam.x=Math.max(-9,Math.min(9,cam.x));cam.y=Math.max(-9,Math.min(9,cam.y));cam.pitch=Math.max(0,Math.min(1.35,cam.pitch));dirty=true}
 const pan=(dx,dy)=>{const k=2*Math.tan(FOV/2)*cam.d/innerHeight,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),b=dy*k/Math.max(.35,Math.cos(cam.pitch));dx*=k;cam.x-=c*dx+s*b;cam.y-=s*dx-c*b;clamp()}
 const turn=(dx,dy)=>{cam.yaw-=dx*.006;cam.pitch-=dy*.005;clamp()}
 // pointers
 const pts=new Map();let moved=0,multi=false
 cv.addEventListener('contextmenu',e=>e.preventDefault())
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(!pts.size){moved=0;multi=false}pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size>1)multi=true})
 cv.addEventListener('pointermove',e=>{
  const p=pts.get(e.pointerId);if(!p)return
  const q=[e.clientX,e.clientY],dx=q[0]-p[0],dy=q[1]-p[1];moved+=Math.hypot(dx,dy);if(moved<6&&pts.size<2)return
  if(moveT<1||drift)stop();$('tip').hidden=true
  if(pts.size===1){(view==='color'&&cam.pitch<.05||e.buttons===2||e.shiftKey)?pan(dx,dy):turn(dx,dy)}
  else if(pts.size===2){
   const o=[...pts].find(([id])=>id!==e.pointerId)[1],a=[p[0]-o[0],p[1]-o[1]],b=[q[0]-o[0],q[1]-o[1]]
   pan(dx/2,dy/2);matrices();zoom(Math.max(.5,Math.min(2,Math.hypot(...a)/Math.max(1,Math.hypot(...b)))),(q[0]+o[0])/2,(q[1]+o[1])/2)
   if(view!=='color'){let r=Math.atan2(b[1],b[0])-Math.atan2(a[1],a[0]);r=Math.atan2(Math.sin(r),Math.cos(r));cam.yaw+=r}}
  pts.set(e.pointerId,q)})
 const up=e=>{
  if(!pts.delete(e.pointerId)||pts.size||multi||moved>=6||e.type==='pointercancel'||e.button)return
  if(!$('hills').hidden&&innerWidth<1000){hillsOpen(false);return}
  const near=view==='ripple'||!names?null:tags.filter(t=>t.at).map(t=>[Math.hypot(t.at[0]-e.clientX,t.at[1]-e.clientY),t]).sort((a,b)=>a[0]-b[0])[0]
  if(near&&near[0]<16){picked=near[1];drift=false;moveT=1;$('tip').hidden=true;dirty=true;return}
  picked=null;dirty=true
  const p=hit(e.clientX,e.clientY);if(!p){$('tip').hidden=true;return}
  if(view==='ripple'){origin=[p.x,p.y];t0=now;dirty=true;if(!calm)return}
  const tip=$('tip');drift=false;moveT=1;tip.textContent=p.h<.05?'Water or outside this area':`${Math.round(p.h)} m · ${Math.round(p.h*3.28084)} ft`
  tip.hidden=false;const w=tip.offsetWidth;tip.style.transform=`translate(${Math.max(6,Math.min(innerWidth-w-6,e.clientX-w/2))}px,${Math.max(6,e.clientY-46)}px)`}
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)
 cv.addEventListener('wheel',e=>{e.preventDefault();stop();zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY*(e.deltaMode?20:1)))*(e.ctrlKey?.01:.003)),e.clientX,e.clientY)},{passive:false})
 cv.addEventListener('keydown',e=>{const k=e.key,a={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,-14],ArrowDown:[0,14]}[k]
  if(a){stop();view==='color'?pan(-a[0]*2,-a[1]*2):turn(...a)}else if(k==='+'||k==='=')stop(),zoom(.85);else if(k==='-')stop(),zoom(1.18);else return
  e.preventDefault()})
 $('views').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v){show(v);history.replaceState(null,'','#'+v)}}
 $('ex').oninput=e=>{ex=+e.target.value;$('exo').textContent=ex+'×';$('tip').hidden=true;dirty=true}
 $('replay').onclick=()=>{t0=now;dirty=true}
 $('nameBtn').onclick=e=>{names=!names;e.target.setAttribute('aria-pressed',names);dirty=true}
 $('reset').onclick=()=>{$('ex').value=ex=3;$('exo').textContent='3×';origin=M.origin;picked=null;show(view)}
 $('replay').hidden=calm
 $('ticks').innerHTML=M.ticks.map((h,i,a)=>`<span style="left:${Math.min(100,Math.sqrt(h/M.max)*100)}%">${h}${i===a.length-1?' m':''}</span>`).join('')
 addEventListener('hashchange',()=>show(location.hash.slice(1)))
 addEventListener('resize',()=>{tagSize=null;if(moveT>=1&&drift)cam={...home(view)};dirty=true})
 document.fonts?.ready.then(()=>{tagSize=null;dirty=true})
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('The 3D view was paused by the browser. Reload to bring it back.')})
 now=performance.now();show(location.hash.slice(1)||'lines',true);$('wait').hidden=true;requestAnimationFrame(frame)
}
