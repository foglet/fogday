// The lettering engine of fogday.com/type. /plexus and /heartsf use this same file, so a style looks the same everywhere.
// Type.draw(style, text, {colors, unit, t, strip}) gives a see-through picture of the text.
// The picture is a stage two units wide and 1.6 high, the front of a heart whose half width is 1. A strip is one line, cut close
(()=>{
'use strict';
// name, weight, family. New faces go at the end: links keep the number
const FACES=[['Rubik','500','Rubik'],['Anton','400','Anton'],['Playfair','800','Playfair Display'],['Space Mono','700','Space Mono'],['Pacifico','400','Pacifico'],['Pixel','400','Press Start 2P'],['Blackletter','400','UnifrakturMaguntia'],['Brush','400','Ma Shan Zheng'],
 ['Bungee','400','Bungee'],['Lobster','400','Lobster'],['Abril','400','Abril Fatface'],['Shrikhand','400','Shrikhand'],['Righteous','400','Righteous'],['Caveat','700','Caveat'],['Slab','400','Alfa Slab One'],['Orbitron','900','Orbitron'],['Neon','400','Monoton'],['Song','900','Noto Serif TC'],['Kai','700','LXGW WenKai TC'],['Silkscreen','400','Silkscreen']];
const LATIN=17;   // the first ones; the two after them are for Chinese
const SILK=FACES.length-1;   // the message font of /heartsf, and the only one in /type. It comes from our own server and never mixes with other faces
const CASES=['As typed','Capitals','Small'],FITS=['Line','Outline'],BANNERS=['Sash','Ribbon','Swallowtail','Scroll','Vintage','Old scroll','Pennant','Hand drawn','Brush','Sketch','Badge','Plaque','Ticket','Arrow'],FILLS=['Solid','Fade','Stripes','Candy','Rainbow','Hollow'],MOVES=['Still','Wave','Bounce','Swell','Write','Shake','Faces'];
// key, name, least, most, start, group
const DIALS=[['f','Typeface',0,FACES.length-1,0,'Letters'],['b','Weight',0,1,0,'Letters'],['p','Spacing',-.15,.6,0,'Letters'],['h','Stretch',.5,2,1,'Letters'],['s','Slant',-.6,.6,0,'Letters'],['k','Case',0,2,0,'Letters'],['m','Mix',0,1,0,'Letters'],
 ['i','Fit',0,1,0,'Layout'],['u','Wrap',0,1,.6,'Layout'],['z','Size',.4,1.6,1,'Layout'],['a','Arc',-1,1,0,'Layout'],['r','Tilt',-30,30,0,'Layout'],['v','Ripple',0,1,0,'Layout'],['j','Jumble',0,1,0,'Layout'],['y','Up, down',-.4,.4,0,'Layout'],
 ['on','Banner',0,1,0,'Banner'],['bs','Style',0,13,0,'Banner'],
 ['g','Fill',0,5,0,'Paint'],['o','Outline',0,1,0,'Paint'],['d','Depth',0,1,0,'Paint'],['e','Angle',0,360,300,'Paint'],['q','Shadow',0,1,.6,'Paint'],
 ['w','Motion',0,6,0,'Motion'],['x','Amount',0,1,.5,'Motion'],['t','Speed',.2,3,1,'Motion']];
// words are always one line. 0: across the heart, 3: along its edge, from 4 a banner, which is switched on by itself and then takes the place of the others
const modeOf=o=>o.on>.5?4+Math.round(o.bs):o.i>.5?3:0;
const WHOLE=['f','k','i','n','on','bs','r','g','e','w'];
const first=o=>({n:1,l:1,...Object.fromEntries(DIALS.map(d=>[d[0],d[4]])),c:'match',...o});
const write=o=>DIALS.filter(d=>Math.abs(+(+o[d[0]]).toFixed(2)-d[4])>.004).map(d=>d[0]+'='+ +(+o[d[0]]).toFixed(2)).concat(o.c!=='match'?['c='+o.c]:[]).join('&');
function read(s){const q=new URLSearchParams(String(s||'').replace(/^#/,'')),o=first();for(const[k,,a,b]of DIALS){const v=parseFloat(q.get(k));if(isFinite(v))o[k]=Math.min(b,Math.max(a,WHOLE.includes(k)?Math.round(v):v))}if(/^[0-9a-f]{6}(-[0-9a-f]{6}){3}$/i.test(q.get('c')||''))o.c=q.get('c').toLowerCase();return o}

const css=(i,z)=>{const f=FACES[Math.round(i)]||FACES[0];return `${f[1]} ${z}px "${f[2]}", system-ui, sans-serif`};
{const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+FACES.slice(0,SILK).map(f=>'family='+f[2].replace(/ /g,'+')+(f[1]==='400'?'':':wght@'+f[1])).join('&')+'&display=swap';document.head.append(l);var sheet=new Promise(k=>{l.onload=l.onerror=()=>k()})}
document.fonts.add(new FontFace('Silkscreen',`url(${new URL('../heartsf/fonts/silkscreen.woff2',document.currentScript.src).href}) format("woff2")`,{unicodeRange:'U+0000-00FF,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026'}));
// a face arrives when it is first asked for. Says yes when something new came
const got=new Set();
const load=(o,text)=>{const need=[Math.round(o.f)];if(need[0]!==SILK&&(o.m>.004||Math.round(o.w)===6))for(let i=0;i<LATIN;i++)need.push(i);
 return(need[0]===SILK?Promise.resolve():sheet).then(()=>Promise.all(need.map(i=>{const id=i+'|'+text;if(got.has(id))return false;return document.fonts.load(css(i,100),text||'A').then(f=>{got.add(id);return f.length>0},()=>false)}))).then(a=>a.some(Boolean))};

const pen=()=>document.createElement('canvas').getContext('2d',{willReadFrequently:false}),ruler=pen(),lay=pen(),out=pen(),hung=pen();
const hash=(i,k)=>{let t=Math.imul(i+1,0x9E3779B9)^Math.imul(k+7,0x85EBCA6B);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
const EMOJI=/\p{Extended_Pictographic}/u,JOINED=/[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff]/;   // scripts whose letters change with their neighbors stay whole words
const parts=t=>JOINED.test(t)?t.split(/(\s+)/).filter(Boolean):typeof Intl!=='undefined'&&Intl.Segmenter?[...new Intl.Segmenter().segment(t)].map(s=>s.segment):[...t];
// half the width of the heart, from its top to its tip
const EDGE=[[.80,.68],[.72,.83],[.62,.90],[.45,.98],[.3,1],[.1,.93],[-.1,.80],[-.3,.62],[-.5,.41],[-.7,.19],[-.87,0]];
const half=y=>{if(y>=EDGE[0][0])return EDGE[0][1];for(let i=1;i<EDGE.length;i++)if(y>=EDGE[i][0]){const[a,b]=EDGE[i-1],[c,d]=EDGE[i];return d+(b-d)*(y-c)/(a-c)}return 0};

// the outline of the heart as a path, tip to notch to tip, clockwise from the tip: what text on the edge runs along. Drawn in, and with a softer notch
const RIM=(()=>{const n='0 8.7 .8 7.7 1.6 6.7 2.6 5.9 3.5 5 4.5 4.2 5.4 3.4 6.4 2.6 7.3 1.7 8.1 .8 8.9 -.1 9.5 -1.2 9.8 -2.3 10.1 -3.5 10 -4.9 9.4 -6 8.8 -7.1 7.8 -8 6.6 -8.4 5.4 -8.8 4.1 -8.7 2.9 -8.2 1.7 -7.8 .7 -6.9 0 -5.9'.split(' ').map(Number),r=[];
 for(let i=0;i+7<n.length;i+=6)for(let k=0;k<14;k++){const t=k/14,u=1-t,q=j=>u*u*u*n[i+j]+3*u*u*t*n[i+2+j]+3*u*t*t*n[i+4+j]+t*t*t*n[i+6+j];r.push([q(0)/10.1,-q(1)/10.1])}
 let p=[...r.map(([x,y])=>[-x,y]),[0,5.9/10.1],...r.slice().reverse()].map(([x,y])=>[x*.77,y*.77+.035]);for(let k=0;k<26;k++)p=p.map((v,i)=>i&&i<p.length-1?[(p[i-1][0]+2*v[0]+p[i+1][0])/4,(p[i-1][1]+2*v[1]+p[i+1][1])/4]:v);
 let s=0;const at=[0];for(let i=1;i<p.length;i++)at.push(s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return{p,at,all:s}})();
const rim=s=>{const{p,at,all}=RIM;s=((s%all)+all)%all;let i=1;while(i<at.length-1&&at[i]<s)i++;const k=(s-at[i-1])/Math.max(1e-6,at[i]-at[i-1]),a=p[i-1],b=p[i];return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]};
// Type never stands on a straight line: every line runs along a curve of the heart, y=c*x*x and what waves on it. First its height, then its lean at x. Ripple bends the line itself, and so does the motion Wave
const curve=(c,v,go=0,k=0,w=0)=>[x=>c*x*x+v*Math.sin(x*5.2)+w*Math.sin(x*3.1)+go*Math.sin(x*4.5-k),x=>Math.atan(2*c*x+v*5.2*Math.cos(x*5.2)+w*3.1*Math.cos(x*3.1)+go*4.5*Math.cos(x*4.5-k))];
// a line of words hangs lower in the middle: gently high on the heart, more toward the tip, where the sides slope. sink is how fast that grows downward. Arc bends it further, or over, and is never flat on the way
const never0=c=>Math.abs(c)<.06?c<0?-.06:.06:c,own=o=>Math.min(1,o.u/.6),sag=(o,y)=>{const c=(.10+.20*Math.min(1,Math.max(0,.45-y)))*own(o)-(o.a>0?.65:.475)*o.a;return own(o)<1?c:never0(c)},sink=(o,y)=>y<.45&&y>-.55?-.20*own(o):0;   // Wrap brings the curve of the heart. At 0 a line is straight
// a banner hangs as a band round something round does; an old scroll waves as well
const bend=(o,kind,go=0,k=0)=>curve(never0(.13-.42*o.a),o.v*.06,go,k,kind===9?.042:0);
// from a distance along the line to its x. Measured y above it, where the middle of the letters is, so that they stand evenly there
const track=([hang,lean],y)=>{const N=44,X=[],S=[];let l=0,p=null,zero=0;for(let i=-N;i<=N;i++){const x=i/N*1.7,d=lean(x),q=[x-y*Math.sin(d),hang(x)+y*Math.cos(d)];if(p)l+=Math.max(1e-4,Math.hypot(q[0]-p[0],q[1]-p[1]));if(!i)zero=l;p=q;X.push(x);S.push(l)}
 return s=>{s+=zero;let a=0,b=2*N;if(s<=0)return X[0]+s;if(s>=S[b])return X[b]+s-S[b];while(b-a>1){const m=a+b>>1;if(S[m]<=s)a=m;else b=m}return X[a]+(X[b]-X[a])*(s-S[a])/(S[b]-S[a])}};
// round the heart: closer together toward the sides
const ROUND=1.12,wrap=(x,k)=>x+(ROUND*Math.sin(Math.min(1.35,Math.abs(x)/ROUND))*Math.sign(x)-x)*k;

// where each letter goes, in units, from the middle of the stage. y points up
function place(o,text,strip){
 const t=(Math.round(o.k)===1?text.toUpperCase():Math.round(o.k)===2?text.toLowerCase():text).trim()||' ',face=Math.round(o.f);ruler.font=css(face,100);
 const line=s=>{const u=parts(s),x=[];let c='';for(const p of u){x.push(ruler.measureText(c).width);c+=p}return{u,x:x.map((v,i)=>v+i*o.p*100),w:Math.max(8,ruler.measureText(s).width+(u.length-1)*o.p*100),foot:Math.max(...[u[0],u.at(-1)].map(c=>ruler.measureText(c||' ').actualBoundingBoxDescent))*o.h,lap:Math.max(0,ruler.measureText(u[0]).actualBoundingBoxLeft,ruler.measureText(u.at(-1)||' ').actualBoundingBoxRight-ruler.measureText(u.at(-1)||' ').width)}};
 const mode=strip?0:modeOf(o),words=strip||mode===3?[t]:t.includes(' ')?t.split(/\s+/):parts(t).length>4&&/[\u2e80-\u9fff]/.test(t)?parts(t):[t],gap=t.includes(' ')?' ':'',b=ruler.measureText(strip?t:t+(Math.round(o.k)===2?'':'H')),up=Math.max(30,b.actualBoundingBoxAscent),down=Math.max(0,b.actualBoundingBoxDescent),tall=(up+down)*o.h;
 if(mode===3){ // along the edge: said as often as there is room for
  // always an even number of times, so that the notch and the tip fall between the words
  const l=line(t),gap2=Math.max(60,l.w*.06),z0=Math.min(.25/tall*o.z,RIM.all*.485/(l.w+gap2)),many=Math.max(1,Math.floor(RIM.all*.49/((l.w+gap2)*z0)))*2,room=RIM.all/many,units=[];let i=0;
  for(let n=0;n<many;n++){const mid=(n+.5)*room;l.u.forEach((ch,j)=>{if(ch.trim()){const w=ruler.measureText(ch).width;units.push({ch,w,i,s:mid+(l.x[j]+w/2-l.w/2)*z0,x:0,y:0,z:z0,emoji:EMOJI.test(ch)})}i++});units.push({ch:'\u2022',w:ruler.measureText('\u2022').width,i:i++,s:mid+room/2,x:0,y:0,z:z0*.8,emoji:false})}
  return{units,mid:o.y,up:up*o.h,down:down*o.h,tall,wide:2,path:true,cap:up*o.h*z0}}
 // the fewest lines that keep every one within a width
 const split=n=>{let lo=0,hi=line(t).w+1,fit=null;for(let k=0;k<14;k++){const m=(lo+hi)/2,r=[];for(const w of words){const j=r.length?r.at(-1)+gap+w:null;if(j!==null&&line(j).w<=m)r[r.length-1]=j;else r.push(w)}if(r.length<=n&&r.every(x=>line(x).w<=m)){fit=r;hi=m}else lo=m}return fit};
 const band=mode>3,fit=band?0:mode,want=strip?1:Math.round(o.n),most=Math.min(band?2:5,words.length),tries=want?[Math.min(want,most)]:Array.from({length:most},(_,i)=>i+1);let best=null;
 for(const n of tries){const r=split(n);if(!r)continue;const L=r.map(line),many=L.length,step=tall*1.12*o.l;
  if(band){ // the words take the room of the banner: their own height, with half of what hangs under the line, and what outline, depth and slant add
   const ink=r.map(x=>{const m=ruler.measureText(x);return[Math.max(20,m.actualBoundingBoxAscent)*o.h,Math.max(0,m.actualBoundingBoxDescent)*o.h,Math.max(0,m.actualBoundingBoxLeft),Math.max(0,m.actualBoundingBoxRight-m.width)]}),fat=22*o.o+13*o.b,g=o.e*Math.PI/180,dx=34*o.d*Math.cos(g),dy=34*o.d*Math.sin(g),rise=ink[0][0],over=ink.reduce((a,v)=>Math.max(a,v[2]+v[3]),0),under=ink.at(-1)[1],block=rise+step*(many-1)+under*.7,ex=fat+over+Math.abs(dx)+rise*Math.abs(o.s),ey=fat+Math.abs(dy);
   let room=ROOM[mode]/2;room=2*(room+o.u*(ROUND*Math.asin(room/ROUND)-room));const z=Math.min(1,o.z)*Math.min(room/(Math.max(...L.map(l=>l.w))+ex),Math.min(.62,(many>1?.46:.40)*Math.max(1,o.z))/(block+ey)),good=z/(many>1?mode>13&&mode<17?1.15:1.4:1);
   if(!best||good>best.good)best={good,many,go:Math.round(o.w)===1?o.x*13*z:0,mid:.13,deep:(block+ey)*z,cap:rise*z,rem:under*.3*z,add:ex*z,rows:L.map((l,i)=>({l,z,x:(ink[i][2]-ink[i][3]-dx-rise*o.s)/2*z,y:(block/2-rise-i*step-dy/2)*z}))};continue}
  if(!fit){const z=strip?1/tall:Math.min((many>1?1.36:1.54)/Math.max(...L.map(l=>l.w)),(many>1?.90:.72)/(step*(many-1)+tall)),good=z;if(!best||good>best.good*1.04)best={good,rows:L.map((l,i)=>({l,z,y:((many-1)/2-i)*step*z-tall*z/2+down*o.h*z})),mid:strip?0:many>1?.14:.18}}
  else{ // every line as wide as the heart is there (Heart) or all equally wide (Fill)
   const room=fit===2?1.14:1.0,top=fit===2?.52:.62,at=L.map(()=>1.3);let z=[],sum=0,shrink=1,ys=[];
   for(let k=0;k<9;k++){z=L.map((l,i)=>Math.min(.62/tall,at[i]/(l.w+l.lap*1.6)));sum=z.reduce((a,v)=>a+v*tall*1.10*o.l,0);shrink=Math.min(1,room/sum);let y=top;ys=[];L.forEach((l,i)=>{const h=z[i]*shrink*tall;y-=h;ys.push(y);const mid=y+h/2;if(fit===2){const up=sag(o,y)*(at[i]/2)**2;at[i]=Math.max(.2,1.72*Math.min(half(mid+up-h*.42),half(y+up+(down*o.h-l.foot-4)*z[i]*shrink),half(mid+up+h*.42)))};y-=h*(1.10*o.l-1)})}
   const used=L.reduce((a,l,i)=>a+l.w*z[i]*shrink*tall*z[i]*shrink,0),good=used;if(!best||good>best.good*1.02){const lowest=ys.at(-1),lift=fit===2?0:(top+lowest)/2-.13;best={good,rows:L.map((l,i)=>({l,z:z[i]*shrink,y:ys[i]+down*o.h*z[i]*shrink-lift})),mid:0}}}}
 if(!strip&&!band){ // the ends of a line rise, so the whole sits a little lower; and no line may reach over the edge of the heart
  const R=best.rows,rise=Math.max(...R.map(r=>sag(o,r.y+best.mid)*(r.l.w*r.z/2)**2));if(fit!==2)best.mid-=rise*.4;
  for(let n=0;n<5;n++){let k=1;for(const r of R){const w=wrap((r.l.w/2+r.l.lap)*r.z,o.u),y=r.y+best.mid+o.y,e=y+sag(o,y)*w*w,c=b.actualBoundingBoxAscent*o.h*r.z;k=Math.min(k,.93*Math.min(half(e-.015-Math.max(0,r.l.foot)*r.z),half(e+c))/w)}if(k>.995)break;for(const r of R){r.z*=k;r.y*=k}}
  best.mid=Math.min(best.mid,.54-Math.max(...R.map(r=>r.y+b.actualBoundingBoxAscent*o.h*r.z)))}   // and none reaches into the notch
 const S=strip||band?1:o.z,units=[];let i=0;
 for(const r of best.rows)r.l.u.forEach((ch,j)=>{if(ch.trim()){const c=r.l.u[j],w=ruler.measureText(c).width;units.push({ch:c,w,i,x:(r.l.x[j]+w/2-r.l.w/2)*r.z*S+(r.x||0),y:r.y*S,z:r.z*S,emoji:EMOJI.test(c)})}i++});
 const G=band?shape(o,mode,best):0;
 return{units,many:best.rows.length,mid:band?G.mid:best.mid+(strip?0:o.y),up:up*o.h,down:down*o.h,tall,wide:Math.max(...best.rows.map(r=>r.l.w*r.z))*S,band:G};
}
// The banners. Ribbons: Sash, Ribbon, Swallowtail, Scroll. Vintage: Vintage, Old scroll, Pennant. By hand: Hand drawn, Brush, Sketch. For a business: Badge, Plaque, Ticket, Arrow
// ROOM: the widest the words may be on each. MORE: how far the face goes on past the words, and what comes after the face, tails or ends
const ROOM={4:1.56,5:1.16,6:1.32,7:1.44,8:1.06,9:1.10,10:1.38,11:1.16,12:1.50,13:1.18,14:1.40,15:1.52,16:1.38,17:1.34},MORE={4:[.1,.6],5:[.065,.25],6:[.09,.07],7:[.075,.115],8:[.065,.31],9:[.07,.27],10:[.075,.14],11:[.065,.25],12:[.10,.10],13:[.065,.23],14:[.045,.04],15:[.12,0],16:[.185,0],17:[.05,.17]},TAPER=.42,TURN=Math.PI*2;
// the measures of a banner: half its face (e), half its height (h), how far it reaches (out), and how much it must shrink (k) and move (mid) to stay on the stage
function shape(o,kind,{deep,cap,rem,many,go,add,rows}){
 const pad=Math.max(.05,cap*(many>1?.40:.30),(rem+cap*.09)/.62),h=deep/2+pad,w=Math.max(...rows.map(r=>{const f=track(bend(o,kind),r.y+cap/2),n=wrap((r.l.w*r.z+add)/2,o.u);return Math.max(f(n),-f(-n))})),[m,more]=MORE[kind],e=Math.max(.24,w+m+(kind===14&&many>1?h*.16:0)),long=kind===4?.4:Math.max(more,Math.min(more*1.25,.9-e)),out=e+long+(kind===6?h*.5:kind===14?h*.92:kind===17?h*.45:0),t=o.r*Math.PI/180,c=Math.cos(t),s=Math.sin(t),low=h*({5:1.55,8:1.8,9:1.9,11:1.6,13:1.45}[kind]||1.1),P=[];
 for(let n=0;n<(go?6:1);n++){const[hang,slope]=bend(o,kind,go,n*TURN/6);for(let i=-8;i<=8;i++)for(const u of[h*(kind===7?1.3:1.1),-low]){const X=i/8*(kind===4?.98:out),y=kind===10?u*(1-TAPER*X):u,d=slope(X),a=X-y*Math.sin(d),b=hang(X)+y*Math.cos(d);P.push([a*c-b*s,a*s+b*c])}}
 const side=Math.max(...P.map(p=>Math.abs(p[0]))),top=Math.max(...P.map(p=>p[1])),bot=Math.min(...P.map(p=>p[1])),k=Math.min(1,kind===4?1:(kind===13?.955:.968)/side,1.54/(top-bot));
 return{pad,h,w,e,out,k,cap,mid:Math.min(.77-top*k,Math.max(-.77-bot*k,.13+o.y))}}
function banner(x,{pad,h,w,e,out,k:K},kind,C,W,H,unit,mid,tilt,hang,slope){
 const TAU=TURN,tc=Math.cos(tilt),ts=Math.sin(tilt),at=(X,y)=>{const d=slope(X),a=X-y*Math.sin(d),b=hang(X)+y*Math.cos(d);return[W/2+(a*tc-b*ts)*K*unit,H/2-((a*ts+b*tc)*K+mid)*unit]};
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.lineJoin=x.lineCap='round';
 const px=unit*.0045*K,[pale,main,,ink,second]=C,cloth=rgbOf(main),dim=lumOf(cloth)<.025,tone=k=>hexOf(dim?blend(cloth,[255,255,255],(1-k)*.42):shade(cloth,k)),back=tone(.80),fold=tone(.46),key=tone(.36),seam=pad*.36;
 // places are given on the band itself: along it, and up from its middle. Long stretches are cut small, so that they follow the bend
 const path=(P,open)=>{x.beginPath();const L=open?P:[...P,P[0]];L.forEach((p,i)=>{const q=L[i-1];if(!q)return x.moveTo(...at(...p));const n=Math.max(1,Math.ceil(Math.abs(p[0]-q[0])/.05));for(let k=1;k<=n;k++)x.lineTo(...at(q[0]+(p[0]-q[0])*k/n,q[1]+(p[1]-q[1])*k/n))});if(!open)x.closePath()};
 const fill=(P,c)=>{path(P);x.fillStyle=c;x.fill()},line=(P,c,w=1,open=true)=>{path(P,open);x.strokeStyle=c;x.lineWidth=Math.max(.8,px*w);x.stroke()},both=f=>{f(-1);f(1)},flip=(s,P)=>P.map(([X,y])=>[X*s,y]),arc=(cx,cy,r,a0,a1,n=12)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]});
 const inside=(P,f)=>{x.save();path(P);x.clip();f();x.restore()},run=(a,b,f,n=Math.max(2,Math.ceil(Math.abs(b-a)/.035)))=>Array.from({length:n+1},(_,i)=>{const X=a+(b-a)*i/n;return[X,f(X)]}),none=()=>0;
 // a length of cloth from a to b whose middle runs along f. cut is how deep its end is notched
 const strip=(a,b,f=none,cut=0,hh=h)=>[...run(a,b,X=>f(X)+hh),...(cut?[[b-cut,f(b)]]:[]),...run(b,a,X=>f(X)-hh)];
 // light on cloth: from one color to another along it, soft
 // it falls across the cloth, so it is measured the way the cloth lies at a
 const light=(P,a,b,stops)=>{const p=at(a,0),q=at(a+Math.sign(b-a)*.02,0),n=Math.abs(b-a)/.02,g=x.createLinearGradient(...p,p[0]+(q[0]-p[0])*n,p[1]+(q[1]-p[1])*n);for(const[k,c]of stops)g.addColorStop(k,c);fill(P,g)};
 // a face of cloth that turns away at both ends. Under dark words the shade stays in the margin
 const pale3=lumOf(rgbOf(pale))>lumOf(cloth),face=(P,E,c=back,far=.20)=>{fill(P,main);const n=pale3?Math.max(far,E-w+.02):Math.max(.03,E-w);both(s=>light(P,s*E,s*(E-n),[[0,c],[.45,c+'88'],[1,c+'00']]))};
 const trim=(a,b,f=none,cut=0,c=pale,w=1.9)=>{for(const u of[1,-1]){const y=h-seam,B=b-Math.sign(b-a)*cut*(1-y/h);line(run(a,B,X=>f(X)+u*y),c,w)}};
 // a line drawn by hand: it sways a little, the same way each time
 const hand=(P,k,amp,c,w,over=0)=>{let l=0;const p1=hash(k,1)*9,p2=hash(k,2)*9;x.beginPath();P.forEach((p,i)=>{const q=P[Math.max(0,i-1)],r=P[Math.min(P.length-1,i+1)],n=Math.hypot(r[0]-q[0],r[1]-q[1])||1;l+=Math.hypot(p[0]-q[0],p[1]-q[1]);const d=amp*(Math.sin(l*8+p1)+.6*Math.sin(l*19+p2)),g=!over?0:i===0?-over:i===P.length-1?over:0;x.lineTo(...at(p[0]-(r[1]-q[1])/n*d+(r[0]-q[0])/n*g,p[1]+(r[0]-q[0])/n*d+(r[1]-q[1])/n*g))});x.strokeStyle=c;x.lineWidth=Math.max(.8,px*w);x.stroke()},side=(p,q)=>Array.from({length:13},(_,i)=>[p[0]+(q[0]-p[0])*i/12,p[1]+(q[1]-p[1])*i/12]);
 const F=strip(-e,e);
 if(kind===4){const P=strip(-1.4,1.4);face(P,1.03,fold,.3);for(const u of[1,-1]){line(run(-1.4,1.4,()=>u*h),key,1);line(run(-1.4,1.4,()=>u*(h-seam*.8)),pale,2.4);line(run(-1.4,1.4,()=>u*(h-seam*1.45)),pale,.8)}}
 else if(kind===5){ // folded back once: the tails hang lower, in the shade of the face
  const turn=Math.min(.10,h*.42),low=h*.40,cut=Math.min(h*.5,(out-e)*.42),f=X=>-low-h*.07*Math.sin((X-e)/(out-e)*3);
  both(s=>{const P=flip(s,strip(e-turn,out,f,cut));light(P,s*e,s*out,[[0,tone(.56)],[.34,back],[1,back]]);trim(s*(e-turn),s*out,X=>f(X*s),cut);line(P,key,1,false);const T=flip(s,[[e,-h],[e-turn,-h],[e-turn,f(e-turn)-h]]);fill(T,key);line(T,key,1,false)});
  face(F,e);trim(-e,e);line(F,key,1,false)}
 else if(kind===6){ // one piece, with notched ends and a seam all round
  const cut=h*.5+.02,q=seam,ring=(g,b=out-g*1.5)=>[[-b,h-g],[b,h-g],[b-cut*(h-g)/h,0],[b,-h+g],[-b,-h+g],[-b+cut*(h-g)/h,0]],P=ring(0);face(P,out);line(ring(q),pale,1.9,false);line(P,key,1,false);}
 else if(kind===7){ // a sheet between two rolls
  const r=(out-e)/2,c=e+r-.012,tall=h*1.13,ry=r*.42,oval=(y,k=1,n=20)=>Array.from({length:n+1},(_,i)=>[c+r*k*Math.cos(i/n*TAU),y+ry*k*Math.sin(i/n*TAU)]);
  face(F,e,fold,.14);trim(-e,e);for(const u of[1,-1])line(run(-e,e,()=>u*h),key,1);
  both(s=>{const P=flip(s,[...arc(0,0,1,Math.PI,TAU,14).map(([a,b])=>[c+r*a,-tall+ry*b]),...arc(0,0,1,0,Math.PI,14).map(([a,b])=>[c+r*a,tall+ry*b])]);light(P,s*(c-r),s*(c+r),[[0,fold],[.28,back],[.5,main],[.72,back],[1,fold]]);line(P,key,1.2,false);
   const T=flip(s,oval(tall));fill(T,back);line(T,key,1.2,false);line(flip(s,Array.from({length:40},(_,i)=>{const a=i/39*TAU*2.1,g=1-i/39*.86;return[c+r*g*Math.cos(a),tall+ry*g*Math.sin(a)]})),pale,1);for(const y of[tall*.80,-tall*.86])line(flip(s,arc(0,0,1,Math.PI,TAU,12).map(([a,b])=>[c+r*a,y+ry*b])),pale,1.3)})}
 else if(kind===8){ // an engraving: folded twice, shaded with fine lines, the back of the cloth in color
  const turn=Math.min(.085,h*.36),d=h*.34,m=e+(out-e)*.46,cut=Math.min(h*.42,(out-m)*.45),f1=()=>-d,f2=X=>-d*2+h*.05*Math.sin((X-m)*14),etch=(s,a,f,n,gap)=>{for(let i=0;i<n;i++){const X=a+.008+i*gap*(1+i*.06),k=1-i/n;line([[s*X,f(X)+h],[s*X,f(X)+h-h*1.5*k]],ink,.8);if(i<n*.6)line([[s*X,f(X)-h],[s*X,f(X)-h+h*.38*k]],ink,.8)}},Q=(P,c)=>{fill(P,c);line(P,ink,1.9,false)};
  both(s=>{const A=flip(s,strip(m-turn,out,f2,cut)),B=flip(s,strip(e-turn,m,f1));Q(A,pale);inside(A,()=>etch(s,m,f2,8,.0095));Q(flip(s,[[m,f1()-h],[m-turn,f1()-h],[m-turn,f2(m-turn)-h]]),second);Q(B,pale);inside(B,()=>etch(s,e,f1,9,.0095));Q(flip(s,[[e,-h],[e-turn,-h],[e-turn,-d-h]]),second)});
  Q(F,pale);const g=seam*.95;for(const u of[1,-1]){line([[-e+g,u*(h-g)],[e-g,u*(h-g)]],second,2.2);line([[-e+g,u*(h-g*1.6)],[e-g,u*(h-g*1.6)]],ink,.7)}both(s=>{for(let i=0;i<5;i++){const X=s*(e-.007-i*.0085);for(const u of[1,-1])line([[X,u*(h-g*2)],[X,u*(h-g*2-h*(.34-i*.06))]],ink,.7)}})}
 else if(kind===9){ // a ribbon of an old label: it waves, and its ends curl away
  const turn=Math.min(.11,h*.5),L=out-e,f=X=>-h*.52+h*.42*Math.sin(Math.max(-.25,(X-e)/L)*2.7),cut=Math.min(h*.6,L*.42),Q=(P,c)=>{fill(P,c);line(P,ink,1.9,false)};
  both(s=>{const P=flip(s,strip(e-turn,out,f,cut));light(P,s*e,s*out,[[0,fold],[.30,back],[.62,main],[1,back]]);inside(P,()=>{for(let i=0;i<9;i++){const X=e+.008+i*.011;line([[s*X,f(X)+h],[s*X,f(X)+h*(-.55+i*.17)]],ink,.8)}for(let i=0;i<5;i++){const X=out-cut-.012-i*.013;line([[s*X,f(X)-h],[s*X,f(X)-h*(.35+i*.12)]],ink,.8)}});line(P,ink,1.9,false);Q(flip(s,[[e,-h],[e-turn,-h],[e-turn,f(e-turn)-h]]),fold)});
  Q(F,main);trim(-e+seam,e-seam,none,0,pale,1.6);both(s=>{for(let i=0;i<5;i++){const X=s*(e-.007-i*.010);line([[X,-h],[X,-h+h*(.62-i*.11)]],ink,.8)}})}
 else if(kind===10){ // a pennant: sewn, narrower toward its end, and the words with it
  const hh=X=>h*(1-TAPER*X)*1.02,a=-e-.035,b=out,cut=hh(b)*.62,P=[...run(a,b,hh),[b-cut,0],...run(b,a,X=>-hh(X))],g=seam,I=[...run(a+g*.8,b-g*1.5,X=>hh(X)-g),[b-g*1.5-cut*.9,0],...run(b-g*1.5,a+g*.8,X=>-hh(X)+g)];
  fill(P,main);light(P,b,b-.16,[[0,back],[1,back+'00']]);x.setLineDash([px*4.5,px*4]);line(I,pale,1.5,false);x.setLineDash([]);line(P,key,1,false);
  const S=[[a-.055,hh(a)*1.05],[a+.012,hh(a)*1.05],[a+.012,-hh(a)*1.05],[a-.055,-hh(a)*1.05]];fill(S,pale);line(S,key,1,false);for(const y of[-.72,0,.72]){fill(arc(a-.0215,hh(a)*y,.013,0,TAU),key);line(arc(a-.0215,hh(a)*y,.013,0,TAU),back,1)}}
 else if(kind===11){ // pen and ink: the color sits a little beside its lines
  const turn=Math.min(.10,h*.42),low=h*.42,cut=Math.min(h*.5,(out-e)*.42),f=X=>-low-h*.10*Math.sin((X-e)/(out-e)*3.2),off=P=>P.map(([X,y])=>[X+.010,y-.012]),pen=(P,k,over)=>{hand(P,k,.0026,ink,2.3,over);hand(P,k+90,.0030,ink,1.2,over)};
  both(s=>{const P=flip(s,strip(e-turn,out,f,cut));fill(off(P),back);pen(flip(s,run(e,out,X=>f(X)+h)),11+s);pen(flip(s,run(e-turn,out,X=>f(X)-h)),14+s);pen(flip(s,side([out,f(out)+h],[out-cut,f(out)])),17+s);pen(flip(s,side([out-cut,f(out)],[out,f(out)-h])),20+s);
   for(let i=0;i<4;i++){const X=e+.018+i*.017;hand(flip(s,side([X,f(X)+h*.86],[X,f(X)+h*(-.25+i*.26)])),30+i+s*5,.0015,ink,1.2)}fill(flip(s,[[e,-h],[e-turn,-h],[e-turn,f(e-turn)-h]]),ink);pen(flip(s,side([e-turn,-h],[e-turn,f(e-turn)-h])),24+s)});
  fill(off(F),main);for(const u of[1,-1]){pen(run(-e,e,()=>u*h),40+u,.006);hand(run(-e+seam*1.3,e-seam*1.3,()=>u*(h-seam)),44+u,.0022,pale,1.5)}both(s=>pen(side([s*e,-h],[s*e,h]),50+s,.006))}
 else if(kind===12){ // one stroke of a wide brush: full where it starts, dry where it ends
  const n=30,hh=h*1.02,row=2*hh/n;x.beginPath();for(let i=0;i<n;i++){const y=-hh+(i+.5)*row,g=1-Math.abs(i/(n-1)*2-1)**3,a=-e-.03-g*.05-hash(i,3)*.035,b=e+(out-e)*(.30+.35*g*hash(i>>2,4)+.35*hash(i,5)),r=row*(.8+hash(i,6)*.25),sway=X=>y+h*.022*Math.sin(X*3.1+i*.25);[[a,sway(a)],...run(a+.03,b-.09,X=>sway(X)+r,14),[b,sway(b)],...run(b-.09,a+.03,X=>sway(X)-r,14)].forEach((p,i)=>x[i?'lineTo':'moveTo'](...at(...p)));x.closePath()}x.fillStyle=main;x.fill()
  for(let i=0;i<11;i++){const y=(hash(i,12)*2-1)*h*.9,a=-e+hash(i,13)*e*1.2,b=Math.min(e+.02,a+.35+hash(i,14)*.7);x.globalAlpha=.36;line(run(a,b,X=>y+h*.022*Math.sin(X*3.1+i)),pale3?back:hexOf(blend(cloth,[255,255,255],.35)),.7+hash(i,15)*1.3)}
  x.globalAlpha=1;x.globalCompositeOperation='destination-out';for(let i=0;i<17;i++){const y=(hash(i,22)*2-1)*h*.95,a=w+.03+hash(i,23)*(out-w)*.55,b=a+.05+hash(i,24)*.16;line(run(a,b,X=>y+h*.022*Math.sin(X*3.1+i)),'#000',.5+hash(i,25)*1.1)}x.globalCompositeOperation='source-over'}
 else if(kind===13){ // pencil on paper: loose outlines, and hatching for the shade
  const turn=Math.min(.09,h*.4),low=h*.30,cut=Math.min(h*.45,(out-e)*.4),f=X=>-low-h*.06*Math.sin((X-e)/(out-e)*3),pencil=(P,k,over)=>{hand(P,k,.0022,ink,1.5,over);hand(P,k+90,.0042,ink,.8,over*1.7)},hatch=(P,a,b,gap,c,w,k)=>inside(P,()=>{x.beginPath();for(let X=a,i=0;X<b+h;X+=gap,i++){const j=(hash(i,k)-.5)*.006;x.moveTo(...at(X-h*.55+j,-h*1.7));x.lineTo(...at(X-h*.05-j,0));x.lineTo(...at(X+h*.45+j,h*1.4))}x.strokeStyle=c;x.lineWidth=Math.max(.8,px*w);x.stroke()});
  both(s=>{const P=flip(s,strip(e-turn,out,f,cut)),T=flip(s,[[e,-h],[e-turn,-h],[e-turn,f(e-turn)-h]]);fill(P,pale);hatch(P,s>0?e-turn:-out-.1,s>0?out:-e,.021,second,1.2,60);hatch(P,s>0?e-.02:-e-.075,s>0?e+.02:-e-h*.9,.013,ink,.8,70);pencil(flip(s,run(e,out,X=>f(X)+h)),11+s,.012);pencil(flip(s,run(e-turn,out,X=>f(X)-h)),14+s,.012);pencil(flip(s,side([out,f(out)+h],[out-cut,f(out)])),17+s,.010);pencil(flip(s,side([out-cut,f(out)],[out,f(out)-h])),20+s,.010);fill(T,second);hatch(T,-out,out,.009,ink,1,80);pencil(flip(s,side([e-turn,-h],[e-turn,f(e-turn)-h])),24+s,.004)});
  fill(F,pale);for(const u of[1,-1]){pencil(run(-e,e,()=>u*h),40+u,.018);hand(run(-e+seam,e-seam,()=>u*(h-seam)),44+u,.0025,second,1.6)}both(s=>pencil(side([s*e,-h],[s*e,h]),50+s,.018))}
 else if(kind===14){ // a badge: rings, one in another
  const c=out-h,ring=g=>[...arc(c,0,h-g,-Math.PI/2,Math.PI/2,18),...arc(-c,0,h-g,Math.PI/2,Math.PI*1.5,18)],u=Math.min(pad*.26,.026);fill(ring(0),key);fill(ring(u*.8),pale);fill(ring(u*1.8),main);line(ring(u*2.7),pale,1,false)}
 else if(kind===15){ // a plaque: corners cut round, two lines, four pins
  const c=Math.min(h*.34,.075),P=g=>{const E=out-g,U=h-g,r=c;return[...arc(out,h,r+g,Math.PI*1.5,Math.PI,10).map(([X,y])=>[Math.min(E,X),Math.min(U,y)]),...arc(-out,h,r+g,0,-Math.PI/2,10).map(([X,y])=>[Math.max(-E,X),Math.min(U,y)]),...arc(-out,-h,r+g,Math.PI/2,0,10).map(([X,y])=>[Math.max(-E,X),Math.max(-U,y)]),...arc(out,-h,r+g,Math.PI,Math.PI/2,10).map(([X,y])=>[Math.min(E,X),Math.max(-U,y)])]};
  face(P(0),out);line(P(0),key,1.2,false);line(P(seam*.75),pale,2,false);line(P(seam*1.4),pale,.8,false)}
 else if(kind===16){ // a ticket: a stub at each end, torn along the holes
  const n=Math.max(4,Math.round(h/.055)),r=h/n*.52,bite=Array.from({length:n},(_,i)=>arc(out,h-(i+.5)*2*h/n,r,Math.PI/2,Math.PI*1.5,8)).flat(),P=[[-out,h],[out,h],...bite,[out,-h],[-out,-h],...bite.map(([X,y])=>[-X,-y])],q=out-.105;fill(P,back);inside(P,()=>fill(strip(-q,q,none,0,h*1.05),main));line(P,key,1,false);x.setLineDash([px*.1,px*3.6]);both(s=>line([[s*q,h-px/unit],[s*q,-h+px/unit]],pale,2,true));x.setLineDash([]);const I=g=>[[-q+g,h-seam],[q-g,h-seam],[q-g,-h+seam],[-q+g,-h+seam]];line(I(seam*.9),pale,1.5,false)}
 else{ // a sign that points: the feather, the shaft and the head
  const cut=h*.42,tip=out-.02,g=.022,a=-e-.012,q=seam,body=[[a-cut,h],[a,0],[a-cut,-h],[e,-h],[tip,0],[e,h]],k=q*1.25,I=[[a-cut+k*1.5,h-q],[a+k,0],[a-cut+k*1.5,-h+q],[e-q*.45,-h+q],[tip-k,0],[e-q*.45,h-q]],l=out+a-g*2;
  const T=[[-out+cut*.05-.0,h],[-out+cut,0],[-out,-h],[a-cut-g,-h],[a-g,0],[a-cut-g,h]];fill(T,tone(.62));line(T,key,1,false);fill(body,main);line(I,pale,1.8,false);line(body,key,1,false)}
}
// the colors of a banner and of the words on it, always far enough apart to read. Paper banners are light with dark words
const rgbOf=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))},lumOf=c=>c.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),apart=(a,b)=>{const p=lumOf(a),q=lumOf(b);return(Math.max(p,q)+.05)/(Math.min(p,q)+.05)},hexOf=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const push=(c,from,want,to=lumOf(from)>.18?0:255)=>{for(let k=0;k<28&&apart(c,from)<want;k++)c=c.map(v=>v+(to-v)*.09);return c},blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),shade=(c,k)=>c.map(v=>255*(v/255)**(1+(1-k)*.5)*k),hue=h=>[0,8,4].map(n=>{const k=(n+h/30)%12;return 255*(.62-.35*Math.max(-1,Math.min(k-3,9-k,1)))});
// first the banner: cloth, trim and ink. Then the words. The cloth moves away from the color of the letters along its own hue, so that it stays clean, and only then to black or white
function onBand(C,kind,rainbow){const A=C.map(rgbOf),by=[...A].sort((a,b)=>lumOf(a)-lumOf(b)),ink=by[0].map(v=>v*.55);
 if(kind===8||kind===13){const paper=push(by[3].map(v=>v+(255-v)*.45),ink,7,255),main=push(A[1],paper,rainbow?3.4:2.4,0);return[[paper,rainbow?paper:paper,ink,ink,main],[ink,push(A[1],paper,3.4,0),paper,main]].map(l=>l.map(hexOf))}
 let main=A[1];const want=rainbow?6:4.2,far=apart(A[0],[0,0,0])>apart(A[0],[255,255,255])?0:255;for(let k=0;k<14&&apart(main,A[0])<want;k++)main=main.map((v,i)=>Math.min(255,Math.max(0,v+(A[1][i]-A[0][i])*.09)));main=push(main,A[0],want,far);
 // the second color of the words: as far toward the cloth as can still be read
 let two=A[0];for(let k=1;k<12;k++){const n=blend(A[0],main,k*.06);if(apart(n,main)<3.35)break;two=n}
 return[[A[0],main,A[2],ink,main],[A[0],two,A[2],A[3]]].map(l=>l.map(hexOf))}
let kept={},hungAs='';
// words only: an emoji is left out
const plain=t=>String(t).replace(/(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]|\ufe0f|\u200d|\u20e3/gu,'').trim()||'SF';
function draw(o,text,{colors,unit=560,t=0,strip=false,whole=false,stage,to}={}){text=plain(text);
 const id=[write(o),text,strip,got.size].join('|'),P=kept.id===id?kept.P:(kept={id,P:place(o,text,strip)}).P,move=Math.round(o.w),k=t*o.t,amt=o.x,live=move>0;
 let C=o.c==='match'?colors:o.c.split('-').map(h=>'#'+h),B=C;if(P.band&&!strip)[B,C]=onBand(C,modeOf(o),Math.round(o.g)===4);const pad=strip?.3:0,w=strip?P.wide+pad*2:stage?stage[0]:2,h=strip?1+pad*2:stage?stage[1]:1.6;if(strip)unit=Math.min(unit*.3,1900/w);
 const W=Math.max(2,Math.round(w*unit)),H=Math.max(2,Math.round(h*unit)),x=to?.getContext('2d')||out;for(const c of[x,lay]){if(c.canvas.width!==W||c.canvas.height!==H){c.canvas.width=W;c.canvas.height=H}else{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H)}}
 const mode=strip?0:modeOf(o),face=Math.round(o.f),tilt=strip?0:o.r*Math.PI/180,rows=new Map(),wave=z=>move===1?amt*z*(P.band?13:16):0,B0=P.band?bend(o,mode,wave(P.units[0].z),k*3.2):0,
  // the line that a letter runs along
  rowOf=u=>{let r=rows.get(u.y);if(!r){const y=u.y+P.mid,c=B0||curve(sag(o,y),o.v*.10,wave(u.z),k*3.2);rows.set(u.y,r={c,go:track(c,P.band?u.y+P.band.cap/2:P.up*u.z*.4),fan:B0?0:sink(o,y)})}return r},q=[...P.units].map(u=>{const calm=P.band?.45:1,r1=hash(u.i,1)*2-1,r2=hash(u.i,2)*2-1,r3=hash(u.i,3);// S along its line, N square to it; X and Y come last
  let S=P.path?u.s:u.x,N=0,X=0,Y=0,turn=0,dir=0,grow=1,a=1,f=face,z=u.z,thin=1;
  if(P.path&&o.v>.004){N+=o.v*.10*Math.sin(S*5.2);turn+=Math.atan(o.v*.52*Math.cos(S*5.2))}
  if(o.j>.004){S+=r1*o.j*z*18*calm;N+=r2*o.j*z*24*calm;turn+=(hash(u.i,4)*2-1)*o.j*.5*calm}
  if(face!==SILK&&o.m>.004&&r3<o.m&&!u.emoji)f=hash(u.i,5)*LATIN|0;
  if(move===1&&(P.path||strip)){const h=wave(z)*(strip?.8:1);N+=h*Math.sin(S*4.5-k*3.2);turn+=Math.atan(h*4.5*Math.cos(S*4.5-k*3.2))}
  else if(move===2)N+=amt*(P.band?P.band.pad*.8:z*(P.many>1?30:60))*Math.max(0,Math.sin(k*3.4-u.i*.55))**1.5;
  else if(move===3){grow=1+amt*.42*calm*Math.sin(k*2.6-u.i*.4);if(P.band)N-=(grow-1)*P.band.cap/2}
  else if(move===4){const all=P.units.at(-1).i+1,each=.11,cycle=all*each+3.2,n=whole?9:(k%cycle)-u.i*each;a=Math.min(1,Math.max(0,n/.18));grow=1+(1-a)*(.3+amt)}
  else if(move===5){const b=Math.floor(k*9);turn+=(hash(u.i,b)*2-1)*amt*.22;S+=(hash(u.i,b+50)*2-1)*amt*z*7;N+=(hash(u.i,b+90)*2-1)*amt*z*7}
  else if(move===6&&!u.emoji){const n=k*(.4+amt*2)+hash(u.i,8);if(face!==SILK)f=hash(u.i,Math.floor(n)+11)*LATIN|0;const s=n%1;grow=s<.12?.75+s/.12*.25:1}
  if(P.path){const A=rim(S-.03),B=rim(S+.03),M=rim(S),d=Math.atan2(B[1]-A[1],B[0]-A[0]),lift=N-P.cap*.45;X=M[0]-Math.sin(d)*lift;Y=M[1]+Math.cos(d)*lift;dir=d}
  else if(strip){X=S;Y=u.y+N}
  else{const R=rowOf(u);if(o.u>.004){thin=1+(Math.max(.3,Math.cos(Math.min(1.35,Math.abs(S)/ROUND)))-1)*o.u;S=wrap(S,o.u)}   // wrapped: closer together and narrower toward the sides
   let y=P.band?u.y:0;if(P.band&&mode===10){const g=1-TAPER*S;S-=TAPER/2*(S*S-P.band.w**2*.8);y*=g;z*=g}
   X=R.go(S);dir=R.c[1](X);const g=(1+R.fan*X*X)*(P.many>1&&!P.band?Math.min(1,Math.cos(dir)*1.10):1);z*=g;y+=N;Y=(P.band?0:u.y)+R.c[0](X)+y*Math.cos(dir);X-=y*Math.sin(dir)}
  turn+=dir;
  if(tilt){const c=Math.cos(tilt),s=Math.sin(tilt);[X,Y]=[X*c-Y*s,X*s+Y*c];turn+=tilt;dir+=tilt}
  if(P.band){X*=P.band.k;Y*=P.band.k;z*=P.band.k}
  let squeeze=1;if(f!==face){ruler.font=css(f,100);const n=ruler.measureText(u.ch),m=Math.max(1,n.width);squeeze=Math.min(1.6,u.w/m);const hi=n.actualBoundingBoxAscent;grow*=Math.min(P.band?1:1.35,Math.max(.6,(P.up/o.h)/Math.max(20,hi)))**.6;ruler.font=css(face,100)}
  squeeze*=thin;return{...u,dir,X:(X+w/2)*unit,Y:(h/2-(Y+P.mid*(strip?0:1)))*unit,turn,s:z*grow*unit,a,f,squeeze}});
 const set=(c,u,dx=0,dy=0)=>{c.setTransform(1,0,0,1,u.X+dx,u.Y+dy);c.rotate(-u.turn);c.transform(1,0,-o.s,1,0,0);c.scale(u.s*u.squeeze,u.s*o.h);c.font=css(u.f,100);c.globalAlpha=u.a};
 for(const c of[x,lay]){c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';c.lineCap='round'}
 const heavy=o.b*13,line=o.o*22,glyph=(c,u,extra)=>{const l=heavy+extra;c.fillText(u.ch,0,0);if(l>.3&&!u.emoji){c.lineWidth=l;c.strokeText(u.ch,0,0)}};
 if(P.band){ // only the motion Wave moves the cloth: else it is drawn once, and kept
  const as=[id,W,H,B].join('|');if(move===1)banner(x,P.band,mode,B,W,H,unit,P.mid,tilt,...B0);else{if(as!==hungAs){const c=hung.canvas;if(c.width!==W||c.height!==H){c.width=W;c.height=H}else{hung.setTransform(1,0,0,1,0,0);hung.clearRect(0,0,W,H)}banner(hung,P.band,mode,B,W,H,unit,P.mid,tilt,...B0);hungAs=as}
  x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.drawImage(hung.canvas,0,0)}}
 // depth: the letters pushed back, drawn from far to near
 if(o.d>.004){const g=o.e*Math.PI/180,far=o.d*(P.units[0]?.z||.003)*100*.34*unit,n=Math.min(live?16:44,Math.max(2,Math.ceil(far/1.4)));x.fillStyle=x.strokeStyle=C[3];for(let i=n;i>0;i--)for(const u of q)if(!u.emoji){set(x,u,Math.cos(g+u.dir)*far*i/n,-Math.sin(g+u.dir)*far*i/n);glyph(x,u,line)}}
 if(line>.3){x.fillStyle=x.strokeStyle=C[2];for(const u of q)if(!u.emoji){set(x,u);glyph(x,u,line)}}
 // the letters themselves: first as a stencil, then the paint goes through it
 const fill=Math.round(o.g);lay.globalCompositeOperation='source-over';
 for(const u of q){if(u.emoji)continue;set(lay,u);const c=fill===3?C[u.i%2]:'#fff';lay.fillStyle=lay.strokeStyle=c;if(fill===5){lay.lineWidth=5+heavy*.6;lay.strokeText(u.ch,0,0)}else glyph(lay,u,0)}
 lay.setTransform(1,0,0,1,0,0);lay.globalAlpha=1;
 if(fill!==3){lay.globalCompositeOperation='source-in';const ys=q.map(u=>u.Y),top=Math.min(...ys)-P.up*(q[0]?.s||1),low=Math.max(...ys)+P.down*(q[0]?.s||1);let c=C[0];
  if(fill===1){c=lay.createLinearGradient(0,top,0,low);c.addColorStop(.1,C[0]);c.addColorStop(.95,C[1])}
  if(fill===4){c=lay.createLinearGradient(W*.12,0,W*.88,H*.25);for(let i=0;i<=6;i++){const h=i*52+(move?t*40:0);c.addColorStop(i/6,P.band?hexOf(push(hue(h),rgbOf(B[1]),3.6,lumOf(rgbOf(C[0]))>lumOf(rgbOf(B[1]))?255:0)):`hsl(${h} 92% 62%)`)}}
  lay.fillStyle=c;lay.fillRect(0,0,W,H);
  if(fill===2){lay.globalCompositeOperation='source-atop';lay.fillStyle=C[1];const step=Math.max(4,unit*.052);lay.beginPath();for(let a=-H;a<W;a+=step*2){lay.moveTo(a,H);lay.lineTo(a+H,0);lay.lineTo(a+H+step,0);lay.lineTo(a+step,H);lay.closePath()}lay.fill()}
  lay.globalCompositeOperation='source-over'}
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.drawImage(lay.canvas,0,0);
 for(const u of q)if(u.emoji){set(x,u);x.fillStyle='#fff';x.fillText(u.ch,0,0)}
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
 return{canvas:x.canvas,glyphs:q,up:P.up,live,wide:W/H,tall:H,unit,run:P.wide};
}
// a style at random, one that can still be read
function random(o={}){const R=(a,b)=>a+Math.random()*(b-a),any=a=>a[Math.random()*a.length|0],odds=p=>Math.random()<p;
 return first({f:Math.random()*LATIN|0,k:odds(.25)?1:0,p:odds(.25)?R(.02,.14):0,s:odds(.2)?any([-.25,.25]):0,h:odds(.25)?R(.8,1.45):1,m:odds(.08)?R(.4,1):0,i:odds(.2)?1:0,on:odds(.6)?1:0,bs:Math.random()*14|0,a:odds(.3)?any([R(.35,.8),R(-.7,-.3)]):0,r:odds(.25)?any([-8,8,-12]):0,v:odds(.15)?R(.4,.9):0,j:odds(.12)?R(.2,.5):0,
  g:any([0,0,0,1,2,3,4,5]),o:odds(.45)?R(.25,.7):0,d:odds(.45)?R(.25,.8):0,e:any([225,270,300,315]),w:odds(.3)?1+Math.random()*6|0:0,x:R(.3,.6),t:R(.7,1.3),...o})}
// the four colors of the letters that go with a design: letters, second, outline, depth. c is sharp-blurred-backdrop-glow
function palette(c){let[a,b,d,e]=c.split('-').map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255));if(e&&(Math.hypot(...a.map((v,i)=>v-b[i]))<.2||Math.max(...b)-Math.min(...b)<.1))b=e;   // black, white and grey make a dull banner
 const mix=(x,y,k)=>x.map((v,i)=>v+(y[i]-v)*k),hex=v=>'#'+v.map(n=>Math.round(255*Math.min(1,Math.max(0,n))).toString(16).padStart(2,'0')).join(''),pale=d[0]*.3+d[1]*.59+d[2]*.11>.5;
 return(pale?[a,mix(b,a,.35),mix(d,[1,1,1],.6),b.map(v=>v*.5)]:[a,mix(b,a,.45),d.map(v=>v*.45),d.map(v=>v*.22)]).map(hex)}
window.Type={palette,FACES,LATIN,SILK,CASES,FITS,BANNERS,FILLS,MOVES,DIALS,WHOLE,first,read,write,css,load,draw,random,half};
})();
