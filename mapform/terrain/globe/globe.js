// Rotatable globe for the Bay Area terrain pages: continents, a lat/lon grid, the county shapes, and the Regions at their true coordinates.
// Zoom is logarithmic from the whole Earth down to the terrain's own scale; past the handoff scale over a place, its terrain takes over.
(()=>{
const $=id=>document.getElementById(id)
const box=$('globe'),cv=$('globeCv'),read=$('globeRead'),sel=$('globeSel'),home=$('globeHome'),dive=$('globeDive'),back=$('globeBack')
if(!box||!cv||!window.d3)return
// the one on/off control, always on top: opens the globe, or closes it along with any terrain it had opened
const btn=document.createElement('button');btn.id='globeToggle';btn.type='button';btn.textContent='Globe';btn.setAttribute('aria-pressed','false');document.body.appendChild(btn)
document.body.appendChild(box) // the page's dock is not closed in its markup, so a fixed overlay inside it would size to the dock
const ctx=cv.getContext('2d'),d3=window.d3,BASE='/mapform/terrain/'
// [key, name, lat, lon, link from the Bay page]; coordinates are each area's center (meta.json ll)
const SITES=[
 ['sf','San Francisco',37.771,-122.436,'sf/'],['marin','Marin',38.068,-122.721,'marin/'],
 ['san-mateo','San Mateo',37.408,-122.322,'san-mateo/'],['alameda','Alameda',37.679,-121.905,'alameda/'],
 ['contra-costa','Contra Costa',37.911,-121.983,'contra-costa/'],['santa-clara','Santa Clara',37.19,-121.705,'santa-clara/'],
 ['sonoma','Sonoma',38.483,-122.939,'sonoma/'],['napa','Napa',38.51,-122.353,'napa/'],
 ['solano','Solano',38.291,-122,'solano/'],['bay9','Bay Area',37.883,-122.358,'bay9/'],
 ['monterey','Monterey',36.351,-121.088,'monterey/'],['santa-cruz','Santa Cruz',37.068,-121.949,'santa-cruz/'],
 ['san-benito','San Benito',36.597,-121.118,'san-benito/'],['bay','Bay to Big Sur',37.332,-121.842,'']
].map(s=>[s[0],s[1],s[2],s[3],BASE+s[4]])
// which county shapes a region covers
const BAY9=['sf','marin','san-mateo','alameda','contra-costa','santa-clara','sonoma','napa','solano']
const GROUP={bay9:BAY9,bay:[...BAY9,'santa-cruz','monterey','san-benito']}
const HOME_VIEW=[37.9,-122.1] // where the globe starts and returns to
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches // with Reduce Motion on: no resting spin, and flights jump
const SPIN=4,FLICK_MAX=240 // degrees per second; FLICK_MAX caps a swipe
const EARTH=6371000,HANDOFF_MPP=40,REGION_MPP=170 // meters per screen pixel: where a region is framed, and where its terrain takes over
const grat=null,sphere={type:'Sphere'}
const equator={type:'LineString',coordinates:Array.from({length:361},(_,i)=>[i-180,0])}
const proj=d3.geoOrthographic().clipAngle(90).precision(.4),path=d3.geoPath(proj,ctx)
const GV=(document.currentScript&&document.currentScript.dataset.v)||'' // cache-busting version from the page
const vq=p=>BASE+'globe/'+p+(GV?'?v='+GV:'')
let land=null,counties=null,relief=null,reliefImg={},loading=false,open=false,loopOn=false,last=0
// rot: [longitude turn, latitude turn] in degrees; the globe's center is [-rot[0], -rot[1]]
// lz: log of the zoom; R = R0 * exp(lz), so R is the globe's radius in pixels
let rot=[-HOME_VIEW[1],-HOME_VIEW[0],0],lz=0,lzGoal=0,R0=200,R=200,lzMax=10,cx=0,cy=0,W=0,H=0,hover=null,pick=null,down=null,moved=0,anim=null,readText='',w=[-SPIN,0],tr=[],lastRot=null,streak=0,lastWheel=0
let hint=$('globeHint');const pts=new Map(),K=57.3 // degrees of turn per pixel at the globe's radius
const ll=(lat,lon)=>`${Math.abs(lat).toFixed(2)}° ${lat>=0?'N':'S'}, ${Math.abs(lon).toFixed(2)}° ${lon>=0?'E':'W'}`
const center=()=>[-rot[0],-rot[1]]
const clampLat=v=>Math.max(-90,Math.min(90,v))
const clampLz=v=>Math.max(0,Math.min(lzMax,v))
const lerp=(a,b,k)=>a+(b-a)*k
const easeIO=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2
const lzFor=mpp=>Math.log(EARTH/mpp/R0)

function stroke(obj,color,w,blur,glow){ctx.save();ctx.beginPath();path(obj);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.shadowColor=glow;ctx.shadowBlur=blur;ctx.stroke();ctx.restore()}
function size(){const dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);cx=W/2;cy=H/2;R0=Math.min(W,H)*.42;lzMax=lzFor(HANDOFF_MPP)}

// grid lines every step that fits the screen: coarse when far out, fine when close in; only the part on screen is drawn
function graticule(){
 const ppd=R*Math.PI/180,cands=[15,5,1,.5,.1,.05,.01,.005,.001,.0005]
 const s=cands.find(c=>c*ppd<=150)||cands[cands.length-1]
 const c=center(),win=Math.max(2,Math.min(90,W/(2*ppd)*1.4))
 return d3.geoGraticule().extent([[Math.max(-180,c[0]-win),Math.max(-89.9,c[1]-win)],[Math.min(180,c[0]+win),Math.min(89.9,c[1]+win)]]).step([s,s])()
}

// the terrain of the area under the centre, laid on the globe at its true place and size; it fades in as the area grows on screen
function drawRelief(){
 if(!relief)return
 const c=center();let best=null,area=1e9
 for(const k in relief){const q=relief[k].corners,la=[q.nw[0],q.ne[0],q.sw[0]],lo=[q.nw[1],q.ne[1],q.sw[1]]
  const a0=Math.min(...la),a1=Math.max(...la),o0=Math.min(...lo),o1=Math.max(...lo)
  if(c[1]>=a0&&c[1]<=a1&&c[0]>=o0&&c[0]<=o1){const A=(a1-a0)*(o1-o0);if(A<area){area=A;best=k}}}
 if(!best)return
 const r=relief[best],q=r.corners,P=['nw','ne','sw'].map(n=>proj([q[n][1],q[n][0]]))
 if(P.some(p=>!p))return
 const wpx=Math.hypot(P[1][0]-P[0][0],P[1][1]-P[0][1]),alpha=Math.max(0,Math.min(1,(wpx-30)/170))
 if(alpha<=0)return
 const im=reliefImg[best]||(reliefImg[best]=(()=>{const i=new Image();i.src=vq('relief/'+best+'.png');return i})())
 if(!im.complete||!im.naturalWidth)return
 ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=true
 // map the image's north-west, north-east and south-west corners onto the screen
 ctx.transform((P[1][0]-P[0][0])/r.w,(P[1][1]-P[0][1])/r.w,(P[2][0]-P[0][0])/r.h,(P[2][1]-P[0][1])/r.h,P[0][0],P[0][1])
 ctx.drawImage(im,0,0);ctx.restore()
}
function draw(){
 proj.scale(R).translate([cx,cy]).rotate(rot)
 ctx.fillStyle='#03070c';ctx.fillRect(0,0,W,H)
 const g=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.05,cx,cy,R)
 g.addColorStop(0,'rgba(70,190,220,.30)');g.addColorStop(.75,'rgba(12,58,84,.22)');g.addColorStop(1,'rgba(4,20,32,.6)')
 ctx.beginPath();path(sphere);ctx.fillStyle=g;ctx.fill()
 if(land){const fa=R<4000?.14:Math.max(0,.14*(1-(R-4000)/16000));if(fa>0){ctx.beginPath();path(land);ctx.fillStyle=`rgba(130,240,255,${fa})`;ctx.fill()}stroke(land,'rgba(170,248,255,.85)',1.1,0,'')}
 stroke(graticule(),'rgba(110,230,255,.42)',.8,0,'')
 stroke(equator,'#ffb347',1.8,16,'rgba(255,170,60,.95)')
 drawRelief()
 stroke(graticule(),'rgba(110,230,255,.5)',.6,0,'') // the grid again, over the relief
 // county shapes: all faint, the picked region bright
 if(counties){const on=pick?GROUP[pick]||[pick]:[]
  for(const k in counties){const hit=on.includes(k);ctx.beginPath();path(counties[k]);if(hit){ctx.fillStyle='rgba(120,240,255,.16)';ctx.fill()}
   ctx.lineWidth=hit?1.6:.7;ctx.strokeStyle=hit?'rgba(255,179,71,.95)':'rgba(140,240,255,.45)';ctx.shadowColor=hit?'rgba(255,170,60,.9)':'rgba(80,230,255,.5)';ctx.shadowBlur=hit?12:4;ctx.stroke();ctx.shadowBlur=0}}
 stroke(sphere,'rgba(140,240,255,.7)',1.2,14,'rgba(80,230,255,.9)')
 const c=center()
 ctx.font='600 12px system-ui,sans-serif';ctx.textBaseline='middle';const placed=[]
 // the picked place goes first and always gets its label; other labels skip any spot already taken
 for(const s of [...SITES].sort((a,b)=>(pick===b[0])-(pick===a[0]))){
  if(d3.geoDistance([s[3],s[2]],c)>Math.PI/2)continue
  const q=proj([s[3],s[2]]);if(!q||q[0]<-50||q[0]>W+50||q[1]<-50||q[1]>H+50)continue
  const on=pick===s[0]
  ctx.save();ctx.beginPath();ctx.arc(q[0],q[1],on?6:3.5,0,Math.PI*2);ctx.fillStyle=on?'#ffb347':'#dff9ff';ctx.shadowColor=on?'#ffb347':'#5ee6ff';ctx.shadowBlur=12;ctx.fill();ctx.restore()
  const tw=ctx.measureText(s[1]).width,rx=q[0]+8,ry=q[1]-7,box=[rx-2,ry-8,rx+tw+2,ry+8]
  if(on||!placed.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1])){placed.push(box);ctx.save();ctx.fillStyle='#dff9ff';ctx.shadowColor='#37d6ff';ctx.shadowBlur=6;ctx.fillText(s[1],rx,ry);ctx.restore()}
 }
 let t='Center   '+ll(c[1],c[0])
 if(hover)t+='\nCursor   '+ll(hover[1],hover[0])
 if(t!==readText){readText=t;read.textContent=t}
}

// one loop while the globe is open: it runs a flight if one is set, else coasts and eases its zoom
function frame(now){
 loopOn=false
 if(!open)return
 const dt=last?Math.min(.064,(now-last)/1000):0;last=now
 if(anim){
  const k=anim.ms?Math.min(1,(now-anim.t0)/anim.ms):1,e=easeIO(k),f=anim.from,t=anim.to
  rot=[lerp(f[0],t[0],e),lerp(f[1],t[1],e),0];lz=lerp(f[2],t[2],e);lzGoal=lz
  if(k>=1)anim=null
 }else{
  if(!down&&pts.size===0){
   // coasts like the cube: the speed above the resting turn dies off with the cube's curve; the resting turn stays (none while a place is picked)
   const base=REDUCE||pick||still||lz>2?[0,0]:[-SPIN,0],ex=[w[0]-base[0],w[1]-base[1]],sp=Math.hypot(...ex)*Math.PI/180
   const k=Math.exp(-(.45+.75*Math.exp(-sp/3))*dt)
   w=[base[0]+ex[0]*k,base[1]+ex[1]*k]
   rot[0]+=w[0]*dt;rot[1]=clampLat(rot[1]+w[1]*dt);if(Math.abs(rot[1])>=90)w[1]=0
  }
  lz+=(lzGoal-lz)*(1-Math.exp(-10*dt))
  if(hint&&lz>2){hint.hidden=true;hint=null}
  // reaching the handoff scale over a place: its terrain takes over
  if(lz<lzMax-.3)noDive=false
  if(!diveSite&&!noDive&&lz>=lzMax-.02&&pts.size<2){const s=nearestSite(.026);if(s){lz=lzMax;openDive(s)}}
 }
 lz=clampLz(lz);lzGoal=clampLz(lzGoal)
 R=R0*Math.exp(lz)
 draw()
 loopOn=true;requestAnimationFrame(frame)
}
function start(){if(!loopOn&&open){loopOn=true;last=0;requestAnimationFrame(frame)}}

// fly to a place: turn the shortest way round, then zoom to the region's scale
function fly(lat,lon,lzTo,ms){
 w=[0,0];const a=[rot[0],rot[1],lz];const dl=((-lon-a[0])%360+540)%360-180
 anim={t0:performance.now(),ms:REDUCE?0:ms,from:a,to:[a[0]+dl,clampLat(-lat),clampLz(lzTo)]}
 start()
}
function show(s){
 pick=s[0];sel.hidden=false;sel.replaceChildren()
 sel.append(`${s[1]} · ${ll(s[2],s[3])} `)
 const a=document.createElement('a');a.href=s[4];a.textContent='Open terrain';sel.append(a)
}
function resetView(){pick=null;sel.hidden=true;fly(HOME_VIEW[0],HOME_VIEW[1],0,1400)}
function pickAt(x,y){
 const c=center();let best=null,bd=18
 for(const s of SITES){if(d3.geoDistance([s[3],s[2]],c)>Math.PI/2)continue;const q=proj([s[3],s[2]]),d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;best=s}}
 return best
}
function loadData(){if(loading)return;loading=true
 fetch(vq('land.json')).then(r=>r.json()).then(j=>{land=j}).catch(e=>console.warn('No land data',e))
 fetch(vq('counties.json'))
 fetch(vq('relief/relief.json')).then(r=>r.json()).then(j=>{relief=j}).catch(e=>console.warn('No relief data',e))
 .then(r=>r.json()).then(j=>{counties=j}).catch(e=>console.warn('No county data',e))
}
function setOpen(o){
 if(!o&&diveSite){diveSite=null;dive.hidden=true;dive.removeAttribute('src');back.hidden=true;cv.style.opacity=1}
 if(!o&&open&&window.terrainGoto){const c=center();window.terrainGoto(c[1],c[0],EARTH/R)} // the terrain takes the globe's place and scale
 open=o;window.globeOpen=o;box.hidden=!o;btn.setAttribute('aria-pressed',o);btn.textContent=o?'Close globe':'Globe'
 if(o){loadData();size();start();cv.focus()
  // opened from the terrain: the globe starts at the terrain's current place and scale
  const s=window.terrainSpot&&window.terrainSpot()
  if(s){pick=null;sel.hidden=true;anim=null;w=[0,0];rot=[-s.lon,-s.lat,0];lzGoal=lz=clampLz(lzFor(s.mpp));noDive=true;still=true}
 }
}

// past the handoff scale over a place, its terrain page fades in over the globe once it has started: no blank page, no extra tap
let diveSite=null,noDive=false,still=false // still: opened from the terrain, so the place stays put until a swipe // noDive: opened from the terrain at close range, so no handoff until the view has zoomed out
function nearestSite(maxRad){const c=center();let best=null,bd=maxRad;for(const s of SITES){const d=d3.geoDistance([s[3],s[2]],c);if(d<bd){bd=d;best=s}}return best}
function openDive(s){
 diveSite=s;dive.hidden=false;dive.style.opacity=0
 let shown=false,timer=0
 // the page answers once it has moved its camera to this spot and scale; then the terrain fades in
 const reveal=()=>{if(shown||diveSite!==s)return;shown=true;clearInterval(timer);removeEventListener('message',onMsg);dive.style.opacity=1;cv.style.opacity=0;back.hidden=false}
 const onMsg=e=>{if(e.source===dive.contentWindow&&e.data?.type==='globe-spot-ready')setTimeout(reveal,150)} // one frame to draw the spot
 const send=()=>{if(!shown&&diveSite===s&&dive.contentWindow)dive.contentWindow.postMessage({type:'globe-spot',lat:s[2],lon:s[3],mpp:EARTH/R},location.origin)}
 addEventListener('message',onMsg)
 timer=setInterval(send,150);setTimeout(reveal,15000) // the terrain takes a few seconds to start on a phone
 dive.onload=send
 dive.src=s[4]
}
function closeDive(){
 const s=diveSite;diveSite=null;dive.hidden=true;dive.removeAttribute('src');dive.style.opacity=0;back.hidden=true;cv.style.opacity=1
 if(s){pick=s[0];sel.hidden=false;fly(s[2],s[3],lzFor(REGION_MPP),600)}
}
back.addEventListener('click',closeDive)

cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);anim=null;w=[0,0]
 if(pts.size===1){down=[e.clientX,e.clientY,rot[0],rot[1]];moved=0;tr=[];lastRot=[rot[0],rot[1]]}else{down=null}})
cv.addEventListener('pointermove',e=>{
 if(!pts.has(e.pointerId)){if(!down){const v=proj.invert([e.clientX,e.clientY]);hover=v&&d3.geoDistance(v,center())<=Math.PI/2?v:null}return}
 const prev=pts.get(e.pointerId),cur=[e.clientX,e.clientY]
 if(pts.size===2){
  const o=[...pts].find(([id])=>id!==e.pointerId)[1],d0=Math.hypot(prev[0]-o[0],prev[1]-o[1]),d1=Math.hypot(cur[0]-o[0],cur[1]-o[1])
  if(d0>0&&d1>0)lzGoal=clampLz(lzGoal+Math.log(d1/d0));pts.set(e.pointerId,cur);return
 }
 pts.set(e.pointerId,cur)
 if(down){const dx=cur[0]-down[0],dy=cur[1]-down[1];moved=Math.max(moved,Math.hypot(dx,dy))
  rot=[down[2]+dx*K/R,clampLat(down[3]-dy*K/R),0];hover=null
  tr.push([e.timeStamp,rot[0]-lastRot[0],rot[1]-lastRot[1]]);lastRot=[rot[0],rot[1]];while(tr.length&&e.timeStamp-tr[0][0]>90)tr.shift()}
})
const up=e=>{
 if(pts.has(e.pointerId)&&pts.size===1&&down&&moved<6){const s=pickAt(e.clientX,e.clientY);if(s){show(s);fly(s[2],s[3],lzFor(REGION_MPP),1400)}}
 const swiped=pts.size===1&&down&&moved>=6
 pts.delete(e.pointerId)
 if(pts.size===0){
  down=null;hover=null
  // the last 90 ms of a swipe become the spin it leaves behind
  const a=tr.filter(t=>e.timeStamp-t[0]<90)
  if(swiped)still=false
  if(swiped&&a.length){const T=Math.max((e.timeStamp-a[0][0])/1000,.03);w=[a.reduce((s,t)=>s+t[1],0)/T,a.reduce((s,t)=>s+t[2],0)/T];const l=Math.hypot(...w);if(l>FLICK_MAX)w=w.map(v=>v*FLICK_MAX/l)}
  else if(!anim)w=[pick||REDUCE||still||lz>2?0:-SPIN,0]
 }
}
cv.addEventListener('pointerup',up)
cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size===0){down=null;w=[-SPIN,0]}})
cv.addEventListener('pointerleave',()=>{if(!down)hover=null})
// scroll zoom eases in: each step in one gesture is a little bigger than the last, so a slow start speeds up
cv.addEventListener('wheel',e=>{e.preventDefault();const now=performance.now()
 streak=now-lastWheel>260?1:streak+1;lastWheel=now;anim=null
 const dir=e.deltaY<0?1:-1
 lzGoal=clampLz(lzGoal+dir*.03*Math.min(streak,8)*Math.min(2,Math.max(.8,Math.abs(e.deltaY)/40)))},{passive:false})
cv.addEventListener('keydown',e=>{const s=3;let k=true
 if(e.key==='ArrowLeft')rot[0]+=s;else if(e.key==='ArrowRight')rot[0]-=s;else if(e.key==='ArrowUp')rot[1]=clampLat(rot[1]-s);else if(e.key==='ArrowDown')rot[1]=clampLat(rot[1]+s);else k=false
 if(k){e.preventDefault();anim=null;w=[0,0]}})
btn.addEventListener('click',()=>setOpen(!open))
if(home)home.addEventListener('click',resetView)
addEventListener('keydown',e=>{if(open&&e.key==='Escape')setOpen(false)})
addEventListener('resize',()=>{if(open)size()})
size()
})()
