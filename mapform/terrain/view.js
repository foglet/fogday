document.body.prepend(document.getElementById('wait'));
document.body.append(document.getElementById('key'));
document.body.classList.toggle("sf",document.body.dataset.area==="");document.body.classList.toggle("hasAreas",!!document.getElementById("areas"))
{const b=document.getElementById("infoBtn"),p=document.getElementById("infoPanel");let infoT=0;const closeInfo=()=>{clearTimeout(infoT);if(!p.hidden){p.hidden=true;b.setAttribute("aria-expanded","false")}};const kickInfo=()=>{clearTimeout(infoT);infoT=setTimeout(closeInfo,2500)};if(b&&p){b.addEventListener("click",()=>{p.hidden=!p.hidden;b.setAttribute("aria-expanded",String(!p.hidden));if(!p.hidden)kickInfo()});document.addEventListener("pointerdown",e=>{if(p.hidden)return;if(e.target.closest&&e.target.closest("#infoBtn"))return;closeInfo()},true);document.addEventListener("pointermove",()=>{if(!p.hidden)kickInfo()},true);document.addEventListener("keydown",()=>{if(!p.hidden)kickInfo()},true)}const r=document.getElementById("readout"),x=document.getElementById("extra");if(r&&x)x.after(r)}
{const a=document.getElementById("area"),m=document.getElementById("more");if(a&&m)m.prepend(a)}
{const mv=()=>{const l=document.getElementById('layerBtn'),f=document.getElementById('findBtn');if(l&&f&&f.nextElementSibling!==l)f.after(l)};new MutationObserver(mv).observe(document.body,{childList:true,subtree:true});mv()}
// Shared engine for every area. An area folder holds:
//  meta.json     size, contour interval, legend and hills
//  grid.txt      elevations in decimeters (base64 gzip)
//  floor.bin     (optional) depths, 5 m depth contours and how each depth was measured, for the Bay floor view
//  fog.json      (optional) average summer fog hours and neighborhoods, for the Fog view
//  ../c5/        5 m contours and 25 m heights in 5 km squares, shared by all areas and loaded as you zoom in
//  contours.txt  contour lines traced from the area's 5 m DEM (base64 gzip), every fifth line first
// Positions are meters from the north-west corner of the grid.
const dir=document.body.dataset.dir,V=document.body.dataset.v
const M=await (await fetch(dir+'meta.json?v='+V)).json()
const{W,H,cell,interval}=M,CX=W*cell/2,CY=H*cell/2,HILLS=M.hills
// The scene is scaled so that every area has about the same size on screen as San Francisco (14 km).
const K=Math.max(W,H)*cell/14150,KM=1/(1000*K),LEVELS=Math.floor(M.max/interval),fine=interval+' m'
const FINE=interval>5&&!!M.utm // finer squares exist for this area
const VIEWS={
 lines:{t:'Lines',s:M.major?`Contours every ${interval*5}\u00a0m, and every ${FINE?5:interval}\u00a0m up close.`:`A contour line for every ${interval} m of height.`,yaw:-.5,pitch:1.02,ex:3},
 ripple:{t:'Ripple',s:'Tap anywhere to send a ripple from that spot.',yaw:-.35,pitch:.85,ex:3},
 blocks:{t:'Blocks',s:'Each layer of blocks is 30 m of height.',yaw:-.6,pitch:.98,ex:3},
 color:{t:'Color',s:'',yaw:0,pitch:.7,ex:3},
 sun:{t:'Sunlight',s:'Drag the time to move the sun. Shadows come from the hills, not buildings.',yaw:-.35,pitch:.8,ex:3},
 slope:{t:'Steepness',s:'Flat ground is dark, and the steepest slopes are bright.',yaw:-.35,pitch:.6,ex:3},
 floor:{t:'Bay floor',s:'The water is drained. Depths are drawn 5 times steeper than the hills.',yaw:-.35,pitch:.75,ex:3},
 fog:{t:'Fog',s:'An illustration, not live weather. Each place stays foggy for its average summer hours per day.',yaw:-.3,pitch:.98,ex:3}}
const MODES=['lines','ripple','blocks','color','sun','slope','fog','floor'],TIMED=v=>v==='sun'||v==='fog'
if(M.yaw!=null)for(const v of['lines','ripple','blocks','sun','slope','floor']){VIEWS[v].yaw=M.yaw;VIEWS[v].pitch-=.08}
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
else Promise.all([load('grid.txt'),load('contours.txt'),M.fog?fetch(dir+'fog.json?v='+V).then(r=>{if(!r.ok)throw Error('fog.json '+r.status);return r.json()}):null]).then(start).catch(e=>{console.error(e);fail('The elevation data did not load. Check your connection and reload.')})

// position of this page on the shared 5 km squares
const UX=M.utm?.[0]??0,UY=M.utm?.[1]??0,I0=Math.floor(UX/5000),J1=Math.floor(UY/5000)+1,TO=[UX-I0*5000,J1*5000-UY],TN=[Math.floor((TO[0]+W*cell)/5000)+1,Math.floor((TO[1]+H*cell)/5000)+1]
function start([gb,cb,FG]){
 // decode
 const grid=new Uint16Array(W*H),n=W*H
 for(let y=0,i=0;y<H;y++)for(let x=0,v=0;x<W;x++,i++){v=(v+(gb[i]|gb[i+n]<<8))&65535;grid[i]=v}
 if(M.zq){for(let i=W;i<n;i++)grid[i]=grid[i]+grid[i-W]&65535;for(let i=0;i<n;i++)grid[i]*=M.zq}
 const dv=new DataView(cb.buffer,cb.byteOffset),nl=dv.getUint32(0,true),nv=dv.getUint32(4,true)
 let o=8;const col=k=>{const a=new Uint16Array(k);for(let i=0;i<k;i++)a[i]=cb[o+i]|cb[o+k+i]<<8;o+=2*k;return a}
 const lev=col(nl),len=col(nl),dx=col(nv),dy=col(nv),verts=new Uint16Array(nv*4)
 for(let l=0,i=0;l<nl;l++)for(let k=0,x=0,y=0;k<len[l];k++,i++){x=(x+dx[i])&65535;y=(y+dy[i])&65535;verts.set([x,y,lev[l],k===len[l]-1?1:0],i*4)}
 const BASE={h:grid,W,H,c:cell,x:0,y:0}
 const hAt=(x,y,G=BASE)=>{ // meters, bilinear
  const g=G.h,W=G.W;x=(x-G.x)/G.c-.5;y=(y-G.y)/G.c-.5;const i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=W-1||j>=G.H-1)return 0
  const a=x-i,b=y-j,p=j*W+i;return((g[p]*(1-a)+g[p+1]*a)*(1-b)+(g[p+W]*(1-a)+g[p+W+1]*a)*b)/10}

 const slopeAt=(x,y,G=BASE)=>{const e=G.c*1.5,g=G.h,c=hAt(x,y,G),a=(x,y)=>{const i=Math.floor((y-G.y)/G.c-.5)*G.W+Math.floor((x-G.x)/G.c-.5);return Math.min(g[i],g[i+1],g[i+G.W],g[i+G.W+1])?hAt(x,y,G):c};return Math.round(Math.atan(Math.hypot(a(x-e,y)-a(x+e,y),a(x,y+e)-a(x,y-e))/(2*e))*180/Math.PI)}
 const mix=(a,b,k)=>a+(b-a)*k
 // GL helpers
 const COMMON=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform mat4 uVP;uniform vec3 uEye;uniform float uEx,uTop,uR,uFade,uT;uniform vec2 uO;uniform int uMode;uniform usampler2D uG;uniform vec3 uSun,uSunC;uniform sampler2D uShade,uFogH;uniform float uHour,uWind;
uniform vec3 uGrid;uniform ivec2 uGN;uniform usampler2D uB;uniform sampler2D uAct;uniform int uBase,uClip; // uG is the page grid, or one finer square
uniform sampler2D uDr;uniform vec4 uDW;uniform float uDX[10],uDY[10];uniform int uDA; // map layers: a picture of the ground window uDW, placed by two cubic fits
const vec2 C=vec2(${CX}.,${CY}.);const float PAD=${(FG?FG.pad:0).toFixed(1)},STEP=${(FG?FG.step:1).toFixed(1)};const vec2 FS=vec2(${FG?FG.W:1}.,${FG?FG.H:1}.);
float tx(ivec2 p){return float(texelFetch(uG,clamp(p,ivec2(0),uGN-1),0).r)*.1;}
bool off(vec2 m){ivec2 i=ivec2(floor(m/${cell}.-.5)),z=ivec2(${W-1},${H-1});return texelFetch(uB,clamp(i,ivec2(0),z),0).r+texelFetch(uB,clamp(i+ivec2(1,0),ivec2(0),z),0).r+texelFetch(uB,clamp(i+ivec2(0,1),ivec2(0),z),0).r+texelFetch(uB,clamp(i+1,ivec2(0),z),0).r==0u;}
bool fine(vec2 m){return texelFetch(uAct,clamp(ivec2(floor((m+vec2(${TO[0]}.,${TO[1]}.))/5000.)),ivec2(0),ivec2(${TN[0]-1},${TN[1]-1})),0).r>.5;}
float hgt(vec2 m){vec2 q=(m-uGrid.xy)/uGrid.z-.5;ivec2 i=ivec2(floor(q));vec2 f=fract(q);
 return mix(mix(tx(i),tx(i+ivec2(1,0)),f.x),mix(tx(i+ivec2(0,1)),tx(i+ivec2(1,1)),f.x),f.y);}
float near(vec2 m,float c){ivec2 i=ivec2(floor((m-uGrid.xy)/uGrid.z-.5));return min(min(tx(i),tx(i+ivec2(1,0))),min(tx(i+ivec2(0,1)),tx(i+ivec2(1,1))))<.05?c:hgt(m);} // at the edge of the data, level with c
vec4 drape(vec2 m){vec2 n=(m-uDW.xy)/uDW.zw*2.-1.,g=step(abs(n),vec2(1.));
 float b[10]=float[10](1.,n.x,n.y,n.x*n.x,n.x*n.y,n.y*n.y,n.x*n.x*n.x,n.x*n.x*n.y,n.x*n.y*n.y,n.y*n.y*n.y);vec2 u=vec2(0.);for(int i=0;i<10;i++)u+=b[i]*vec2(uDX[i],uDY[i]);
 return texture(uDr,u)*g.x*g.y;}
vec3 over(vec3 c,vec2 m,float k){if(uDA==0)return c;vec4 d=drape(m);return c*(1.-d.a)+d.rgb*k;}
// off the land: lines only, because fills there belong to neighboring counties. A fill alone is never fully opaque
vec3 overSea(vec3 c,vec2 m){if(uDA==0)return c;vec4 d=drape(m);if(uDA>1){float a=1.-.55*pow(.22,float(uDA-1));d*=smoothstep(a,mix(a,1.,.6),d.a);}return c*(1.-d.a)+d.rgb*.85;}
float bump(float d){return uMode==1?uFade*${(45*Math.min(2.5,K)).toFixed(2)}*exp(-pow((d-uR)/${(280*K).toFixed(1)},2.)):0.;}
// fog: a place is clear for (24 - its average fog hours), centered on 2 pm. 1 = fogged in
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float fogged(vec2 m){vec2 s=(m+PAD)/STEP+.5;float h=texture(uFogH,s/FS).r*25.5;
 float n=noise((m-vec2(uWind,uWind*.25))/2300.)*1.3+noise((m-vec2(uWind*1.6,uWind*.2))/800.)*.7-1.;
 return smoothstep(-.9,.9,abs(uHour-14.)-(24.-h)*.5+n*1.1);}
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
 const CMH=`uniform highp usampler2D uCM;uniform int uCMon,uChk;uniform ivec2 uCMS;
bool cOut(vec2 m){if(uCMon==0)return false;ivec2 c=ivec2(floor(m/${M.cell}.));if(c.x<0||c.y<0||c.x>=uCMS.x||c.y>=uCMS.y)return true;int k=int(texelFetch(uCM,c,0).r);return ((uChk>>k)&1)==0;}`;
const RIM=`vec3 rim(vec3 c,float d){if(uMode!=1)return c;float w=fwidth(d);float a=1.-smoothstep(w*.9,w*2.,abs(d-uR));
 float g=exp(-abs(d-uR)/${(260*K).toFixed(1)})*.22;return c+vec3(1.,.42,.12)*uFade*max(a,g);}`
 const sea=prog(`in vec2 a;out vec2 m;void main(){m=C+a*${(40000*K).toFixed(1)};gl_Position=uVP*vec4(world(m,-1.),1.);}`,
 `in vec2 m;out vec4 o;${RIM}
 void main(){vec3 c=uMode==10?vec3(.96,.96,.94):uMode==8?vec3(.91,.87,.76):uMode==9?vec3(.10,.44,.46):uMode==3?vec3(.035,.075,.17):uMode==5?vec3(.02,.03,.05):vec3(.016,.027,.036);
 if(uMode==4||uMode==6){float d=smoothstep(-.12,.35,uSun.z);c=mix(vec3(.010,.018,.034),vec3(.10,.19,.27),d);}
 if(uMode==7)c=vec3(.03,.045,.06);if(uMode<6){vec2 k=m/${K>2?'5000':'1000'}.;vec2 w=fwidth(k);vec2 g=1.-smoothstep(w*.5,w*1.4,abs(fract(k-.5)-.5));
  float far=1.-smoothstep(${(7000*K).toFixed(1)},${(15000*K).toFixed(1)},distance(m,C));c+=vec3(.16,.62,.66)*max(g.x,g.y)*far*.5;}
 c=overSea(c,m);
 o=vec4(rim(c,distance(m,uO)),1.);}`)
 const S=Math.max(30,Math.ceil(Math.max(W,H)*cell/900/cell)*cell),NX=Math.floor(W*cell/S)+1,NY=Math.floor(H*cell/S)+1
 const land=prog(`uniform vec4 uMesh;uniform int uMN,uSk;out vec2 m;out float z;void main(){vec2 g=vec2(gl_VertexID%uMN,gl_VertexID/uMN),k=g;if(uSk==1)k=clamp(g-1.,0.,float(uMN-3));m=uMesh.xy+k*uMesh.z;
 float dn=uSk==1&&g-1.!=k?200.:0.;
 float h=hgt(m);z=h;h=min(h,uTop);gl_Position=uVP*vec4(world(m,(uMode>=3?h:h-uMesh.w)-dn+(h>0.?bump(distance(m,uO)):0.)),1.);}`,
 `in vec2 m;in float z;out vec4 o;${RIM}${CMH}
 vec3 ramp(float t){vec3 s[6]=vec3[6](vec3(24,53,127),vec3(91,134,214),vec3(223,234,240),vec3(243,199,155),vec3(232,122,48),vec3(201,74,18));
 float p[6]=float[6](0.,.22,.42,.6,.8,1.);vec3 c=s[0];for(int i=0;i<5;i++)c=mix(c,s[i+1],clamp((t-p[i])/(p[i+1]-p[i]),0.,1.));return c/255.;}
 void main(){if(uBase==1&&fine(m)||uClip==1&&off(m)||cOut(m))discard;float h=hgt(m);if(h<.05&&z<.3||uMode==5&&near(m,-1.)<0.)discard;
 vec2 e=vec2(uGrid.z*1.5,0.);vec3 n=normalize(vec3(hgt(m-e.xy)-hgt(m+e.xy),hgt(m+e.yx)-hgt(m-e.yx),uGrid.z*3./uEx));
 float l=max(0.,dot(n,normalize(vec3(-1.,1.,1.4))));vec3 c;
 if(uMode==10){float hn=clamp(h/${M.max.toFixed(1)},0.,1.);vec3 q0=hn<.25?mix(vec3(.18,.62,.70),vec3(.62,.84,.80),hn/.25):hn<.5?mix(vec3(.62,.84,.80),vec3(.93,.91,.74),(hn-.25)/.25):hn<.75?mix(vec3(.93,.91,.74),vec3(.86,.52,.24),(hn-.5)/.25):mix(vec3(.86,.52,.24),vec3(.46,.20,.10),(hn-.75)/.25);float coast=hgt(m+vec2(uGrid.z*3.,-uGrid.z*3.))<.05?1.:0.;c=q0*mix(.55,1.12,l)*(1.-.3*coast);}
 else if(uMode==8||uMode==9){vec3 q0;if(uMode==8){q0=mix(vec3(.55,.66,.43),vec3(.66,.64,.45),smoothstep(0.,.35,h/${M.max.toFixed(1)}));q0=mix(q0,vec3(.74,.63,.44),smoothstep(.35,1.,h/${M.max.toFixed(1)}));}else{q0=mix(vec3(.93,.78,.36),vec3(.99,.93,.66),smoothstep(0.,.5,h/${M.max.toFixed(1)}));}
  vec3 o3=vec3(uGrid.z*3.,-uGrid.z*3.,0.);float coast=hgt(m+o3.xy)<.05?1.:0.;c=q0*mix(.52,1.12,l)*(1.-.35*coast);}
 else if(uMode==3){c=ramp(sqrt(clamp(h/${M.max.toFixed(1)},0.,1.)))*mix(.62,1.12,l);c=over(c,m,mix(.62,1.12,l));}

 else if(uMode==4||uMode==6){vec3 q=mix(vec3(.34,.40,.33),vec3(.70,.63,.50),smoothstep(0.,.8,h/${M.max.toFixed(1)}));q=over(q,m,.95);
  float lit=texture(uShade,m/(2.*C)).r,day=smoothstep(-.14,.25,uSun.z);if(uMode==6)lit*=1.-.8*fogged(m);
  vec3 tr=normalize(vec3(hgt(m-e.xy)-hgt(m+e.xy),hgt(m+e.yx)-hgt(m-e.yx),uGrid.z*3./(1.+(uEx-1.)*.35)));
  c=q*(mix(vec3(.09,.115,.18),vec3(.30,.37,.47),day)*(.75+.25*tr.z)+uSunC*lit*pow(max(0.,dot(tr,uSun)),.65)*1.3);}
 else if(uMode==5){float s=degrees(atan(length(vec2(near(m-e.xy,h)-near(m+e.xy,h),near(m+e.yx,h)-near(m-e.yx,h)))/(uGrid.z*3.)));
  vec3 S[5]=vec3[5](vec3(24,36,52),vec3(46,94,120),vec3(236,196,92),vec3(236,104,50),vec3(255,72,140));c=S[0];for(int i=0;i<4;i++)c=mix(c,S[i+1],clamp(s/10.-float(i),0.,1.));c=c/255.*mix(.8,1.08,l);c=over(c,m,mix(.62,1.12,l));}
 else if(uMode==7){c=over(mix(vec3(.20,.215,.21),vec3(.62,.60,.55),sqrt(clamp(h/${M.max.toFixed(1)},0.,1.))),m,1.)*mix(.55,1.15,l);}
 else c=over(vec3(.022,.034,.044)+vec3(.03,.042,.05)*l,m,mix(.5,1.08,l));
 vec2 gk=m/${K>2?'5000':'1000'}.;vec2 gw=fwidth(gk);vec2 gg=1.-smoothstep(gw*.5,gw*1.4,abs(fract(gk-.5)-.5));if(uMode<6)c=mix(c,vec3(.25,.85,.92),max(gg.x,gg.y)*.6);o=vec4(rim(c,distance(m,uO)),1.);}`)
 const line=prog(`in vec4 a;in vec4 b;uniform vec2 uPx;uniform vec2 uLO;uniform float uW,uFine,uMaj,uLU,uInt,uPull,uDim;out vec4 c;out float e;${CMH}
 void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 A=uLO+a.xy*uLU,B=uLO+b.xy*uLU;float z=a.z*uInt,L=z/${interval}.;
 if(uBase==1&&fine((A+B)*.5)||uClip==1&&off(A)||cOut((A+B)*.5)){gl_Position=vec4(2.,2.,2.,1.);c=vec4(0.);e=0.;return;}
 float q=uMode==0?clamp(uT*${(LEVELS/2.2).toFixed(2)}-L,0.,6.)/6.:1.;q=1.-pow(1.-q,3.);float drop=(1.-q)*${(90*K).toFixed(1)};
 vec3 pa=world(A,z+drop+bump(distance(A,uO))),pb=world(B,z+drop+bump(distance(B,uO)));
 pa+=normalize(uEye-pa)*uPull;pb+=normalize(uEye-pb)*uPull;
 vec4 ca=uVP*vec4(pa,1.),cb=uVP*vec4(pb,1.);
 if(a.w>.5||ca.w<.05||cb.w<.05||q<=0.){gl_Position=vec4(2.,2.,2.,1.);c=vec4(0.);e=0.;return;}
 vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uPx;d=length(d)<1e-4?vec2(1.,0.):normalize(d);vec2 nn=vec2(-d.y,d.x);
 vec4 v=k.x<.5?ca:cb;float w=uW*.5+.7;v.xy+=(nn*(k.y*2.-1.)*w+d*(k.x*2.-1.)*.3)/uPx*2.*v.w*.5;gl_Position=v;e=(k.y*2.-1.)*w;
 bool major=mod(a.z,5.)<.5;float al=major?1.:uFine;vec3 col=mix(vec3(.42,.55,.64),vec3(.97,.98,1.),smoothstep(0.,${(LEVELS*.7).toFixed(1)},L));
 if(uMode==1){float D=distance(k.x<.5?A:B,uO),s=uR-D;float near=exp(-max(s,0.)/${(900*K).toFixed(1)});
  al*=(s>0.?1.:0.)*mix(.5,1.,near)*uFade;col=mix(col,vec3(1.,.5,.2),near*.75);}
 if(uMode==3){col=vec3(.05,.1,.24);al*=(major?.55*uMaj:.32)*uDim;}
 if(uMode==4||uMode==5){col=vec3(.01,.02,.04);al*=(major?.4*uMaj:.18)*uDim;}
 if(uMode==7){if(uInt<0.){col=mix(vec3(.02,.10,.22),vec3(.75,.88,.95),smoothstep(6.,12.,a.z));al*=(major?.6:.38)*uDim;}else{col=vec3(.01,.02,.04);al*=(major?.35*uMaj:.15)*uDim;}}
 if(uMode<3)al*=.7; // the turquoise grid shows through the contours on land
 c=vec4(col,al*q);}`,
 `in vec4 c;in float e;uniform float uW;out vec4 o;void main(){float a=c.a*clamp(uW*.5+.5-abs(e),0.,1.);if(a<.004)discard;o=vec4(c.rgb,a);}`)
 // the floor of the Bay: its own 60 m grid of depths, on texture unit 3
 const FL=M.floor,FX=5,floor=FL&&prog(`uniform int uMN;const vec2 F0=vec2(${FL.x}.,${FL.y}.);out vec2 m;
 uint raw(ivec2 p){return texelFetch(uG,clamp(p,ivec2(0),uGN-1),0).r;}float dep(vec2 m){vec2 q=(m-F0)/${FL.cell}.-.5;ivec2 i=ivec2(floor(q));vec2 f=fract(q);uvec4 v=uvec4(raw(i),raw(i+ivec2(1,0)),raw(i+ivec2(0,1)),raw(i+1));if(any(equal(v,uvec4(0u))))return 9e3;vec4 z=vec4(v)*.1-200.;return mix(mix(z.x,z.y,f.x),mix(z.z,z.w,f.x),f.y);}
 void main(){vec2 g=vec2(gl_VertexID%uMN,gl_VertexID/uMN);m=F0+(g+.5)*${FL.cell*2}.;float z=dep(m);gl_Position=z>8e3?vec4(0./0.):uVP*vec4(world(m,z*${FX}.),1.);}`,
 `in vec2 m;out vec4 o;const vec2 F0=vec2(${FL.x}.,${FL.y}.);
 uint raw(ivec2 p){return texelFetch(uG,clamp(p,ivec2(0),uGN-1),0).r;}float dep(vec2 m,float c){vec2 q=(m-F0)/${FL.cell}.-.5;ivec2 i=ivec2(floor(q));vec2 f=fract(q);uvec4 v=uvec4(raw(i),raw(i+ivec2(1,0)),raw(i+ivec2(0,1)),raw(i+1));if(any(equal(v,uvec4(0u))))return c;vec4 z=vec4(v)*.1-200.;return mix(mix(z.x,z.y,f.x),mix(z.z,z.w,f.x),f.y);}
 void main(){float z=dep(m,9e3);if(z>8e3)discard;vec2 e=vec2(${FL.cell*1.5},0.);vec3 n=normalize(vec3(dep(m-e.xy,z)-dep(m+e.xy,z),dep(m+e.yx,z)-dep(m-e.yx,z),${FL.cell*3}./(uEx*${FX}.)));
 float l=max(0.,dot(n,normalize(vec3(-1.,1.,1.4)))),t=sqrt(clamp(-z/${FL.deep.toFixed(1)},0.,1.));
 vec3 s[6]=vec3[6](vec3(240,226,180),vec3(170,216,190),vec3(84,176,190),vec3(38,116,176),vec3(38,62,140),vec3(40,22,84));vec3 c=s[0];for(int i=0;i<5;i++)c=mix(c,s[i+1],clamp(t*5.-float(i),0.,1.));
 o=vec4(overSea(c/255.*mix(.35,1.15,l),m),1.);}`)
 const block=prog(`in vec3 p;in vec3 n;in vec4 i;out vec3 N;out vec2 g;out float z,top,r;
 void main(){float lay=1.+floor(i.z/30.),s=clamp((uT-i.w*.5)*${(M.max/30/3).toFixed(2)},0.,lay),f=fract(s);f=1.-pow(1.-f,3.);
 top=min(lay,floor(s)+f)*30.;r=i.w;g=i.xy;z=p.z*top;N=n;vec3 w=world(i.xy+p.xy*vec2(1.,-1.)*${(M.block*.84).toFixed(1)},z);
 gl_Position=s<=0.?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);}`,
 `in vec3 N;in vec2 g;in float z,top,r;out vec4 o;${CMH}void main(){if(cOut(g))discard;float t=smoothstep(0.,${M.max.toFixed(1)},top);
 vec3 c=mix(vec3(.17,.25,.34),vec3(.80,.83,.83),pow(t,.75));c=over(c,g,.8);c*=.88+.24*r;
 if(N.z>.5)c=mix(c*1.35,vec3(.97,.98,.96),uDA>0?.08:.18+.5*t);
 else{c*=N.y<-.5?.62:(abs(N.x)>.5?.42:.34);float k=z/30.,w=fwidth(k);float g=1.-smoothstep(w*.6,w*1.6,abs(fract(k+.5)-.5));
  c*=1.-.6*g*(1.-smoothstep(.12,.45,w));}
 o=vec4(c,1.);}`)

 // sun shadows: one pass over the map, redrawn only when the sun moves
 const SW=Math.min(1024,W),SH=Math.round(SW*H/W)
 const shade=prog(`out vec2 m;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;m=p*2.*C;gl_Position=vec4(p*2.-1.,0.,1.);}`,
 `in vec2 m;out vec4 o;void main(){if(uSun.z<.002){o=vec4(0.);return;}float t=uSun.z/length(uSun.xy),h=hgt(m)+1.,L=min((${M.max.toFixed(1)}-h)/t,${(Math.hypot(W,H)*cell).toFixed(1)}),v=1.;vec2 d=normalize(vec2(uSun.x,-uSun.y));
 for(int i=1;i<=96;i++){float k=float(i)/96.;float s=${cell}.+L*k*k;v=min(v,(h+s*t-hgt(m+d*s))/(s*.012+1.)+.5);if(v<0.)break;}o=vec4(clamp(v,0.,1.),0.,0.,1.);}`)
 // fog: flat sheets stacked from sea level up, so hills poke through
 const LAY=9,sheet=FG&&prog(`in vec2 a;uniform float uZ;out vec2 m;out float f;void main(){m=C+a*vec2(C.x+PAD,C.y+PAD);f=fogged(m);gl_Position=uVP*vec4(world(m,uZ),1.);}`,
 `in vec2 m;in float f;uniform float uZ;out vec4 o;void main(){float k=uZ/230.;vec2 q=m-vec2(uWind,uWind*.25);
 float n=noise(q/420.+k*3.)*.6+noise(q/150.-k*5.)*.4,g=distance(m,C)/(C.x+PAD);float a=smoothstep(.12+.42*k,.62+.3*k,f*(.45+.75*n))*.34*(1.-smoothstep(.72,1.,g+(n-.5)*.12));
 a*=smoothstep(0.,28.,uZ-hgt(m)*step(0.,m.x)*step(0.,m.y)*step(m.x,2.*C.x)*step(m.y,2.*C.y));if(a<.004)discard;
 float day=smoothstep(-.14,.25,uSun.z);vec3 c=mix(vec3(.17,.21,.30),vec3(.52,.60,.70),day)+uSunC*(.12+.32*k)*(.7+.6*n)*smoothstep(-.02,.1,uSun.z);o=vec4(c,a);}`)
 // outlines of the foggiest neighborhoods, draped on the ground
 const edge=FG&&prog(`in vec4 a;in vec4 b;uniform vec2 uPx;uniform float uW;out vec4 c;out float e;void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
 vec4 ca=uVP*vec4(world(a.xy,hgt(a.xy)+14.),1.),cb=uVP*vec4(world(b.xy,hgt(b.xy)+14.),1.);if(a.w>.5||ca.w<.05||cb.w<.05){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uPx;d=length(d)<1e-4?vec2(1.,0.):normalize(d);vec4 v=k.x<.5?ca:cb;float w=uW*.5+.7;v.xy+=(vec2(-d.y,d.x)*(k.y*2.-1.)*w+d*(k.x*2.-1.)*.3)/uPx*v.w;gl_Position=v;e=(k.y*2.-1.)*w;
 float s=(1.-fogged(k.x<.5?a.xy:b.xy))*smoothstep(-.02,.12,uSun.z);c=mix(vec4(.62,.86,1.,.55),vec4(1.,.78,.30,1.),s);}`,
 `in vec4 c;in float e;uniform float uW;out vec4 o;void main(){float a=c.a*clamp(uW*.5+.5-abs(e),0.,1.);if(a<.004)discard;o=vec4(c.rgb,a);}`)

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


 const tex=(unit,ifmt,w,h,fmt,data)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,gl.UNSIGNED_BYTE,data)
  for(const [k,v] of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);return t}
 const shadeT=tex(1,gl.RGBA8,SW,SH,gl.RGBA,null),shadeF=gl.createFramebuffer(),vNone=gl.createVertexArray()
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadeF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadeT,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 // map layers from the main map (layers.js) are drawn into this texture
 const drapeT=tex(5,gl.RGBA8,1,1,gl.RGBA,new Uint8Array(4)),aniso=gl.getExtension('EXT_texture_filter_anisotropic');let drape=null,layers=null
 let vSheet,vEdge
 if(FG){
  tex(2,gl.R8,FG.W,FG.H,gl.RED,new Uint8Array(FG.hours))
  vSheet=vao(()=>{const N=72,p=[],ix=[];for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){p.push(x/N*2-1,y/N*2-1);if(x<N&&y<N){const a=y*(N+1)+x;ix.push(a,a+1,a+N+1,a+1,a+N+2,a+N+1)}}
   buf(new Float32Array(p));at(sheet,'a',2,gl.FLOAT,0,0);buf(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);return{n:ix.length}})
  vEdge=vao(()=>{const v=[];for(const [,,,,rings] of FG.hoods)for(const r of rings)for(let i=0;i<r.length;i+=2){const e=i+2>=r.length,x=r[i],y=r[i+1],n=e?1:Math.ceil(Math.hypot(r[i+2]-x,r[i+3]-y)/60);for(let k=0;k<n;k++)v.push(e?x:mix(x,r[i+2],k/n),e?y:mix(y,r[i+3],k/n),0,e?1:0)}
   buf(new Float32Array(v));at(edge,'a',4,gl.FLOAT,16,0,1);at(edge,'b',4,gl.FLOAT,16,16,1);return{n:v.length/4-1}})}

 // finer squares: 5 m contours over a 25 m surface, fetched for the ground in view
 const TILE=5000,NEAR=16,tiles=new Map(),actT=tex(4,gl.R8,TN[0],TN[1],gl.RED,new Uint8Array(TN[0]*TN[1])),c5=new URL('c5/',import.meta.url)
 gl.activeTexture(gl.TEXTURE4);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.activeTexture(gl.TEXTURE0)
 let active=[],have=null,actKey='',loading=0,c5v=''
 if(FINE)fetch(new URL('index.json?v='+V,c5)).then(r=>r.json()).then(j=>{have=new Set(j.tiles);c5v=j.v;dirty=true}).catch(e=>console.warn('No 5 m contours',e))
 const vTile=FINE&&(()=>{const N=203,ix=[];for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const a=y*N+x;ix.push(a,a+1,a+N,a+1,a+N+1,a+N)}return vao(()=>{buf(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);return{n:ix.length}})})()
 function decode(b,t){
  const N=204,n=N*N,h=new Uint16Array(n),v=new DataView(b.buffer,b.byteOffset),nl=v.getUint32(0,true),nv=v.getUint32(4,true)
  for(let y=0,i=0;y<N;y++)for(let x=0,s=0;x<N;x++,i++){s=(s+(b[8+i]|b[8+i+n]<<8))&65535;h[i]=s}
  for(let i=N;i<n;i++)h[i]=h[i]+h[i-N]&65535;for(let i=0;i<n;i++)h[i]*=5
  let o=8+2*n;const col=k=>{const a=new Uint16Array(k);for(let i=0;i<k;i++)a[i]=b[o+i]|b[o+k+i]<<8;o+=2*k;return a}
  const lev=col(nl),len=col(nl),dx=col(nv),dy=col(nv),q=new Uint16Array(nv*4)
  for(let l=0,i=0;l<nl;l++)for(let k=0,x=0,y=0;k<len[l];k++,i++){x=(x+dx[i])&65535;y=(y+dy[i])&65535;q.set([x,y,lev[l],k===len[l]-1?1:0],i*4)}
  gl.activeTexture(gl.TEXTURE3);t.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,N,N,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,h)
  for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.activeTexture(gl.TEXTURE0)
  if(nv>1)t.vao=vao(()=>{t.buf=buf(q);at(line,'a',4,gl.UNSIGNED_SHORT,8,0,1);at(line,'b',4,gl.UNSIGNED_SHORT,8,8,1)})
  Object.assign(t,{h,W:N,H:N,c:25,x:t.nx-50,y:t.ny-50,n:nv-1,ready:true})}
 async function fetchTile(t){
  loading++
  try{const r=await fetch(new URL(t.k+'.bin?v='+c5v,c5));if(!r.ok)throw Error(t.k+' '+r.status)
   decode(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),t)}
  catch(e){console.warn('5 m square',e);t.bad=(t.bad||0)+1;t.asked=false}
  loading--;dirty=true}
 function pickTiles(mpp,[cx,cy]){ // which squares to draw now; also asks for missing ones, nearest first
  let want=[]
  if(have&&view!=='blocks'&&view!=='fog'&&mpp<NEAR*1.3){
   const R=mpp*Math.max(innerWidth,innerHeight)*.75+2500,c0=Math.max(0,Math.floor((cx+TO[0]-R)/TILE)),c1=Math.min(TN[0]-1,Math.floor((cx+TO[0]+R)/TILE)),r0=Math.max(0,Math.floor((cy+TO[1]-R)/TILE)),r1=Math.min(TN[1]-1,Math.floor((cy+TO[1]+R)/TILE))
   for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const k=(I0+c)+'_'+(J1-1-r);if(!have.has(k))continue
    let t=tiles.get(k);if(!t)tiles.set(k,t={k,c,r,nx:c*TILE-TO[0],ny:r*TILE-TO[1]});t.d=Math.hypot(t.nx+TILE/2-cx,t.ny+TILE/2-cy);if(t.d<R+TILE*.5)want.push(t)}
   want=want.sort((a,b)=>a.d-b.d).slice(0,innerWidth<700?14:24)
   for(const t of want){t.used=now;if(!t.ready&&!t.asked&&!(t.bad>2)&&loading<5){t.asked=true;fetchTile(t)}}
   if(tiles.size>70)for(const t of [...tiles.values()].filter(t=>t.ready&&!want.includes(t)).sort((a,b)=>a.used-b.used).slice(0,tiles.size-60)){gl.deleteTexture(t.tex);if(t.vao){gl.deleteVertexArray(t.vao);gl.deleteBuffer(t.buf)}tiles.delete(t.k)}}
  active=mpp<NEAR?want.filter(t=>t.ready):[]
  const key=active.map(t=>t.k).sort().join()
  if(key!==actKey){actKey=key;const a=new Uint8Array(TN[0]*TN[1]);for(const t of active)a[t.r*TN[0]+t.c]=255;gl.activeTexture(gl.TEXTURE4);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,TN[0],TN[1],gl.RED,gl.UNSIGNED_BYTE,a);gl.activeTexture(gl.TEXTURE0)}}

 // floor of the Bay: loaded when its view is first opened
 let fl=null,flAsk=false
 async function loadFloor(){
  if(fl||flAsk||!FL)return;flAsk=true
  try{const q=await fetch(dir+'floor.bin?v='+V);if(!q.ok)throw Error('floor.bin '+q.status)
   const b=new Uint8Array(await new Response(q.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),w=FL.W,n=w*FL.H,h=new Uint16Array(n)
   for(let y=0,i=0;y<FL.H;y++)for(let x=0,v=0;x<w;x++,i++){v=(v+(b[i]|b[i+n]<<8))&65535;h[i]=v}
   for(let i=w;i<n;i++)h[i]=h[i]+h[i-w]&65535;for(let i=0;i<n;i++)h[i]*=2
   const src=b.subarray(2*n,3*n),v=new DataView(b.buffer,b.byteOffset+3*n),nl=v.getUint32(0,true),nv=v.getUint32(4,true)
   let o=3*n+8;const col=k=>{const a=new Uint16Array(k);for(let i=0;i<k;i++)a[i]=b[o+i]|b[o+k+i]<<8;o+=2*k;return a}
   const lev=col(nl),len=col(nl),dx=col(nv),dy=col(nv),q4=new Uint16Array(nv*4)
   for(let l=0,i=0;l<nl;l++)for(let k=0,x=0,y=0;k<len[l];k++,i++){x=(x+dx[i])&65535;y=(y+dy[i])&65535;q4.set([x,y,lev[l],k===len[l]-1?1:0],i*4)}
   const t=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,w,FL.H,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,h)
   for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.activeTexture(gl.TEXTURE0)
   const N=w>>1,ix=[];for(let y=0;y<(FL.H>>1)-2;y++)for(let x=0;x<N-2;x++){const a=y*2*w+x*2+2*w+2;if(h[a]&&h[a+2]&&h[a+2*w]&&h[a+2*w+2]&&src[a]<7&&src[a+2]<7&&src[a+2*w]<7&&src[a+2*w+2]<7&&h[a]<2000&&h[a+2]<2000&&h[a+2*w]<2000&&h[a+2*w+2]<2000){const c=y*N+x;ix.push(c,c+1,c+N,c+1,c+N+1,c+N)}}
   const mesh=vao(()=>{buf(new Uint32Array(ix),gl.ELEMENT_ARRAY_BUFFER);return{n:ix.length}}),lines=vao(()=>{buf(q4);at(line,'a',4,gl.UNSIGNED_SHORT,8,0,1);at(line,'b',4,gl.UNSIGNED_SHORT,8,8,1);return{n:nv-1}})
   fl={t,h,src,mesh,lines,N};if(view==='floor')hint(VIEWS.floor.s);dirty=true}
  catch(e){console.error(e);flAsk=false;if(view==='floor')hint('The depths did not load. Check your connection and tap Bay floor again.',true)}}
 const HOW=['how it was measured is not recorded','lidar','sonar','ship soundings','blended, no single survey named','land lidar, may be the water surface']
 let wantFloor=false,relief=0;const floorOn=()=>!!fl&&(view==='floor'||wantFloor);
 const floorAt=(x,y)=>{if(!fl)return null;const i=Math.floor((x-FL.x)/FL.cell),j=Math.floor((y-FL.y)/FL.cell);if(i<0||j<0||i>=FL.W||j>=FL.H)return null;const k=j*FL.W+i,s=fl.src[k];return fl.h[k]&&s<7?{z:fl.h[k]/10-200,s}:null}

 // the sun: minutes after midnight, San Francisco time, on a day of this year
 const LA=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'}).split('-').map(Number)
 let day=[LA[1],LA[2]],tod=720,play=true
 const summer=[7,15],date=()=>view==='fog'?summer:day,hhmm=t=>{t=Math.round(t)%1440;const h=t/60|0;return`${h%12||12}:${String(t%60).padStart(2,'0')} ${h<12?'AM':'PM'}`}
 function sunAt(min,[mo,d]){
  const rad=Math.PI/180,utc0=Date.UTC(LA[0],mo-1,d,20),off=+new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',hourCycle:'h23'}).format(utc0)-20 // -8, or -7 in summer
  const n=(Date.UTC(LA[0],mo-1,d)+(min/60-off)*36e5-Date.UTC(2000,0,1,12))/864e5,g=(357.529+.98560028*n)*rad,L=280.459+.98564736*n,l=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=23.439*rad
  const dec=Math.asin(Math.sin(e)*Math.sin(l)),ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),ha=((18.697375+24.065709824279*n)%24*15+M.ll[1])*rad-ra,la=M.ll[0]*rad
  return[-Math.cos(dec)*Math.sin(ha),Math.sin(dec)*Math.cos(la)-Math.cos(dec)*Math.cos(ha)*Math.sin(la),Math.sin(dec)*Math.sin(la)+Math.cos(dec)*Math.cos(ha)*Math.cos(la)]}
 function range(){ // the slider runs from just before sunrise to just after sunset, or 5 am to midnight for fog
  if(view==='fog')return[300,1440]
  let a=0,b=1440;for(let t=0;t<720;t++)if(sunAt(t,day)[2]>-.0145){a=t;break}for(let t=1439;t>720;t--)if(sunAt(t,day)[2]>-.0145){b=t;break}
  rise=a;set=b;return[a-15,b+15]}
 let rise=0,set=0
 function clock(t){tod=t;$('time').value=t;$('when').textContent=hhmm(t);$('time').setAttribute('aria-valuetext',hhmm(t));if(view==='sun')$('rise').textContent=`Sunrise ${hhmm(rise)} · Sunset ${hhmm(set)}`;dirty=true}
 function setRange(t){const[a,b]=range();$('time').min=a;$('time').max=b;$('rise').hidden=view!=='sun';clock(Math.max(a,Math.min(b,t)))}
 const setPlay=p=>{play=p;t0=now;$('replay').textContent=TIMED(view)?(p?'Pause':'Play'):'Replay';dirty=true}

 // camera: target on the ground (km), distance, pitch 0 = straight down
 // Isometric: a nearly flat lens (ISO_FOV) placed LENS times farther away, so distant hills keep their size, at a fixed 35.3° view down along a diagonal.
 let CMON=0,chk=0xFFE,CMW=0,CMH_=0,CMASK=null // county masks: on only where the page has them
const FOV=.6,ISO_FOV=.02,ISO_PITCH=Math.atan(Math.SQRT2),DIAG=Math.PI/4;let iso=false,PF=FOV,LENS=1,view='lines',ex=3,cam,from,goal,moveT=1,drift=true,t0=0,now=0,origin=M.origin,dirty=true,names=false,vp,eye
 const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
 function matrices(){
  const{x,y,d,yaw,pitch}=cam,sp=Math.sin(pitch),cp=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw)
  const R=[cy,sy,0],U=[-sy*cp,cy*cp,sp],B=[sy*sp,-cy*sp,cp]
  const D=d*LENS;eye=[x+B[0]*D,y+B[1]*D,B[2]*D]
  const dot=a=>-(a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2])
  const V=[R[0],U[0],B[0],0,R[1],U[1],B[1],0,R[2],U[2],B[2],0,dot(R),dot(U),dot(B),1]
  const f=1/Math.tan(PF/2),a=innerWidth/innerHeight,N=Math.max(.01,D*(iso?.5:.03)),Fz=D+80
  vp=mul([f/a,0,0,0,0,f,0,0,0,0,(Fz+N)/(N-Fz),-1,0,0,2*Fz*N/(N-Fz),0],V)
  cam.R=R;cam.U=U;cam.B=B
 }
 // sample points of the city, used to frame it between the title and the dock
 const TOP=M.max*KM*1.06,shape=[],sk=Math.ceil(Math.max(W,H)/56);for(let y=0;y<H;y+=sk)for(let x=0;x<W;x+=sk)if(grid[y*W+x])shape.push([(x*cell-CX)*KM,(CY-y*cell)*KM,grid[y*W+x]/10])
 const bayShape=FL?.home.map(([x,y])=>[(x-CX)*KM,(CY-y)*KM,0])
 function home(v){
  const p=VIEWS[v],keep=cam,wide=innerHeight<460,h1=document.querySelector('header a').getBoundingClientRect().bottom,L=12,Rt=innerWidth-12
  const T=(innerWidth>900||wide?20:h1)+34,B=$('dock').getBoundingClientRect().top-12
  cam={x:0,y:0,d:40,yaw:iso?(keep?keep.yaw:isoYaw(p.yaw)):p.yaw,pitch:flat?0:iso?ISO_PITCH:p.pitch}
  for(let i=0;i<14;i++){
   matrices();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
   for(const q of v==='floor'&&bayShape||shape){const c=proj([q[0],q[1],q[2]*ex*KM]);if(!c)continue;x0=Math.min(x0,c[0]);x1=Math.max(x1,c[0]);y0=Math.min(y0,c[1]);y1=Math.max(y1,c[1])}
   pan((L+Rt)/2-(x0+x1)/2,(T+B)/2-(y0+y1)/2)
   cam.d=Math.min(80,cam.d*Math.max((x1-x0)/(Rt-L),(y1-y0)/Math.max(80,B-T)))}
  const g={...cam};cam=keep;return g
 }
 // opened inside the globe: start on its spot, looking straight down, then ease into this view's normal angle
 const utmOf=(lat,lon)=>{const a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),k0=.9996,lon0=-123*Math.PI/180
  const p=lat*Math.PI/180,l=lon*Math.PI/180,N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep2*Math.cos(p)**2,A=Math.cos(p)*(l-lon0)
  const Mm=a*((1-e2/4-3*e2*e2/64)*p-(3*e2/8+3*e2*e2/32)*Math.sin(2*p)+(15*e2*e2/256)*Math.sin(4*p))
  return[k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)+500000,k0*(Mm+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))]}
 function spotFromGlobe(lat,lon,mpp){
  const u=utmOf(lat,lon),O=M.utm||[542615,4187600],g=home(view)
  // the same scale the globe had at this spot (meters per screen pixel), straight down; then it eases to the normal view
  const d=mpp?mpp*innerHeight/(2*Math.tan(FOV/2)*1000*K):g.d*2.5
  cam={x:(u[0]-O[0]-CX)*KM,y:(CY-(O[1]-u[1]))*KM,d,yaw:g.yaw,pitch:0};matrices()
  goal=g;from={...cam};moveT=0;drift=false;dirty=true
  if(calm){cam={...g};moveT=1}
 }
 // inverse of utmOf (zone 10N): metres to [lat, lon] in degrees
 const utmInv=(x,y)=>{const a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),k0=.9996,lon0=-123*Math.PI/180,e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2))
  const mu=(y/k0)/(a*(1-e2/4-3*e2*e2/64-5*e2**3/256)),p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu)
  const N1=a/Math.sqrt(1-e2*Math.sin(p1)**2),T1=Math.tan(p1)**2,C1=ep2*Math.cos(p1)**2,R1=a*(1-e2)/(1-e2*Math.sin(p1)**2)**1.5,D=(x-500000)/(N1*k0)
  const lat=p1-(N1*Math.tan(p1)/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*D**4/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*D**6/720)
  const lon=lon0+(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*D**5/120)/Math.cos(p1)
  return[lat*180/Math.PI,lon*180/Math.PI]}
 // the globe reads the terrain's place and scale when it opens, and the terrain takes the globe's place when it closes
 window.terrainSpot=()=>{if(!cam)return null;const O=M.utm||[542615,4187600],ll=utmInv(cam.x/KM+CX+O[0],O[1]-CY+cam.y/KM);return{lat:ll[0],lon:ll[1],mpp:cam.d*2*Math.tan(FOV/2)*1000*K/innerHeight}}
 window.terrainGoto=(lat,lon,mpp)=>{const O=M.utm||[542615,4187600],u=utmOf(lat,lon),x=(u[0]-O[0]-CX)*KM,y=(CY-(O[1]-u[1]))*KM
  if(Math.abs(x/KM)>CX||Math.abs(y/KM)>CY)return false // outside this page's area: keep the terrain's own place
  cam={...cam,x,y,d:Math.min(80,mpp*innerHeight/(2*Math.tan(FOV/2)*1000*K))};matrices();moveT=1;drift=false;dirty=true;return true}
 const ground=(px,py)=>{ // ray through a screen point
  const t=Math.tan(PF/2),a=(px/innerWidth*2-1)*t*innerWidth/innerHeight,b=(1-py/innerHeight*2)*t
  return[0,1,2].map(i=>cam.R[i]*a+cam.U[i]*b-cam.B[i])}
 const m2=(p)=>[p[0]/KM+CX,CY-p[1]/KM]
 function hit(px,py){ // first terrain or sea point under the screen point
  const r=ground(px,py);if(r[2]>=-1e-4)return null
  const zt=TOP*ex,s0=Math.max(0,(zt-eye[2])/r[2]),s1=((floorOn()?-FL.deep*FX*ex*KM:0)-eye[2])/r[2]
  for(let i=0;i<=700;i++){const s=s0+(s1-s0)*i/700,p=eye.map((e,k)=>e+r[k]*s),[x,y]=m2(p),h=hAt(x,y);if(floorOn()&&h<.05){const f=floorAt(x,y);if(f&&p[2]<=f.z*FX*ex*KM+1e-6)return{x,y,h:0,f};if(f||p[2]>1e-6)continue;return{x,y,h:0}}if(p[2]<=h*ex*KM+1e-6)return{x,y,h}}
  return null}
 const seen=(w)=>{for(let i=2;i<60;i++){const f=i/60*.985,p=w.map((v,k)=>eye[k]+(v-eye[k])*f);if(p[2]>TOP*ex)continue;const[x,y]=m2(p);if(hAt(x,y)*ex*KM>p[2]+.03)return false}return true}
 const proj=w=>{const c=[0,1,3].map(r=>vp[r]*w[0]+vp[4+r]*w[1]+vp[8+r]*w[2]+vp[12+r]);return c[2]<.05?null:[(c[0]/c[2]+1)/2*innerWidth,(1-c[1]/c[2])/2*innerHeight]}
 let kind='hills';const el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e},ft=h=>Math.round(h*3.28084)
 const make=(rows,on)=>rows.map(([n,x,y,h,rough,small])=>{const e=el('span'),b=el('b',n),p=el('i');b.append(el('small',small||Math.round(h)+' m'));e.append(b);e.hidden=p.hidden=!on;$('names').append(p,e);return{e,p,n,x,y,h,rough,small}})
 const hillTags=make(HILLS,true),hoodTags=FG?make(FG.hoods.map(([n,x,y,h])=>[n,x,y,hAt(x,y),0,`${Math.round(h)} h a day`]),false):[],floorTags=FL?make(FL.spots.map(([n,x,y,z])=>[n,x,y,z*FX,0,`${Math.round(-z)} m deep`]),false):[]
const CTY=new URLSearchParams(location.search).has('counties')&&M.counties?M.counties.map(([n,x,y])=>{const e=el('span',n);$('ctys').append(e);return{e,x,y}}):[] // county names, on the list version
 let tags=hillTags
 function use2(k){ // switch between hills and neighborhoods
  if(k===kind)return;kind=k;for(const t of tags)t.e.hidden=t.p.hidden=true
  tags=k==='fog'?hoodTags:k==='floor'?floorTags:hillTags;for(const t of tags)t.e.hidden=t.p.hidden=false;tagSize=null;picked=null;fill()}
 let picked=null,shadeKey='',wind=0,nameMax=M.nameMax||Infinity,nShown=0
 let tagSize
 function label(){
  {const mpp=cam.d*2*Math.tan(FOV/2)/innerHeight/KM,z=Math.log2(156543*Math.cos(37.5*Math.PI/180)/Math.max(mpp,1e-6)),txt='Zoom '+z.toFixed(1);if($('zoomLvl').textContent!==txt)$('zoomLvl').textContent=txt}
  for(const c of CTY){const p=proj([(c.x-CX)*KM,(CY-c.y)*KM,hAt(c.x,c.y)*ex*KM]);c.e.style.visibility=p?'visible':'hidden';if(p)c.e.style.transform=`translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`}
  tagSize??=tags.map(t=>[t.e.offsetWidth,t.e.offsetHeight])
  const wide=innerWidth>=1000&&!$('hills').hidden?innerWidth-330:innerWidth,used=[],dock=$('dock').getBoundingClientRect(),hd=document.querySelector('header').getBoundingClientRect(),ranked=kind==='hills'?[...tags].sort((a,b)=>b.h-a.h):tags,order=picked?[picked,...ranked.filter(t=>t!==picked)]:ranked
  for(const t of tags){
   const top=view==='blocks'?(1+Math.floor(t.h/30))*30:t.h,p=proj(t.w=[(t.x-CX)*KM,(CY-t.y)*KM,top*ex*KM])
   t.at=p&&p[0]>0&&p[0]<innerWidth&&p[1]>0&&p[1]<innerHeight&&(t===picked||seen(t.w))&&(t===picked||!ckOut(t.x,t.y))?p:null
   t.p.style.visibility=t.at&&names?'visible':'hidden'
   if(t.at)t.p.style.transform=`translate(${p[0]}px,${p[1]}px) scale(${cam.d>18?.6:1})`}
  const crowd=tags.length>150&&cam.d>9 // far out, a dot only where its name fits
  nShown=0
  for(const t of order){
   const p=t.at,[a,b]=tagSize[tags.indexOf(t)]
   let ok=!!p&&(names||t===picked)&&p[0]>a/2&&p[0]<wide-a/2&&p[1]>b&&p[1]<dock.top&&!(p[1]-b<hd.bottom&&p[0]-a/2<hd.right)
   if(ok&&t!==picked&&nShown>=nameMax)ok=false // the highest names come first; the cap stops the rest
   if(ok){const q=[p[0]-a/2-4,p[1]-b-2,p[0]+a/2+4,p[1]+2];ok=!used.some(u=>q[0]<u[2]&&q[2]>u[0]&&q[1]<u[3]&&q[3]>u[1]);if(ok){used.push(q);if(t!==picked)nShown++}}
   t.e.style.visibility=ok?'visible':'hidden';t.e.classList.toggle('on',t===picked)
   if(crowd&&!ok)t.p.style.visibility='hidden'
   if(ok)t.e.style.transform=`translate(${p[0]-a/2}px,${p[1]-b}px)`}
 }
 function focusAt(px,py,zm=10){const d=156543*Math.cos(37.5*Math.PI/180)/Math.pow(2,zm+(innerWidth<760?1:0))*innerHeight*KM/(2*Math.tan(FOV/2));cam={...cam,d};matrices();const r=ground(innerWidth/2,innerHeight/2),P=[(px-CX)*KM,(CY-py)*KM,0],E=P.map((v,k)=>v-r[k]*d*LENS);cam.x=E[0]-cam.B[0]*d*LENS;cam.y=E[1]-cam.B[1]*d*LENS;cam.d=d;goal={...cam};from={...cam};moveT=1;dirty=true}
// fly to a hill, keeping the current angle
 function go(t){
  const keep=cam,dk=$('dock').getBoundingClientRect(),y=(document.querySelector('header').getBoundingClientRect().bottom+dk.top)/2+30
  cam={...keep,d:Math.min(Math.max(1.6,4.2/Math.sqrt(K)),FINE?9*innerHeight*KM/(2*Math.tan(FOV/2)):9)};if(view!=='color'&&cam.pitch<.3)cam.pitch=VIEWS[view].pitch
  const top=view==='blocks'?(1+Math.floor(t.h/30))*30:t.h
  // put the summit itself at this distance, on the ray through its place on screen, however tall it is
  matrices();const sx=(innerWidth>=1000&&!$('hills').hidden?innerWidth-330:innerWidth)/2,r=ground(sx,y),P=[(t.x-CX)*KM,(CY-t.y)*KM,top*ex*KM],E=P.map((v,k)=>v-r[k]*cam.d*LENS)
  cam.d=E[2]/cam.B[2]/LENS;cam.x=E[0]-cam.B[0]*cam.d*LENS;cam.y=E[1]-cam.B[1]*cam.d*LENS
  goal={...cam};cam=keep;from={...keep};drift=false;picked=t;$('tip').hidden=true
  if(calm){cam={...goal};moveT=1}else moveT=0
  dirty=true
 }
 function fill(){
  const w=kind==='floor',f=kind==='fog'||w;$('hillBtn').textContent=f?'Places':'Hills';$('count').textContent=w?'Deepest first':f?'Foggiest neighborhoods first':HILLS.length+(M.short||' hills, highest first');$('list').replaceChildren()
  $('hillNote').hidden=f;if($('fogNote'))$('fogNote').hidden=!f;if($('floorNote'))$('floorNote').hidden=!w
  for(const t of f?tags:[...tags].sort((a,b)=>b.h-a.h)){if(!f&&ckOut(t.x,t.y))continue;const li=el('li'),b=el('button');b.append(el('strong',t.n),...(f?[el('span'),el('span',t.small.replace(/ a day| deep/,''))]:[el('span',(t.rough?'≈ ':'')+Math.round(t.h)+' m'),el('span',ft(t.h)+' ft')]));b.onclick=()=>{go(t);if(innerWidth<1000)hillsOpen(false)};li.append(b);$('list').append(li)}}
 fill()
 function hillsOpen(o){if(o)layers?.close();$('hills').hidden=!o;$('hillBtn').setAttribute('aria-expanded',o);dirty=true}
 $('hillBtn').onclick=()=>{const o=$('hills').hidden;if(o&&innerWidth<1000)moreOpen(false);hillsOpen(o)}
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('hills').hidden){hillsOpen(false);$('hillBtn').focus()}})
 const ticks=()=>{if(view!=='floor'&&wantFloor&&fl&&FL&&view!=='fog'){$('ticks').innerHTML=(M.ticks.map((h,i)=>`<span style="bottom:${Math.min(100,Math.sqrt(h/M.max)*100)}%">${h}${i===M.ticks.length-1?' m':''}</span>`).join(''))+`<span style="bottom:-22px;transform:none;white-space:normal;width:150px">Water drained: depths to ${Math.round(FL.deep)} m</span>`;return}if(view==='floor'){const a=[0,5,20,50,Math.round(FL.deep)];$('ticks').innerHTML=a.map((h,i)=>`<span style="bottom:${Math.sqrt(h/FL.deep)*100}%">${h}${i===4?' m deep':''}</span>`).join('');return}const sl=view==='slope',a=sl?[0,10,20,30,40]:M.ticks;$('ticks').innerHTML=a.map((h,i)=>`<span style="bottom:${sl?h*2.5:Math.min(100,Math.sqrt(h/M.max)*100)}%">${h}${i===a.length-1?(sl?'°+':' m'):sl?'°':''}</span>`).join('')}
 // drawing
 const SPEED=2600*K
 function draw(){
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr)
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  matrices()
  const mid=hit(innerWidth/2,innerHeight/2)||{h:0},mpp=(cam.d-mid.h*ex*KM/cam.B[2]/LENS)*2*Math.tan(FOV/2)/innerHeight/KM // meters per CSS pixel, at the ground in mid-screen
  if(FINE)pickTiles(mpp,mid.x==null?m2([cam.x,cam.y]):[mid.x,mid.y])
  const mode=MODES.indexOf(view)===3&&relief?(relief===3?10:7+relief):MODES.indexOf(view),dry=(mode===7||wantFloor)&&!!fl,t=calm?1e3:(now-t0)/1000
  let R=1e6,fade=1,live=false
  if(mode===1&&!calm){const far=Math.max(...[[0,0],[W*cell,0],[W*cell,H*cell],[0,H*cell]].map(c=>Math.hypot(c[0]-origin[0],c[1]-origin[1])))
   const run=far/SPEED,cyc=run+3.2,k=t%cyc;R=k*SPEED+60*K;fade=k<run+2?1:Math.max(0,1-(k-run-2)/1.1);live=true}
  const top=mode===0?Math.max(0,(t*LEVELS/2.2-3)*interval):1e4
  if(mode===0&&t<3||mode===2&&t<4.2)live=true
  const sun=TIMED(view)?sunAt(tod,date()):[0,0,1],warm=Math.min(1,Math.max(0,sun[2]/.42)),pow=Math.min(1,Math.max(0,(sun[2]+.012)/.12)),sunC=[1*pow,(.52+.42*warm)*pow,(.22+.62*warm)*pow]
  gl.viewport(0,0,w,h);gl.clearColor(.016,.027,.036,1);if(mode===3)gl.clearColor(.035,.075,.17,1);if(mode===8)gl.clearColor(.91,.87,.76,1);if(mode===9)gl.clearColor(.10,.44,.46,1);if(mode===10)gl.clearColor(.96,.96,.94,1);if(mode===5)gl.clearColor(.02,.03,.05,1);if(mode===7)gl.clearColor(.03,.045,.06,1)
  if(TIMED(view)){let d=Math.min(1,Math.max(0,(sun[2]+.12)/.47));d=d*d*(3-2*d);gl.clearColor(mix(.010,.10,d),mix(.018,.19,d),mix(.034,.27,d),1)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST)
  const use=s=>{gl.useProgram(s.p);const u=s.u;if(u.uCM){gl.uniform1i(u.uCM,6);gl.uniform1i(u.uCMon,CMON);gl.uniform1i(u.uChk,chk);gl.uniform2i(u.uCMS,CMW,CMH_)}
 gl.uniformMatrix4fv(u.uVP,false,vp);u.uEye&&gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uEx,ex);u.uTop&&gl.uniform1f(u.uTop,top)
   u.uR&&gl.uniform1f(u.uR,R);u.uFade&&gl.uniform1f(u.uFade,fade);u.uT&&gl.uniform1f(u.uT,t);u.uO&&gl.uniform2fv(u.uO,origin);u.uMode&&gl.uniform1i(u.uMode,mode);u.uG&&gl.uniform1i(u.uG,0);u.uB&&gl.uniform1i(u.uB,0);u.uAct&&gl.uniform1i(u.uAct,4);u.uGrid&&gl.uniform3f(u.uGrid,0,0,cell);u.uGN&&gl.uniform2i(u.uGN,W,H);u.uBase&&gl.uniform1i(u.uBase,active.length?1:0);u.uClip&&gl.uniform1i(u.uClip,0);
   if(u.uMesh){gl.uniform4f(u.uMesh,0,0,S,S/10);gl.uniform1i(u.uMN,NX);gl.uniform1i(u.uSk,0)}if(u.uLO){gl.uniform2f(u.uLO,0,0);gl.uniform1f(u.uLU,M.unit);gl.uniform1f(u.uInt,interval);gl.uniform1f(u.uPull,S*1.5*KM);gl.uniform1f(u.uDim,1)}
   u.uSun&&gl.uniform3fv(u.uSun,sun);u.uSunC&&gl.uniform3fv(u.uSunC,sunC);u.uShade&&gl.uniform1i(u.uShade,1);u.uFogH&&gl.uniform1i(u.uFogH,2);u.uHour&&gl.uniform1f(u.uHour,tod/60);u.uWind&&gl.uniform1f(u.uWind,wind);if(u.uDA){gl.uniform1i(u.uDA,drape?1+drape.fill:0);gl.uniform1i(u.uDr,5);if(drape){gl.uniform4fv(u.uDW,drape.win);gl.uniform1fv(u['uDX[0]'],drape.cx);gl.uniform1fv(u['uDY[0]'],drape.cy)}}return u}
  if(TIMED(view)&&shadeKey!==sun.join()){shadeKey=sun.join();gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,shadeF);gl.viewport(0,0,SW,SH);use(shade);gl.bindVertexArray(vNone);gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadeT);gl.activeTexture(gl.TEXTURE0)}
  gl.disable(gl.BLEND);gl.depthMask(false);use(sea);gl.bindVertexArray(vSea);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(true)
  if(mode===2){use(block);gl.bindVertexArray(vBlock);gl.drawArraysInstanced(gl.TRIANGLES,0,30,vBlock.n)}
  else{
   const lu=use(land);gl.bindVertexArray(vLand);gl.drawElements(gl.TRIANGLES,vLand.n,gl.UNSIGNED_INT,0)
   const square=(u,t)=>{gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.activeTexture(gl.TEXTURE0);u.uG&&gl.uniform1i(u.uG,3);u.uGrid&&gl.uniform3f(u.uGrid,t.x,t.y,t.c);u.uGN&&gl.uniform2i(u.uGN,t.W,t.H);u.uBase&&gl.uniform1i(u.uBase,0);u.uClip&&gl.uniform1i(u.uClip,M.open?0:1)}
   for(const t of active){square(lu,t);gl.uniform4f(lu.uMesh,t.nx,t.ny,25,9);gl.uniform1i(lu.uMN,203);gl.uniform1i(lu.uSk,1);gl.bindVertexArray(vTile);gl.drawElements(gl.TRIANGLES,vTile.n,gl.UNSIGNED_SHORT,0)}
   const bed=u=>{gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,fl.t);gl.activeTexture(gl.TEXTURE0);u.uG&&gl.uniform1i(u.uG,3);u.uGN&&gl.uniform2i(u.uGN,FL.W,FL.H)}
   if(dry){const u=use(floor);bed(u);gl.uniform1i(u.uMN,fl.N);gl.bindVertexArray(fl.mesh);gl.drawElements(gl.TRIANGLES,fl.mesh.n,gl.UNSIGNED_INT,0)}
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
   if(mode===6){
    let u=use(edge);gl.uniform2f(u.uPx,w/2,h/2);gl.uniform1f(u.uW,2*dpr);gl.bindVertexArray(vEdge);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,vEdge.n)
    u=use(sheet);gl.bindVertexArray(vSheet);for(let i=0;i<LAY;i++){gl.uniform1f(u.uZ,18+i*26);gl.drawElements(gl.TRIANGLES,vSheet.n,gl.UNSIGNED_SHORT,0)}}
   else{
   const u=use(line)
   const all=!M.major||mpp<interval*4.5;gl.uniform2f(u.uPx,w/2,h/2);gl.uniform1f(u.uW,(mpp<12*Math.min(K,3)?1.25:1)*dpr);gl.uniform1f(u.uMaj,Math.min(1,Math.max(.25,6.5*interval/mpp)));gl.uniform1f(u.uFine,all?Math.min(.85,Math.max(M.major?.12:.3,1.4*interval/mpp)):0)
   gl.bindVertexArray(vLine);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,(all?nv:M.major)-1)
    for(const t of active)if(t.vao){square(u,t);gl.uniform2f(u.uLO,t.nx,t.ny);gl.uniform1f(u.uLU,2);gl.uniform1f(u.uInt,5);gl.uniform1f(u.uPull,65*KM);gl.uniform1f(u.uDim,Math.min(1,8/mpp));gl.uniform1f(u.uMaj,Math.min(1,Math.max(.25,32/mpp)));gl.uniform1f(u.uFine,Math.min(.85,Math.max(.2,7/mpp)));gl.bindVertexArray(t.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,t.n)}
    if(dry){use(line);gl.uniform1i(u.uBase,0);gl.uniform1f(u.uLU,FL.unit);gl.uniform1f(u.uInt,-FL.step*FX);gl.uniform1f(u.uPull,120*KM);gl.uniform1f(u.uDim,Math.min(1,Math.max(.25,60/mpp)));gl.bindVertexArray(fl.lines);gl.uniform1f(u.uFine,Math.min(1,Math.max(.2,50/mpp)));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,fl.lines.n)}}
   gl.depthMask(true)}
  gl.bindVertexArray(null);label();layers?.moved();return live
 }
 function frame(ts){
  const dt=Math.min(.2,(ts-now)/1000);now=ts;let live=false
  if(moveT<1){moveT=Math.min(1,moveT+dt/1.1);const k=moveT*moveT*(3-2*moveT);for(const q of['x','y','d','yaw','pitch'])cam[q]=mix(from[q],goal[q],k);live=true}
  else if(drift&&!iso&&!calm){cam.yaw+=dt*.035;live=true} // slow turn on its own until a touch
  if(TIMED(view)&&play&&!calm){const a=+$('time').min,b=+$('time').max;wind+=dt*420;clock(tod+dt*(b-a)/(view==='fog'?26:18)>b?a:tod+dt*(b-a)/(view==='fog'?26:18));if(ts-t0>12e4)setPlay(false)}
  if((live||dirty||busy)&&!window.globeOpen){dirty=false;busy=draw()} // the globe is on top: skip the 3D redraw until it closes
  requestAnimationFrame(frame)
 }
 let busy=true
 // the description shows for a few seconds, and again while More is open
 let hintT=0
 function hint(s,stay){if(!s){$('say').textContent='';$('say').classList.add('gone');return}$('say').textContent=s;$('say').classList.remove('gone');clearTimeout(hintT);if(!stay)hintT=setTimeout(()=>{if($('more').hidden)$('say').classList.add('gone')},6000);$('say').dataset.stay=stay?1:''}
 function moreOpen(o){if($('more').hidden===!o)return;$('more').hidden=!o;$('moreBtn').setAttribute('aria-expanded',o);document.body.style.setProperty('--dock',$('dock').offsetHeight+'px')
  if(o&&$('say').textContent)$('say').classList.remove('gone');else if(!$('say').dataset.stay)$('say').classList.add('gone');dirty=true}
 $('extraBtn').onclick=()=>{const o=$('extra').hidden;$('extra').hidden=!o;$('extraBtn').setAttribute('aria-pressed',o);$('extraBtn').setAttribute('aria-expanded',o)};
$('findBtn').onclick=()=>{if($('hills').hidden)$('hillBtn').click();$('hillFind').focus()};
$('hillFind').oninput=e=>{const q=e.target.value.trim().toLowerCase();for(const li of $('list').children)li.hidden=!!q&&!li.textContent.toLowerCase().includes(q)};
$('moreBtn').onclick=()=>{const o=$('more').hidden;if(o&&innerWidth<1000){hillsOpen(false);layers?.close()}moreOpen(o)}
// a tap outside an open menu closes it; a tap inside keeps it open
// a point is hidden when its county is unchecked (page grid cells, 140 m)
function ckOut(x,y){if(!CMON||!CMASK)return false;const i=Math.floor(x/M.cell),j=Math.floor(y/M.cell);if(i<0||j<0||i>=CMW||j>=CMH_)return true;return !((chk>>CMASK[j*CMW+i])&1)}
if(M.cmask)fetch(dir+'county.bin?v='+V).then(r=>r.arrayBuffer()).then(async buf=>{
 const raw=new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 CMASK=raw;CMW=M.W;CMH_=M.H
 gl.activeTexture(gl.TEXTURE6);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8UI,CMW,CMH_,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,raw);gl.activeTexture(gl.TEXTURE0)
 CMON=1;tagSize=null;dirty=true}).catch(e=>console.warn('No county masks',e))
// the checkboxes: each county row, and each region row that sets its counties together
const areaSync=()=>{let c=0;document.querySelectorAll('#areas input[data-leaf]').forEach(i=>{if(i.checked)c|=1<<+i.dataset.leaf});chk=c;if(document.body.dataset.area==='bay')document.body.classList.toggle('sf',c===2);
 document.querySelectorAll('#areas input[data-group]').forEach(g=>{g.checked=g.dataset.group.split(',').every(b=>c>>+b&1)});tagSize=null;dirty=true;fill()}
document.querySelectorAll('#areas input').forEach(i=>i.addEventListener('change',()=>{if(i.dataset.group)document.querySelectorAll('#areas input[data-leaf]').forEach(l=>{if(i.dataset.group.split(',').includes(l.dataset.leaf))l.checked=i.checked});areaSync()}))
// the sliding pill under the selected view
function slide(){const b=$('views').querySelector('[aria-pressed=true]'),sl=$('views').querySelector('.slide');if(b&&sl){sl.style.top=b.offsetTop+'px';sl.style.height=b.offsetHeight+'px'}}
addEventListener('resize',slide)
let closedAt=0
addEventListener('pointerdown',e=>{
 if(e.target.closest?.('#more,#hills,#layers,#moreBtn,#hillBtn,#layerBtn,#dock,header,#readout'))return
 const open=!$('more').hidden||!$('hills').hidden||!!layers?.isOpen()
 if(!open)return
 moreOpen(false);hillsOpen(false);layers?.close();closedAt=performance.now()
},true)
 const ends=()=>{const v=$('views');v.classList.toggle('l',v.scrollLeft>4);v.classList.toggle('r',v.scrollLeft+v.clientWidth<v.scrollWidth-4)}
 $('views').addEventListener('scroll',ends,{passive:true});addEventListener('resize',ends);document.fonts?.ready.then(ends);ends()
 // Isometric on/off: the same view, animated to the new lens. Drag still turns it, around a diagonal snapped on entry.
const isoYaw=y=>DIAG+Math.round((y-DIAG)/(2*DIAG))*2*DIAG
function lens(on){iso=on;PF=on?ISO_FOV:FOV;LENS=on?Math.tan(FOV/2)/Math.tan(ISO_FOV/2):1}
function setIso(on){
  if(!cam)return
  lens(on);cam.yaw=Math.atan2(Math.sin(cam.yaw),Math.cos(cam.yaw));if(on)cam.yaw=isoYaw(cam.yaw)
  $('isoBtn').setAttribute('aria-pressed',on);
  goal=home(view);from={...cam};moveT=0;drift=false;dirty=true}
function show(v,jump){
  if(!VIEWS[v]||v==='fog'&&!FG||v==='floor'&&!FL)v='lines'
  view=v;$('title').textContent=VIEWS[v].t;hint(v==='floor'&&!fl?'Loading the floor of the Bay…':VIEWS[v].s+(jump&&!matchMedia('(hover:hover)').matches?' Drag to turn. Two fingers move and zoom.':''),v==='fog'||v==='floor'&&!fl);moreOpen(false);if(v==='floor')loadFloor();$('key').hidden=v!=='color'&&v!=='slope'&&v!=='floor';$('key').className=v;ticks();$('day').hidden=!TIMED(v);$('date').hidden=v!=='sun';use2(v==='fog'||v==='floor'?v:'hills');$('tip').hidden=true
  document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));slide()
  const on=$('views').querySelector('[aria-pressed=true]');if(on)$('views').scrollTo({left:on.offsetLeft-($('views').clientWidth-on.offsetWidth)/2,behavior:calm||jump?'auto':'smooth'})
  if(TIMED(v)){setRange(calm?(v==='fog'?450:600):0);setPlay(!calm)}else setPlay(play)
  document.body.style.setProperty('--dock',$('dock').offsetHeight+'px');goal=(cam&&!jump)?{...cam}:home(v);drift=true;t0=now
  if(jump||calm||!cam){cam={...goal};moveT=1}else{from={...cam};from.yaw=Math.atan2(Math.sin(cam.yaw),Math.cos(cam.yaw));moveT=0}
  dirty=true}
 const stop=()=>{drift=false;moveT=1;$('tip').hidden=true;dirty=true}
 const zoom=(f,px=innerWidth/2,py=innerHeight/2)=>{const nd=Math.min(80,Math.max(1.2/Math.min(K,4),cam.d*f)),was={...cam};f=nd/cam.d
  const ox=cam.x,oy=cam.y;const r=ground(px,py);if(r[2]<-.05){const s=-eye[2]/r[2];if(s<cam.d*3*LENS){cam.x=mix(eye[0]+r[0]*s,cam.x,f);cam.y=mix(eye[1]+r[1]*s,cam.y,f)}}cam.d=nd;clamp(ox,oy)
  if(f<1){matrices();const[x,y]=m2(eye);if(eye[2]<hAt(x,y)*ex*KM+.12)Object.assign(cam,was)}} // stay above the hills
 const clamp=()=>{cam.pitch=Math.max(0,Math.min(1.35,cam.pitch));dirty=true} // no position lock: the view pans freely from load
 const pan=(dx,dy)=>{const ox=cam.x,oy=cam.y,k=2*Math.tan(FOV/2)*cam.d/innerHeight,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),b=dy*k/Math.max(.35,Math.cos(cam.pitch));dx*=k;cam.x-=c*dx+s*b;cam.y-=s*dx-c*b;clamp(ox,oy)}
 const turn=(dx,dy)=>{cam.yaw-=dx*.006;if(!iso)cam.pitch-=dy*.005;clamp()}
 // pointers
 const pts=new Map();let moved=0,multi=false
 cv.addEventListener('contextmenu',e=>e.preventDefault())
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(!pts.size){moved=0;multi=false}pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size>1)multi=true})
 cv.addEventListener('pointermove',e=>{
  const p=pts.get(e.pointerId);if(!p)return
  const q=[e.clientX,e.clientY],dx=q[0]-p[0],dy=q[1]-p[1];moved+=Math.hypot(dx,dy);if(moved<6&&pts.size<2)return
  if(moveT<1||drift)stop();$('tip').hidden=true
  if(pts.size===1){(e.buttons===2||e.shiftKey)?pan(dx,dy):turn(dx,dy)}
  else if(pts.size===2){
   const o=[...pts].find(([id])=>id!==e.pointerId)[1],a=[p[0]-o[0],p[1]-o[1]],b=[q[0]-o[0],q[1]-o[1]]
   pan(dx/2,dy/2);matrices();zoom(Math.max(.5,Math.min(2,Math.hypot(...a)/Math.max(1,Math.hypot(...b)))),(q[0]+o[0])/2,(q[1]+o[1])/2)
   let r=Math.atan2(b[1],b[0])-Math.atan2(a[1],a[0]);r=Math.atan2(Math.sin(r),Math.cos(r));cam.yaw+=r}
  pts.set(e.pointerId,q)})
 const up=e=>{
  if(!pts.delete(e.pointerId)||pts.size||multi||moved>=6||e.type==='pointercancel'||e.button)return
  if(performance.now()-closedAt<400)return // this tap only closed a menu
  if(!$('hills').hidden&&innerWidth<1000){hillsOpen(false);return}
  if(layers?.isOpen()&&innerWidth<1000){layers.close();return}
  const near=view==='ripple'||!names?null:tags.filter(t=>t.at).map(t=>[Math.hypot(t.at[0]-e.clientX,t.at[1]-e.clientY),t]).sort((a,b)=>a[0]-b[0])[0]
  if(near&&near[0]<16){picked=near[1];drift=false;moveT=1;$('tip').hidden=true;dirty=true;return}
  picked=null;dirty=true
  const p=hit(e.clientX,e.clientY);if(!p){$('tip').hidden=true;return}
  if(view==='ripple'){origin=[p.x,p.y];t0=now;dirty=true;if(!calm)return}
  const G=active.find(t=>p.x>=t.nx&&p.x<t.nx+5000&&p.y>=t.ny&&p.y<t.ny+5000)??BASE;if(G!==BASE&&p.h>=.05)p.h=hAt(p.x,p.y,G)
  const tip=$('tip');drift=false;moveT=1;const at=p.f&&p.f.z>=0?`Flat or pond · ${p.f.z.toFixed(1)} m high · ${HOW[p.f.s]}`:p.f?`${Math.max(0,-p.f.z).toFixed(p.f.z>-10?1:0)} m deep · ${Math.max(0,ft(-p.f.z))} ft · ${HOW[p.f.s]}`:p.h<.05?'Water or outside this area':view==='slope'?`${slopeAt(p.x,p.y,G)}° slope`:`${Math.round(p.h)} m · ${Math.round(p.h*3.28084)} ft`,on=layers?.identify(p.x,p.y)||[]
  tip.replaceChildren(...on.map(t=>el('p',t)),...(p.h<.05&&!p.f?[]:[el('span',at)]));if(!tip.childElementCount){tip.hidden=true;return}tip.className=on.length?'wide':''
  tip.hidden=false;const w=tip.offsetWidth;tip.style.transform=`translate(${Math.max(6,Math.min(innerWidth-w-6,e.clientX-w/2))}px,${Math.max(6,e.clientY-46)}px)`}
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)
 cv.addEventListener('wheel',e=>{e.preventDefault();stop();zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY*(e.deltaMode?20:1)))*(e.ctrlKey?.01:.003)),e.clientX,e.clientY)},{passive:false})
 cv.addEventListener('keydown',e=>{const k=e.key,a={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,-14],ArrowDown:[0,14]}[k]
  if(a){stop();e.shiftKey?pan(-a[0]*2,-a[1]*2):turn(...a)}else if(k==='+'||k==='=')stop(),zoom(.85);else if(k==='-')stop(),zoom(1.18);else return
  e.preventDefault()})
 $('views').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v){if(v==='color'&&relief){relief=0;document.body.classList.remove('relief','teal','paper');if($('reliefBtn'))$('reliefBtn').setAttribute('aria-pressed','false');}show(v);history.replaceState(null,'','#'+v)}}
 let flat=false,flatEx=3
 $('replay').onclick=()=>{if(TIMED(view))setPlay(!play);else{t0=now;dirty=true}}
 $('time').oninput=e=>{if(play)setPlay(false);wind+=(+e.target.value-tod)*22;clock(+e.target.value)}
 $('date').onchange=e=>{day=e.target.value?e.target.value.split('-').map(Number):[LA[1],LA[2]];setRange(tod)}
 const setNames=v=>{names=v;for(const id of['nameBtn','nameTog'])$(id).setAttribute('aria-pressed',v);dirty=true}
$('nameBtn').onclick=()=>setNames(!names);$('nameTog').onclick=()=>setNames(!names);$('nameMax').onchange=e=>{nameMax=+e.target.value||Infinity;dirty=true}
$('nameMax').value=String(nameMax);setNames(names)
 $('reset').onclick=()=>{flat=false;ex=3;origin=M.origin;picked=null;if(iso)cam.yaw=isoYaw(VIEWS[view].yaw);cam=null;show(view);if(M.focus)focusAt(M.focus[0],M.focus[1],M.focusZoom||10)}
$('isoBtn').onclick=()=>setIso(!iso)
 $('replay').hidden=calm
 addEventListener('hashchange',()=>show(location.hash.slice(1)))
 addEventListener('resize',()=>{tagSize=null;document.body.style.setProperty('--dock',$('dock').offsetHeight+'px');if(moveT>=1&&drift)cam={...home(view)};dirty=true})
 document.fonts?.ready.then(()=>{tagSize=null;dirty=true})
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('The 3D view was paused by the browser. Reload to bring it back.')})
 // the ground on screen, in page meters, for the layers
 const bounds=()=>{const X=W*cell,Y=H*cell;let b=[1e9,1e9,-1e9,-1e9];for(const z of[0,TOP*ex*.6])for(let j=0;j<=6;j++)for(let i=0;i<=6;i++){const r=ground(i/6*innerWidth,j/6*innerHeight),s=r[2]<-1e-3?Math.min(90,(z-eye[2])/r[2]):90,[x,y]=m2([eye[0]+r[0]*s,eye[1]+r[1]*s]);b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]}
  const p=.06*Math.max(X,Y),k=(v,a)=>Math.max(-p,Math.min(a+p,v));b=[k(b[0],X),k(b[1],Y),k(b[2],X),k(b[3],Y)];return b[2]-b[0]>50&&b[3]-b[1]>50?b:[-p,-p,X+p,Y+p]}
 import('./layers.js?v='+V).then(L=>{layers=L.setup({M,V,origin:M.utm||[542615,4187600],area:M.fog?'':document.body.dataset.area,bounds,hAt,mpp:()=>cam.d*2*Math.tan(FOV/2)/innerHeight/KM,closeOthers:()=>hillsOpen(false),
  clear(){drape=null;dirty=true},
  upload(c,win,cx,cy,fill){gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,drapeT);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(aniso)gl.texParameteri(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);gl.activeTexture(gl.TEXTURE0);drape={win,cx,cy,fill};dirty=true}})}).catch(e=>console.error(e))
 now=performance.now();
$('wait').hidden=true;show(location.hash.slice(1)||M.defaultView||'lines',true);if(window.parent!==window)addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='globe-spot')return;spotFromGlobe(e.data.lat,e.data.lon,e.data.mpp);e.source.postMessage({type:'globe-spot-ready'},location.origin)});if($('floorBtn')){$('floorBtn').hidden=!FL;}if($('reliefBtn'))$('reliefBtn').onclick=()=>{relief=(relief+1)%4;document.body.classList.toggle('relief',relief>0);document.body.classList.toggle('teal',relief===2);document.body.classList.toggle('paper',relief===3);$('reliefBtn').setAttribute('aria-pressed',relief>0);if(relief&&view!=='color')show('color');dirty=true};if($('floorBtn'))$('floorBtn').onclick=()=>{wantFloor=!wantFloor;$('floorBtn').setAttribute('aria-pressed',wantFloor);if(wantFloor)loadFloor();ticks();dirty=true};if(M.focus){focusAt(M.focus[0],M.focus[1],M.focusZoom||10);picked=null;drift=true}if(document.body.dataset.area==='bay')areaSync();$('wait').hidden=true;requestAnimationFrame(frame)

}

