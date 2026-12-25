// The main map's datasets, draped on the terrain. layers.json lists them: it is written by reading ../index.html
// (terrain-build/layers/catalog.mjs), so sources, filters and colors are the main map's own and no data is copied.
// A hidden MapLibre map draws the layers that are on, and view.js uses its picture as a texture on the ground.
const BASE=new URL('../',import.meta.url).href,$=id=>document.getElementById(id)
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e}
const R=Math.PI/180,A0=6378137,F=1/298.257222101,E1=Math.sqrt(F*(2-F)),N1=F/(2-F),AR=A0/(1+N1)*(1+N1*N1/4+N1**4/64)*.9996
const BT=[N1/2-2/3*N1**2+37/96*N1**3,N1**2/48+N1**3/15,17/480*N1**3],DT=[2*N1-2/3*N1**2-2*N1**3,7/3*N1**2-8/5*N1**3,56/15*N1**3]
const AT=[N1/2-2/3*N1**2+5/16*N1**3,13/48*N1**2-3/5*N1**3,61/240*N1**3]
export function lonlat(E,N){ // UTM zone 10 north to degrees
 const x=N/AR,y=(E-5e5)/AR;let a=x,b=y
 BT.forEach((c,j)=>{const k=2*(j+1);a-=c*Math.sin(k*x)*Math.cosh(k*y);b-=c*Math.cos(k*x)*Math.sinh(k*y)})
 const q=Math.asin(Math.sin(a)/Math.cosh(b));let p=q;DT.forEach((c,j)=>p+=c*Math.sin(2*(j+1)*q))
 return[-123+Math.atan2(Math.sinh(b),Math.cos(a))/R,p/R]}
export function utm(lon,lat){
 const l=(lon+123)*R,s=Math.sin(lat*R),t=Math.sinh(Math.atanh(s)-E1*Math.atanh(E1*s)),x=Math.atan2(t,Math.cos(l)),y=Math.atanh(Math.sin(l)/Math.hypot(1,t));let N=x,E=y
 AT.forEach((c,j)=>{const k=2*(j+1);N+=c*Math.sin(k*x)*Math.cosh(k*y);E+=c*Math.cos(k*x)*Math.sinh(k*y)})
 return[5e5+AR*E,AR*N]}
const merc=([lo,la])=>[(lo+180)/360,(1-Math.asinh(Math.tan(la*R))/Math.PI)/2] // 0..1, y down
const basis=(x,y)=>[1,x,y,x*x,x*y,y*y,x*x*x,x*x*y,x*y*y,y*y*y]
function solve(rows,vals){ // least squares, 10 terms
 const n=10,m=Array.from({length:n},()=>new Float64Array(n+1))
 rows.forEach((r,k)=>{for(let i=0;i<n;i++){for(let j=0;j<n;j++)m[i][j]+=r[i]*r[j];m[i][n]+=r[i]*vals[k]}})
 for(let i=0;i<n;i++){let p=i;for(let k=i;k<n;k++)if(Math.abs(m[k][i])>Math.abs(m[p][i]))p=k;[m[i],m[p]]=[m[p],m[i]]
  for(let k=0;k<n;k++)if(k!==i){const f=m[k][i]/m[i][i];for(let j=i;j<=n;j++)m[k][j]-=f*m[i][j]}}
 return m.map((r,i)=>r[n]/r[i])}
const script=src=>new Promise((ok,no)=>{const s=el('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('Could not load '+src));document.head.append(s)})

// api: {M, origin:[E,N], area, V, bounds(), mpp(), hAt(x,y), upload(canvas,win,cx,cy), clear(), dirty(), closeOthers()}
export function setup(api){
 const{M,origin}=api,AW=M.W*M.cell,AH=M.H*M.cell,on=new Set(new URLSearchParams(location.search).has('layers')?(new URLSearchParams(location.search).get('layers')||'').split(',').filter(Boolean):['waterways']) // streams on by default; an empty layers= means none
 let cat,items,map,box,pose=null,poseAt=0,copyAt=0,note={}
 const toLL=(x,y)=>lonlat(origin[0]+x,origin[1]-y),toM=(lo,la)=>{const[e,n]=utm(lo,la);return[e-origin[0],origin[1]-n]}
 // controls
 const btn=el('button','Layers');btn.id='layerBtn';btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','layers')
 $('area').after(btn)
 $('area').onchange=e=>{location.href=e.target.value+location.search+location.hash}
 const panel=el('section');panel.id='layers';panel.hidden=true;panel.setAttribute('aria-label','Map layers')
 const head=el('div'),clear=el('button','Clear'),body=el('div',null,'list'),credit=el('div',null,'credits');head.append(el('h2','Layers'),clear);panel.append(head,body,credit);document.body.append(panel)
 const count=()=>{btn.textContent=on.size?`Layers ${on.size}`:'Layers';btn.setAttribute('aria-label',on.size?`Layers, ${on.size} on`:'Layers')}
 const open=async o=>{panel.hidden=!o;btn.setAttribute('aria-expanded',o);if(o){api.closeOthers();await ready().catch(()=>{body.textContent='The layer list did not load. Check your connection and try again.'});const f=body.querySelector('[aria-pressed=true]');panel.scrollTop=f?f.offsetTop-90:0}}
 btn.onclick=()=>open(panel.hidden)
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){open(false);btn.focus()}})
 clear.onclick=()=>{on.clear();sync()}
 let loading
 const ready=()=>loading??=fetch(new URL('layers.json?v='+api.V,import.meta.url)).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(c=>{
  cat=c;const here=i=>!i.in||api.area==='bay'||i.in.includes(api.area)
  items=new Map(c.groups.flatMap(g=>g.items).filter(here).map(i=>[i.id,i]))
  for(const id of on)if(!items.has(id))on.delete(id)
  let away=0
  for(const g of c.groups){const a=g.items.filter(here);away+=g.items.length-a.length;if(!a.length)continue
   body.append(el('h3',g.name))
   for(const i of a){const b=el('button',i.label);b.dataset.id=i.id;b.onclick=()=>{on.has(i.id)?on.delete(i.id):on.add(i.id);sync()};body.append(b)
    const k=el('div',null,'key2');k.hidden=true;if(i.key)k.innerHTML=i.key;k.append(el('p',null,'live'));body.append(k)}}
  if(away){const p=el('p',`${away} more layers only cover other areas, mostly San Francisco. `,'away'),l=el('a','Open San Francisco');l.href='../'+location.hash;p.append(l);body.append(p)}
  count();mark()}).catch(e=>{loading=null;throw e})
 function mark(){
  body.querySelectorAll('button[data-id]').forEach(b=>{const o=on.has(b.dataset.id);b.setAttribute('aria-pressed',o);const k=b.nextSibling,l=k.querySelector('.live');l.textContent=note[b.dataset.id]||'';k.hidden=!o||!k.textContent})
  const names=[...new Set([...on].flatMap(id=>items.get(id)?.credit||[]))];credit.innerHTML=names.map(n=>`<p>${cat.credits[n]}</p>`).join('');clear.hidden=!on.size}
 const say=(id,t)=>{note[id]=t;mark()}
 function sync(){
  count();mark();const q=new URLSearchParams(location.search);q.set('layers',[...on].join())
  history.replaceState(null,'',location.pathname+(q.size?'?'+q.toString().replaceAll('%2C',','):'')+location.hash)
  $('tip').hidden=true;apply()}
 // the hidden map
 let lib
 const engine=()=>lib??=(async()=>{
  await Promise.all([script('https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js'),script(BASE+'pmtiles-4.3.0.js')])
  const pm=globalThis.pmtiles,proto=new pm.Protocol();maplibregl.addProtocol('pmtiles',proto.tile)
  for(const[id,n]of Object.entries(cat.archives)){ // the main map publishes large files in 4,500,000-byte parts
   const size=45e5,parts=Array.from({length:n},(_,i)=>new pm.FetchSource(`${BASE}bay-${id}.part${String(i).padStart(2,'0')}?v=${cat.archiveV}`)),key=`${BASE}bay-${id}.pmtiles`
   proto.add(new pm.PMTiles({getKey:()=>key,async getBytes(offset,length,signal){const out=new Uint8Array(length)
    for(let p=0;p<length;){const s=(offset+p)%size,c=Math.min(size-s,length-p),{data}=await parts[Math.floor((offset+p)/size)].getBytes(s,c,signal);if(data.byteLength!==c)throw Error('Incomplete '+id+' tiles');out.set(new Uint8Array(data),p);p+=c}
    return{data:out.buffer}}}))}
  box=el('div');box.style.cssText='position:fixed;left:0;top:0;width:800px;height:800px;visibility:hidden;pointer-events:none;z-index:-1';box.setAttribute('aria-hidden','true');document.body.append(box)
  map=new maplibregl.Map({container:box,style:{version:8,sources:{},layers:[]},interactive:false,attributionControl:false,fadeDuration:0,renderWorldCopies:false,trackResize:false,center:[-122.4,37.8],zoom:9,maxPitch:0,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true}})
  map.on('styleimagemissing',({id})=>{if(!id.startsWith('hatch')||map.hasImage(id))return;const c=el('canvas');c.width=c.height=8;const x=c.getContext('2d');x.fillStyle='#ffbb85';for(let i=0;i<8;i++)for(let d=0;d<2;d++)x.fillRect(i,(8+d-i)%8,1,1);map.addImage(id,x.getImageData(0,0,8,8))})
  map.on('error',e=>console.warn('layer',e.sourceId||'',e.error?.message))
  map.on('sourcedata',e=>{if(e.isSourceLoaded&&failed.delete(e.sourceId))status()})
  map.on('error',e=>{if(e.sourceId&&!failed.has(e.sourceId)){failed.add(e.sourceId);status()}})
  map.on('idle',()=>{btn.classList.remove('busy');copy()});map.on('render',()=>{const t=performance.now();if(t-poseAt>900&&t-copyAt>700)copy()})
 })().catch(e=>{lib=null;throw e})
 const failed=new Set()
 function status(){for(const id of on){const s=new Set(items.get(id)?.layers.map(l=>l.source));if([...s].some(k=>failed.has(k)))say(id,'Some of this layer did not load.');else if(note[id]==='Some of this layer did not load.')say(id,'')}}
 const solid=l=>{ // the main map keeps layers faint so streets show through. Here the ground is dark, so they are stronger
  const p={...l.paint},k=l.type+'-opacity',o=p[k]??1,edge=/Edge$/.test(l.id),to=l.source==='seascape'?1:l.type==='fill'?.78:edge?.35:1
  if(typeof o==='number'){if(o>0)p[k]=/casing|halo/i.test(l.id)?o:Math.max(o,to)}
  if(l.type==='circle')p['circle-stroke-opacity']=1
  if(l.type==='circle'||l.type==='line'){delete p['circle-pitch-alignment'];delete p['circle-pitch-scale']}
  return{...l,paint:p}}
 const live={}
 function style(){
  const sources={},layers=[],rank={fill:0,line:1,circle:2}
  for(const id of on)for(const l of items.get(id).layers){if(/halo$|(coast|liquefaction)Edge$/.test(l.id))continue;layers.push(l.type==='fill'&&id==='geology'&&on.has('soils')?{...l,paint:{...l.paint,'fill-opacity':0}}:solid(l)) // soils and geology colors never mix, as on the main map
   if(!sources[l.source]){const s=structuredClone(cat.sources[l.source]);if(typeof s.data==='string')s.data=new URL(s.data,BASE).href;if(s.tiles)s.tiles=s.tiles.map(t=>t.replace('BASE/',BASE));if(live[l.source])s.data=live[l.source];sources[l.source]=s}}
  if(on.has('watersheds')){sources.wbd={type:'geojson',data:live.wbd||none};layers.push({id:'watersheds/wbd',type:'line',source:'wbd',paint:{'line-color':'#59f4ff','line-dasharray':[4,2],'line-width':1.2}})}
  for(const id of['currents','waves'])if(on.has(id)){sources[id]={type:'geojson',data:live[id]||none};layers.push({id:id+'/arrows',type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#abffec','line-width':2.2}})}
  return{version:8,sources,layers:layers.map((l,i)=>[l,i]).sort((a,b)=>rank[a[0].type]-rank[b[0].type]||a[1]-b[1]).map(q=>q[0])}}
 const none={type:'FeatureCollection',features:[]}
 let run=0
 async function apply(){
  const me=++run
  if(!on.size){pose=null;api.clear();btn.classList.remove('busy');map?.setStyle({version:8,sources:{},layers:[]});return}
  try{await ready();if(!on.size)return;await engine();if(on.has('hydrants')&&!live.sfHydrants){if(!globalThis.sfHydrants&&typeof sfHydrants==='undefined')await script(BASE+'sf-hydrants.js')
    live.sfHydrants={type:'FeatureCollection',features:sfHydrants.map(([x,y,form])=>({type:'Feature',geometry:{type:'Point',coordinates:[x,y]},properties:{kind:'hydrants',form}}))}}}
  catch(e){console.error(e);for(const id of on)say(id,'This layer did not load. Check your connection.');return}
  if(me!==run)return
  map.setStyle(style(),{diff:map.isStyleLoaded()});place(true);fetchLive()}
 // point the hidden map at the ground on screen
 function place(force){
  if(!map||!on.size)return
  let[x0,y0,x1,y1]=api.bounds();const gx=(x1-x0)*.08,gy=(y1-y0)*.08;x0-=gx;x1+=gx;y0-=gy;y1+=gy
  const mpp=api.mpp()
  if(!force&&pose){const p=pose.win,cover=x0+gx>=p[0]-1&&y0+gy>=p[1]-1&&x1-gx<=p[0]+p[2]+1&&y1-gy<=p[1]+p[3]+1;if(cover&&mpp>pose.mpp*.8&&mpp<pose.mpp*1.35)return}
  const w=x1-x0,h=y1-y0,rows=[],P=[];let a0=1,b0=1,a1=0,b1=0
  for(let j=0;j<=9;j++)for(let i=0;i<=9;i++){const u=i/4.5-1,v=j/4.5-1,q=merc(toLL(x0+(u+1)/2*w,y0+(v+1)/2*h));rows.push(basis(u,v));P.push(q);a0=Math.min(a0,q[0]);a1=Math.max(a1,q[0]);b0=Math.min(b0,q[1]);b1=Math.max(b1,q[1])}
  const D=Math.max(a1-a0,b1-b0),lat=toLL(x0+w/2,y0+h/2)[1],mWorld=40075016.686*Math.cos(lat*R)
  let world=mWorld/Math.max(mpp,D*mWorld/1500);world=Math.min(512*2**17.9,Math.max(world,512*2**7.4)) // size of the whole world in CSS pixels
  const cw=Math.max(64,Math.ceil((a1-a0)*world)+8),ch=Math.max(64,Math.ceil((b1-b0)*world)+8),pr=Math.min(4,(innerWidth<700?1536:2048)/Math.max(cw,ch)),ca=(a0+a1)/2,cb=(b0+b1)/2
  const cx=solve(rows,P.map(q=>((q[0]-ca)*world+cw/2)/cw)),cy=solve(rows,P.map(q=>((q[1]-cb)*world+ch/2)/ch))
  pose={win:[x0,y0,w,h],mpp,cx,cy,pr};poseAt=performance.now();btn.classList.add('busy')
  box.style.width=cw+'px';box.style.height=ch+'px';if(map.getPixelRatio()!==pr)map.setPixelRatio(pr);map.resize()
  map.jumpTo({center:[ca*360-180,Math.atan(Math.sinh(Math.PI*(1-2*cb)))/R],zoom:Math.log2(world/512)})
  map.triggerRepaint();if(!force)fetchLive()}
 function copy(){if(!pose||!on.size)return;copyAt=performance.now();api.upload(map.getCanvas(),pose.win,pose.cx,pose.cy,['geology','soils','liquefaction','coast'].filter(id=>on.has(id)&&!(id==='geology'&&on.has('soils'))).length)}
 let timer
 const moved=()=>{if(on.size&&map)timer??=setTimeout(()=>{timer=null;place()},220)} // the last move always counts, and a slow drift is followed too
 // datasets that come from live services, asked the same way as on the main map
 let liveTimer,ctl
 const put=(id,data)=>{live[id]=data;map?.getSource(id)?.setData(data)}
 const get=(u,s)=>fetch(u,{signal:AbortSignal.any?AbortSignal.any([s,AbortSignal.timeout(2e4)]):s}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})
 function fetchLive(){clearTimeout(liveTimer);if(!['quakes','watersheds','currents','waves'].some(i=>on.has(i)))return
  liveTimer=setTimeout(()=>{ctl?.abort();ctl=new AbortController();const s=ctl.signal,job=(id,f)=>on.has(id)&&f(s).catch(e=>{if(!s.aborted){console.warn(id,e.message);say(id,'This live source is not answering right now.')}})
   job('quakes',quakes);job('watersheds',divides);job('currents',currents);job('waves',waves)},350)}
 const time=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles',timeZoneName:'short'})
 const inside=(lo,la,pad=0)=>{const[x,y]=toM(lo,la);return x>-pad&&y>-pad&&x<AW+pad&&y<AH+pad}
 let quakeAt=0
 async function quakes(s){
  if(Date.now()-quakeAt<3e5)return
  const f=await get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',s),fs=f.features.filter(e=>e.properties.type==='earthquake'&&inside(...e.geometry.coordinates,8000)).map(e=>({type:'Feature',geometry:{type:'Point',coordinates:e.geometry.coordinates.slice(0,2)},properties:{mag:e.properties.mag,place:e.properties.place,time:e.properties.time,depth:e.geometry.coordinates[2]}}))
  quakeAt=Date.now();put('quakes',{type:'FeatureCollection',features:fs});say('quakes',(fs.length===1?'1 earthquake':fs.length+' earthquakes')+' here in the past 7 days. USGS update '+time(f.metadata.generated))}
 let wbdKey=''
 async function divides(s){
  const z=map.getZoom(),b=map.getBounds(),[layer,field]=[[0,3,'huc6'],[7.5,4,'huc8'],[9.5,5,'huc10'],[11,6,'huc12']].filter(l=>z>=l[0]).pop().slice(1),env=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].map(v=>v.toFixed(3)).join(),key=layer+env
  if(key===wbdKey)return
  const u=new URL('https://hydro.nationalmap.gov/arcgis/rest/services/wbd/MapServer/'+layer+'/query');for(const[k,v]of Object.entries({inSR:4326,outSR:4326,geometry:env,geometryType:'esriGeometryEnvelope',spatialRel:'esriSpatialRelIntersects',outFields:'name,'+field,returnGeometry:true,maxAllowableOffset:360/512/2**z,geometryPrecision:5,f:'geojson'}))u.searchParams.set(k,v)
  const j=await get(u,s);if(!j.features)throw Error('no features');wbdKey=key;put('wbd',j);say('watersheds','')}
 const arrow=(lo,la,deg,props)=>{ // an arrow on the water, about 30 pixels long
  const[x,y]=toM(lo,la),L=15*Math.max(api.mpp(),AW/3000),t=deg*R,at=(f,r)=>toLL(x+(Math.sin(t)*f+Math.cos(t)*r)*L,y-(Math.cos(t)*f-Math.sin(t)*r)*L)
  return{type:'Feature',properties:props,geometry:{type:'MultiLineString',coordinates:[[at(-1,0),at(1,0)],[at(.35,-.5),at(1,0),at(.35,.5)]]}}}
 function sea(){const[x0,y0,x1,y1]=api.bounds(),o=[];for(let i=0;i<6;i++)for(let j=0;j<4;j++){const x=x0+(i+.5)*(x1-x0)/6,y=y0+(j+.5)*(y1-y0)/4;if(api.hAt(x,y)>.05)continue;const p=toLL(x,y);if(!o.some(q=>Math.abs(q[0]-p[0])<.04&&Math.abs(q[1]-p[1])<.04))o.push(p)}return o}
 async function marine(s,vars){
  const p=sea();if(!p.length)return[]
  const j=[await get('https://marine-api.open-meteo.com/v1/marine?'+new URLSearchParams({latitude:p.map(q=>q[1].toFixed(4)).join(),longitude:p.map(q=>q[0].toFixed(4)).join(),cell_selection:'sea',current:vars}),s)].flat()
  return j.filter((q,i)=>Math.hypot(q.latitude-p[i][1],(q.longitude-p[i][0])*.79)<.07)} // the nearest sea cell can be far from a point on land
 async function waves(s){
  const r=(await marine(s,'wave_direction,wave_height')).filter(q=>Number.isFinite(q.current?.wave_direction)&&q.current.wave_height>0)
  put('waves',{type:'FeatureCollection',features:r.map(q=>arrow(q.longitude,q.latitude,(q.current.wave_direction+180)%360,{text:`Waves ${q.current.wave_height.toFixed(1)} m, from ${q.current.wave_direction}°. ${q.current.time.replace('T',' ')} UTC`}))})
  say('waves',r.length?'Arrows show wave travel. Tap one for its height. Not for navigation.':'No wave samples here. Zoom out or move offshore.')}
 const days=new Map()
 async function tide([id,la,lo,bin,depth,name],s){
  const now=new Date(),day=now.toISOString().slice(0,10).replaceAll('-','');let d=days.get(id)
  if(d?.day!==day){d={day,rows:(await get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?'+new URLSearchParams({product:'currents_predictions',station:id,bin,begin_date:day,end_date:day,time_zone:'gmt',units:'english',interval:6,format:'json',application:'Mapform'}),s)).current_predictions?.cp};if(!d.rows?.length)return;days.set(id,d)}
  const r=d.rows[Math.floor((now.getUTCHours()*60+now.getUTCMinutes())/6)],v=r?.Velocity_Major,a=v<0?r?.meanEbbDir:r?.meanFloodDir
  if(!Number.isFinite(v)||Math.abs(v)>50||!Number.isFinite(a)||a<0||a>360)return
  return arrow(lo,la,a,{text:`${name}: ${v===0?'slack':v<0?'ebb':'flood'} ${(Math.abs(v)*1.852).toFixed(1)} km/h${depth?`, ${depth} ft deep`:''}. NOAA prediction ${r.Time.slice(11)} UTC`})}
 async function currents(s){
  const[x0,y0,x1,y1]=api.bounds(),mx=(x0+x1)/2,my=(y0+y1)/2,gap=40*api.mpp(),near=[]
  for(const q of cat.tidal.map(t=>[toM(t[2],t[1]),t]).filter(([p])=>p[0]>x0&&p[0]<x1&&p[1]>y0&&p[1]<y1).sort((a,b)=>Math.hypot(a[0][0]-mx,a[0][1]-my)-Math.hypot(b[0][0]-mx,b[0][1]-my)))if(near.length<18&&!near.some(n=>Math.hypot(n[0][0]-q[0][0],n[0][1]-q[0][1])<gap))near.push(q)
  const got=[];let bad=0
  await Promise.all([0,1,2].map(async()=>{while(near.length&&!s.aborted){const f=await tide(near.shift()[1],s).catch(()=>{bad++});if(f)got.push(f)}}))
  if(s.aborted)return
  const o=(await marine(s,'ocean_current_velocity,ocean_current_direction').catch(e=>{if(!got.length)throw e;return[]})).filter(q=>Number.isFinite(q.current?.ocean_current_direction)&&q.current.ocean_current_velocity>0)
  put('currents',{type:'FeatureCollection',features:[...got,...o.map(q=>arrow(q.longitude,q.latitude,q.current.ocean_current_direction,{text:`Modeled current ${q.current.ocean_current_velocity.toFixed(1)} km/h, on a grid of about 8 km`}))]})
  say('currents',got.length+o.length?'Arrows show the flow now. Tap one for its speed. Not for navigation.':'No current samples here. Zoom out or move offshore.')}
 // tap: what is at this spot, with the main map's wording
 const join=(...a)=>[...new Set(a.filter(v=>v&&!/^unnamed$/i.test(v)))].join(' · ')
 const tell={
  geology:p=>p.kind?join(p.name,p.kind,p.certainty):join(p.name||p.code,p.age),
  soils:p=>join(p.name,cat.soilAreas[p.survey]),
  liquefaction:p=>`Liquefaction: ${p.liq==='VH'?'very high':'high'}`,
  faults:p=>join(p.name,p.zone,p.section,(p.kind||'').replace(/^dextral/,'Right-lateral').replace(/^sinist?ral|^sinstral/,'Left-lateral').replace('approx. located','approximate location').replace(', certain',', mapped location'),{HIS:'Last mapped activity: historic',HOL:'Last mapped activity: Holocene',LTQT:'Last mapped activity: Late Quaternary',QT:'Last mapped activity: Quaternary'}[p.age]),
  quakes:p=>`M${(+p.mag).toFixed(1)}, ${p.place}. ${time(+p.time)}, ${(+p.depth).toFixed(1)} km deep`,
  grades:p=>`Street grade: ${p.grade}%`,seismic:()=>'Seismic hazard zone: liquefaction, landslides, or both',
  watersheds:p=>p.name&&p.name+' watershed',historicCreeks:p=>join(p.name||'Unnamed '+p.kind,'Historical '+p.kind),
  popos:p=>'POPOS: '+(p.details||'').split(' · ').slice(0,2).join(', '),cisterns:p=>`Cistern: ${p.name}, ${(+p.gallons).toLocaleString('en-US')} gallons`,
  benchmarks:p=>`Benchmark ${p.name}: ${p.m} m`,hydrants:p=>`Fire hydrant: ${p.form}`,
  depth:p=>p.drval1!=null?`Depth: ${p.drval1} to ${p.drval2} m`:p.valdco!=null?`Depth line: ${p.valdco} m`:'',
  namedBlocks:p=>join(p.name,p.category),currents:p=>p.text,waves:p=>p.text,waterways:p=>join(p.name,p.class),transit:p=>join('Transit',p.subclass||p.class)}
 function identify(x,y){
  if(!map||!on.size||!pose)return[]
  const p=map.project(toLL(x,y)),r=7,pick=b=>map.queryRenderedFeatures(b),near=pick([[p.x-r,p.y-r],[p.x+r,p.y+r]]).filter(f=>f.layer.type!=='fill'&&!/Edge$|casing$/.test(f.layer.id)),out=new Map()
  for(const f of[...near.filter(f=>f.layer.type==='circle'),...near.filter(f=>f.layer.type==='line'),...pick([p.x,p.y]).filter(f=>f.layer.type==='fill')]){
   const id=f.layer.id.split('/')[0];if(out.has(id))continue
   const q=f.properties,i=items.get(id),t=tell[id]?tell[id](q):join(i?.label,q.name);if(t)out.set(id,t)}
  return[...out.values()].slice(0,5)}
 count();if(on.size)apply()
 return{moved,identify,close:()=>open(false),isOpen:()=>!panel.hidden}
}
