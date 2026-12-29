// The lettering engine of fogday.com/type. /plexus and /heartsf use this same file, so a style looks the same everywhere.
// Type.draw(style, text, {colors, unit, t, strip}) gives a see-through picture of the text.
// The picture is a stage two units wide and 1.6 high, the front of a heart whose half width is 1. A strip is one line, cut close
(()=>{
'use strict';
// name, weight, family. New faces go at the end: links keep the number
const FACES=[['Rubik','500','Rubik'],['Anton','400','Anton'],['Playfair','800','Playfair Display'],['Space Mono','700','Space Mono'],['Pacifico','400','Pacifico'],['Pixel','400','Press Start 2P'],['Blackletter','400','UnifrakturMaguntia'],['Brush','400','Ma Shan Zheng'],
 ['Bungee','400','Bungee'],['Lobster','400','Lobster'],['Abril','400','Abril Fatface'],['Shrikhand','400','Shrikhand'],['Righteous','400','Righteous'],['Caveat','700','Caveat'],['Slab','400','Alfa Slab One'],['Orbitron','900','Orbitron'],['Neon','400','Monoton'],['Song','900','Noto Serif TC'],['Kai','700','LXGW WenKai TC']];
const LATIN=17;   // the first ones; the rest are for Chinese
const CASES=['As typed','Capitals','Small'],FITS=['Even','Fill','Heart','Outline'],BANNERS=['Sash','Ribbon','Swallowtail','Scroll','Vintage','Old scroll','Pennant','Hand drawn','Brush','Sketch','Badge','Plaque','Ticket','Arrow'],FILLS=['Solid','Fade','Stripes','Candy','Rainbow','Hollow'],MOVES=['Still','Wave','Bounce','Swell','Write','Shake','Faces'];
// key, name, least, most, start, group
const DIALS=[['f','Typeface',0,FACES.length-1,0,'Letters'],['b','Weight',0,1,0,'Letters'],['p','Spacing',-.15,.6,0,'Letters'],['h','Stretch',.5,2,1,'Letters'],['s','Slant',-.6,.6,0,'Letters'],['k','Capitals',0,2,0,'Letters'],['m','Mix',0,1,0,'Letters'],
 ['i','Fit',0,3,0,'Layout'],['u','Wrap',0,1,.6,'Layout'],['z','Size',.4,1.6,1,'Layout'],['n','Lines',0,5,0,'Layout'],['l','Leading',.7,1.6,1,'Layout'],['a','Arc',-1,1,0,'Layout'],['r','Tilt',-30,30,0,'Layout'],['v','Ripple',0,1,0,'Layout'],['j','Jumble',0,1,0,'Layout'],['y','Up, down',-.4,.4,0,'Layout'],
 ['on','Banner',0,1,0,'Banner'],['bs','Style',0,13,0,'Banner'],
 ['g','Fill',0,5,0,'Paint'],['o','Outline',0,1,0,'Paint'],['d','Depth',0,1,0,'Paint'],['e','Angle',0,360,300,'Paint'],['q','Shadow',0,1,.6,'Paint'],
 ['w','Motion',0,6,0,'Motion'],['x','Amount',0,1,.5,'Motion'],['t','Speed',.2,3,1,'Motion']];
// how the lines stand: 0 to 3 a fit, from 4 a banner, which is switched on by itself and then takes the place of the fit
const modeOf=o=>o.on>.5?4+Math.round(o.bs):Math.round(o.i);
const WHOLE=['f','k','i','n','on','bs','r','g','e','w'];
const first=o=>({...Object.fromEntries(DIALS.map(d=>[d[0],d[4]])),c:'match',...o});
const write=o=>DIALS.filter(d=>Math.abs(o[d[0]]-d[4])>.004).map(d=>d[0]+'='+ +(+o[d[0]]).toFixed(2)).concat(o.c!=='match'?['c='+o.c]:[]).join('&');
function read(s){const q=new URLSearchParams(String(s||'').replace(/^#/,'')),o=first();for(const[k,,a,b]of DIALS){const v=parseFloat(q.get(k));if(isFinite(v))o[k]=Math.min(b,Math.max(a,WHOLE.includes(k)?Math.round(v):v))}if(/^[0-9a-f]{6}(-[0-9a-f]{6}){3}$/i.test(q.get('c')||''))o.c=q.get('c').toLowerCase();return o}

const css=(i,z)=>{const f=FACES[Math.round(i)]||FACES[0];return `${f[1]} ${z}px "${f[2]}", system-ui, sans-serif`};
{const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+FACES.map(f=>'family='+f[2].replace(/ /g,'+')+(f[1]==='400'?'':':wght@'+f[1])).join('&')+'&display=swap';document.head.append(l);var sheet=new Promise(k=>{l.onload=l.onerror=()=>k()})}
// a face arrives when it is first asked for. Says yes when something new came
const got=new Set();
const load=(o,text)=>{const need=[Math.round(o.f)];if(o.m>.004||Math.round(o.w)===6)for(let i=0;i<LATIN;i++)need.push(i);
 return sheet.then(()=>Promise.all(need.map(i=>{const id=i+'|'+text;if(got.has(id))return false;return document.fonts.load(css(i,100),text||'A').then(f=>{got.add(id);return f.length>0},()=>false)}))).then(a=>a.some(Boolean))};

const pen=()=>document.createElement('canvas').getContext('2d',{willReadFrequently:false}),ruler=pen(),lay=pen(),out=pen();
const hash=(i,k)=>{let t=Math.imul(i+1,0x9E3779B9)^Math.imul(k+7,0x85EBCA6B);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
const EMOJI=/\p{Extended_Pictographic}/u,JOINED=/[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff]/;   // scripts whose letters change with their neighbors stay whole words
const parts=t=>JOINED.test(t)?t.split(/(\s+)/).filter(Boolean):typeof Intl!=='undefined'&&Intl.Segmenter?[...new Intl.Segmenter().segment(t)].map(s=>s.segment):[...t];
// half the width of the heart, from its top to its tip
const EDGE=[[.62,.90],[.45,.98],[.3,1],[.1,.93],[-.1,.80],[-.3,.62],[-.5,.41],[-.7,.19],[-.87,0]];
const half=y=>{if(y>=EDGE[0][0])return EDGE[0][1];for(let i=1;i<EDGE.length;i++)if(y>=EDGE[i][0]){const[a,b]=EDGE[i-1],[c,d]=EDGE[i];return d+(b-d)*(y-c)/(a-c)}return 0};

// the outline of the heart as a path, tip to notch to tip, clockwise from the tip: what text on the edge runs along. Drawn in, and with a softer notch
const RIM=(()=>{const n='0 8.7 .8 7.7 1.6 6.7 2.6 5.9 3.5 5 4.5 4.2 5.4 3.4 6.4 2.6 7.3 1.7 8.1 .8 8.9 -.1 9.5 -1.2 9.8 -2.3 10.1 -3.5 10 -4.9 9.4 -6 8.8 -7.1 7.8 -8 6.6 -8.4 5.4 -8.8 4.1 -8.7 2.9 -8.2 1.7 -7.8 .7 -6.9 0 -5.9'.split(' ').map(Number),r=[];
 for(let i=0;i+7<n.length;i+=6)for(let k=0;k<14;k++){const t=k/14,u=1-t,q=j=>u*u*u*n[i+j]+3*u*u*t*n[i+2+j]+3*u*t*t*n[i+4+j]+t*t*t*n[i+6+j];r.push([q(0)/10.1,-q(1)/10.1])}
 let p=[...r.map(([x,y])=>[-x,y]),[0,5.9/10.1],...r.slice().reverse()].map(([x,y])=>[x*.77,y*.77+.035]);for(let k=0;k<26;k++)p=p.map((v,i)=>i&&i<p.length-1?[(p[i-1][0]+2*v[0]+p[i+1][0])/4,(p[i-1][1]+2*v[1]+p[i+1][1])/4]:v);
 let s=0;const at=[0];for(let i=1;i<p.length;i++)at.push(s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return{p,at,all:s}})();
const rim=s=>{const{p,at,all}=RIM;s=((s%all)+all)%all;let i=1;while(i<at.length-1&&at[i]<s)i++;const k=(s-at[i-1])/Math.max(1e-6,at[i]-at[i-1]),a=p[i-1],b=p[i];return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]};
// how a banner hangs: lower in the middle, as a band round something round does. Arc turns it over
const hang=(o,x)=>(.13-.42*o.a)*x*x,lean=(o,x)=>Math.atan(2*(.13-.42*o.a)*x);

// where each letter goes, in units, from the middle of the stage. y points up
function place(o,text,strip){
 const t=(Math.round(o.k)===1?text.toUpperCase():Math.round(o.k)===2?text.toLowerCase():text).trim()||' ',face=Math.round(o.f);ruler.font=css(face,100);
 const line=s=>{const u=parts(s),x=[];let c='';for(const p of u){x.push(ruler.measureText(c).width);c+=p}return{u,x:x.map((v,i)=>v+i*o.p*100),w:Math.max(8,ruler.measureText(s).width+(u.length-1)*o.p*100)}};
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
  if(!fit){const z=strip?1/tall:band?Math.min(ROOM[mode]/Math.max(...L.map(l=>l.w)),(many>1?.46:mode===9?.24:.30)/(step*(many-1)+tall)):Math.min((many>1?1.36:1.54)/Math.max(...L.map(l=>l.w)),(many>1?.90:.72)/(step*(many-1)+tall)),good=z;if(!best||good>best.good*1.04)best={good,rows:L.map((l,i)=>({l,z,y:((many-1)/2-i)*step*z-tall*z/2+down*o.h*z})),deep:(step*(many-1)+tall)*z,mid:strip?0:band?.13:many>1?.14:.18}}
  else{ // every line as wide as the heart is there (Heart) or all equally wide (Fill)
   const room=fit===2?1.14:1.0,top=fit===2?.52:.62,at=L.map(()=>1.3);let z=[],sum=0,shrink=1,ys=[];
   for(let k=0;k<6;k++){z=L.map((l,i)=>Math.min(.62/tall,at[i]/l.w));sum=z.reduce((a,v)=>a+v*tall*1.10*o.l,0);shrink=Math.min(1,room/sum);let y=top;ys=[];L.forEach((l,i)=>{const h=z[i]*shrink*tall;y-=h;ys.push(y);const mid=y+h/2;if(fit===2)at[i]=Math.max(.2,1.72*Math.min(half(mid-h*.42),half(mid+h*.42)));y-=h*(1.10*o.l-1)})}
   const used=L.reduce((a,l,i)=>a+l.w*z[i]*shrink*tall*z[i]*shrink,0),good=used;if(!best||good>best.good*1.02){const lowest=ys.at(-1),lift=fit===2?0:(top+lowest)/2-.13;best={good,rows:L.map((l,i)=>({l,z:z[i]*shrink,y:ys[i]+down*o.h*z[i]*shrink-lift})),mid:0}}}}
 const S=strip?1:o.z,units=[];let i=0;
 for(const r of best.rows)r.l.u.forEach((ch,j)=>{if(ch.trim()){const c=r.l.u[j],w=ruler.measureText(c).width;units.push({ch:c,w,i,x:(r.l.x[j]+w/2-r.l.w/2)*r.z*S,y:r.y*S,z:r.z*S,emoji:EMOJI.test(c)})}i++});
 return{units,mid:best.mid+(strip?0:o.y),up:up*o.h,down:down*o.h,tall,wide:Math.max(...best.rows.map(r=>r.l.w*r.z))*S,band:band?best.deep*S:0};
}
// the banner behind the words. A sash goes all the way round the heart; a ribbon has folded tails
// The banners. Ribbons: Sash, Ribbon, Swallowtail, Scroll. Vintage: Vintage, Old scroll, Pennant. By hand: Hand drawn, Brush, Sketch. For a business: Badge, Plaque, Ticket, Arrow
const ROOM={4:1.56,5:1.18,6:1.30,7:1.12,8:1.08,9:1.02,10:1.16,11:1.14,12:1.36,13:1.22,14:1.22,15:1.32,16:1.24,17:1.20};
function banner(x,o,deep,kind,C,W,H,unit,mid,tilt){
 const pad=Math.max(.05,deep*.24),h=deep/2+pad,TAU=Math.PI*2,at=(X,y)=>{const d=lean(o,X);let a=X-y*Math.sin(d),b=hang(o,X)+y*Math.cos(d);if(tilt){const c=Math.cos(tilt),s=Math.sin(tilt);[a,b]=[a*c-b*s,a*s+b*c]}return[W/2+a*unit,H/2-(b+mid)*unit]};
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.lineJoin=x.lineCap='round';
 const px=unit*.0045,edge=Math.max(.008,h*.075),main=C[1],pale=C[0],ink=C[3];
 // places are given on the band itself: along it, and up from its middle. Long stretches are cut small, so that they follow the bend
 const path=(P,open)=>{x.beginPath();P.forEach((p,i)=>{const q=P[i-1];if(!q)return x.moveTo(...at(...p));const n=Math.max(1,Math.ceil(Math.abs(p[0]-q[0])/.05));for(let k=1;k<=n;k++)x.lineTo(...at(q[0]+(p[0]-q[0])*k/n,q[1]+(p[1]-q[1])*k/n))});if(!open){const a=P.at(-1),b=P[0],n=Math.max(1,Math.ceil(Math.abs(a[0]-b[0])/.05));for(let k=1;k<n;k++)x.lineTo(...at(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n));x.closePath()}};
 const fill=(P,c,dark=0)=>{path(P);x.fillStyle=c;x.fill();if(dark){x.fillStyle=`rgba(0,0,0,${dark})`;x.fill()}},line=(P,c,w=1,open=true)=>{path(P,open);x.strokeStyle=c;x.lineWidth=Math.max(1,px*w);x.stroke()};
 const box=(a,b,lo,hi)=>[[a,lo],[a,hi],[b,hi],[b,lo]],flip=(s,P)=>P.map(([X,y])=>[X*s,y]),both=f=>{f(-1);f(1)},arc=(cx,cy,r,a0,a1,n=14)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]});
 const rails=(e,c=pale)=>{fill(box(-e,e,h-edge*2,h-edge),c);fill(box(-e,e,-h+edge,-h+edge*2),c)};
 // light across a ribbon: a sheen in the middle, darker where it goes round
 const sheen=(P,a,b,k=.26)=>{path(P);const g=x.createLinearGradient(at(a,0)[0],0,at(b,0)[0],0);g.addColorStop(0,`rgba(0,0,0,${k})`);g.addColorStop(.22,'rgba(255,255,255,.10)');g.addColorStop(.5,'rgba(255,255,255,.16)');g.addColorStop(.78,'rgba(255,255,255,.04)');g.addColorStop(1,`rgba(0,0,0,${k})`);x.fillStyle=g;x.fill()};
 // a line drawn by hand: never quite straight, the same each time
 const shaky=(P,k,amp,open)=>{const Q=[];P.concat(open?[]:[P[0]]).forEach((p,i,L)=>{const q=L[i-1];if(!q)return Q.push(p);const l=Math.hypot(p[0]-q[0],p[1]-q[1]),n=Math.max(2,Math.ceil(l/.07));for(let j=1;j<=n;j++){const e=j===n?.4:1;Q.push([q[0]+(p[0]-q[0])*j/n+(hash(i*40+j,k)-.5)*amp*e,q[1]+(p[1]-q[1])*j/n+(hash(i*40+j,k+9)-.5)*amp*e])}});return Q};
 if(kind===4){const P=box(-1.02,1.02,-h,h);fill(P,main);rails(1.02)}
 else if(kind===5){const e=.70,out=.97,low=h*.42;both(s=>{fill(flip(s,[[.55,-h-low],[out,-h-low],[out-.10,-low],[out,h-low],[.55,h-low]]),main,.3);fill(flip(s,[[.55,-h],[e,-h],[.55,-h-low]]),main,.62)});fill(box(-e,e,-h,h),main);rails(e)}
 else if(kind===6){const P=[[-.98,-h],[-.82,0],[-.98,h],[.98,h],[.82,0],[.98,-h]];fill(P,main);sheen(P,-.98,.98);line([[-.88,h-edge*1.6],[.88,h-edge*1.6]],pale,1.6);line([[-.88,-h+edge*1.6],[.88,-h+edge*1.6]],pale,1.6)}
 else if(kind===7){ // ends curl back in a roll
  const e=.66,r=h*.36,w=.17;both(s=>{fill(flip(s,[[e-.02,-h-r],[e+w,-h-r],[e+w+.05,-h*.1-r],[e+w,h-r],[e-.02,h-r]]),main,.34);fill(flip(s,[[e,-h],[e-.10,-h],[e-.10,-h-r]]),main,.62)});
  const P=box(-e,e,-h,h);fill(P,main);sheen(P,-e,e,.34);line([[-e,h],[e,h]],pale,1.4);line([[-e,-h],[e,-h]],pale,1.4);
  both(s=>{const c=e+w,R=h*.30;path(flip(s,arc(c,h-r-R,R,0,TAU,22)));x.fillStyle=main;x.fill();x.fillStyle='rgba(0,0,0,.18)';x.fill();const S=Array.from({length:34},(_,i)=>{const a=i/33*TAU*1.6,q=R*(1-i/38);return[c+q*Math.cos(a+1.57),h-r-R+q*Math.sin(a+1.57)]});line(flip(s,S),pale,1.4)})}
 else if(kind===8){ // an old ribbon: outlined, with engraved shading where it folds
  const e=.62,m=.80,out=.99,d=h*.46,Q=(P,k)=>{fill(P,pale);x.fillStyle=`rgba(0,0,0,${k})`;path(P);x.fill();line(P,ink,1.9,false)};
  both(s=>{Q(flip(s,[[m-.10,-h-d*2+h*.1],[out,-h-d*2+h*.1],[out-.08,-d*1.9],[out,h-d*2],[m-.10,h-d*2]]),.0001);for(let i=0;i<7;i++){const X=m-.08+i*.014;line(flip(s,[[X,-h-d*1.6+i*h*.05],[X,h-d*2.15-i*h*.12]]),ink,.9)}
   Q(flip(s,[[e-.08,-h-d],[m,-h-d],[m,h-d],[e-.08,h-d]]),.10);for(let i=0;i<8;i++){const X=e+.015+i*.013;line(flip(s,[[X,-h-d*.7+i*h*.06],[X,h-d*1.2-i*h*.12]]),ink,.9)}
   Q(flip(s,[[e,-h],[e-.08,-h],[e-.08,-h-d]]),.6);Q(flip(s,[[m,-h-d],[m-.10,-h-d],[m-.10,-h-d*1.85]]),.6)});
  Q(box(-e,e,-h,h),.0001);line([[-e+.03,h-edge*1.5],[e-.03,h-edge*1.5]],ink,.9);line([[-e+.03,-h+edge*1.5],[e-.03,-h+edge*1.5]],ink,.9);
  both(s=>{for(let i=0;i<6;i++){const X=e-.02-i*.014;line(flip(s,[[X,-h+edge*2+i*.012],[X,-h*.15-i*h*.13]]),ink,.8)}})}
 else if(kind===9){ // the banner of an old tattoo or label: a waving ribbon with split, curling ends
  const e=.58,wave=X=>h*.30*Math.sin(X*2.7),R=(a,b,f,g)=>{const n=16,T=[],B=[];for(let i=0;i<=n;i++){const X=a+(b-a)*i/n;T.push([X,h*g+f(X)]);B.unshift([X,-h*g+f(X)])}return[...T,...B]},Q=(P,k)=>{fill(P,pale,0);fill(P,main,k);line(P,ink,1.9,false)};
  both(s=>{const f=X=>-h*1.05+h*.55*Math.sin((X-e)*7),P=R(e-.12,.97,f,.82),n=P.length/2;P.splice(n,0,[.86,f(.9)]);Q(flip(s,P),.26);const G=X=>s*wave(X);Q(flip(s,[[e,-h+G(e)],[e-.12,-h+G(e-.12)],[e-.12,f(e-.12)-h*.82]]),.62);
   for(let i=0;i<7;i++){const X=e+.02+i*.016;line(flip(s,[[X,f(X)-h*.76],[X,f(X)+h*(.35-i*.12)]]),ink,.8)}});
  const P=R(-e,e,wave,1);Q(P,.0001);for(const g of[.84,-.84])line(Array.from({length:21},(_,i)=>{const X=-e+.03+(2*e-.06)*i/20;return[X,h*g+wave(X)]}),pale,1.2)}
 else if(kind===10){ // a pennant with stitches
  const P=[[-.92,h*1.18],[.98,h*.55],[.98,-h*.55],[-.92,-h*1.18]];fill(P,main);sheen(P,-.92,.98,.2);x.setLineDash([px*4,px*3.4]);const k=edge*1.7;line([[-.88,h*1.18-k],[.94,h*.55-k],[.94,-h*.55+k],[-.88,-h*1.18+k]],pale,1.5,false);x.setLineDash([]);fill(box(-.99,-.90,-h*1.24,h*1.24),pale);for(const y of[-.8,0,.8])fill(arc(-.945,h*y,.016,0,TAU),ink)}
 else if(kind===11){ // inked by hand, the color a little off its outline
  const e=.68,d=h*.44,T=s=>flip(s,[[e-.10,-h-d],[.97,-h-d*1.1],[.87,-d*1.05],[.98,h-d*.9],[e-.10,h-d]]),B=[[-e,-h],[-e,h],[e,h*1.03],[e,-h*.98]],off=P=>P.map(([X,y])=>[X+.012,y-.014]);
  both(s=>{fill(off(T(s)),main,.22);line(shaky(T(s),3+s,.012),ink,2.6);fill(flip(s,[[e,-h],[e-.10,-h],[e-.10,-h-d]]),ink)});path(B);x.fillStyle=pale;x.globalAlpha=.0;x.fill();x.globalAlpha=1;fill(off(B),main);for(const k of[21,57])line(shaky(B,k,.016),ink,k===21?2.6:1.2)}
 else if(kind===12){ // one stroke of a wide, dry brush
  const n=26;for(let i=0;i<n;i++){const y=-h+(i+.5)*2*h/n,a=-.90-hash(i,3)*.09,b=.80+hash(i,4)*.19,w=2*h/n*(1.15+hash(i,5)*.5);x.beginPath();for(let k=0;k<=20;k++){const X=a+(b-a)*k/20;x.lineTo(...at(X,y+(hash(i,6)-.5)*h*.05+Math.sin(X*4+i*.1)*h*.03))}x.strokeStyle=main;x.lineWidth=w*unit;x.globalAlpha=.94;x.stroke();x.globalAlpha=1}
  for(let i=0;i<16;i++){const y=(hash(i,12)*2-1)*h*.92,a=.34+hash(i,13)*.45,l=.10+hash(i,14)*.3;line([[a,y],[Math.min(.97,a+l),y+.004]],'rgba(0,0,0,.16)',1+hash(i,15)*1.6)}}
 else if(kind===13){ // pencil: several loose outlines and hatching
  const e=.76,B=box(-e,e,-h,h);fill(B,pale);x.save();path(B);x.clip();for(let i=0;i<46;i++){const X=-1+i*.05;line(shaky([[X,-h],[X+h*.9,h]],i,.010,true),main,1.7)}x.restore();const c=box(-e+.05,e-.05,-h+.035,h-.035);fill(c,pale);for(const k of[2,31,77])line(shaky(B.map(([X,y],i)=>[X+(hash(i,k)-.5)*.03,y+(hash(i,k+1)-.5)*.02]),k,.012),ink,1.2);both(s=>line(shaky(flip(s,[[e,-h],[.94,-h-.05],[.88,-.02],[.95,h-.05],[e,h-.04]]),40+s,.012,true),ink,1.6))}
 else if(kind===14){const e=.74,q=h*.9,P=[...arc(e-q*.0,0,h*1.12,-Math.PI/2,Math.PI/2),...arc(-e,0,h*1.12,Math.PI/2,Math.PI*1.5)],I=(k)=>[...arc(e,0,h*k,-Math.PI/2,Math.PI/2),...arc(-e,0,h*k,Math.PI/2,Math.PI*1.5)];fill(P,ink);fill(I(1.04),pale);fill(I(.97),main)}
 else if(kind===15){const e=.82,c=h*.30,N=k=>{const E=e-k,U=h*1.1-k,q=c;return[...arc(E,U,q,Math.PI*1.5,Math.PI,8).map(p=>p),...arc(-E,U,q,0,-Math.PI/2,8),...arc(-E,-U,q,Math.PI/2,0,8),...arc(E,-U,q,Math.PI,Math.PI/2,8)]};fill(N(0),main);line(N(.028),pale,1.8,false);line(N(.045),pale,.8,false)}
 else if(kind===16){const e=.86,r=h*.24,side=[];for(let i=0;i<4;i++){const y=h*(.75-i*.5);side.push(...arc(e,y,r*.62,Math.PI/2,Math.PI*1.5,8))}const P=[[-e,h],[e,h],...side,[e,-h],[-e,-h],...side.map(([X,y])=>[-X,-y])];fill(P,main);x.setLineDash([px*4,px*4]);both(s=>line([[s*(e-.13),h*.92],[s*(e-.13),-h*.92]],pale,1.4));x.setLineDash([]);line(box(-e+.17,e-.17,-h*.86,h*.86),pale,1,false)}
 else{const e=.72,tip=.97;fill([[-tip,h],[-tip+.13,0],[-tip,-h],[-e,-h],[-e+.13,0],[-e,h]],main,.35);const P=[[-e+.03,h],[-e+.16,0],[-e+.03,-h],[e,-h],[tip,0],[e,h]];fill(P,main);line([[-e+.12,h-edge*1.7],[e-.02,h-edge*1.7]],pale,1.6);line([[-e+.12,-h+edge*1.7],[e-.02,-h+edge*1.7]],pale,1.6)}
}
// the colors of a banner and of the words on it, always far enough apart to read. Paper banners are light with dark words
const rgbOf=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))},lumOf=c=>c.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),apart=(a,b)=>{const p=lumOf(a),q=lumOf(b);return(Math.max(p,q)+.05)/(Math.min(p,q)+.05)},hexOf=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const push=(c,from,want)=>{const to=lumOf(from)>.3?0:255;for(let k=0;k<20&&apart(c,from)<want;k++)c=c.map(v=>v+(to-v)*.09);return c};
function onBand(C,kind){const A=C.map(rgbOf),by=[...A].sort((a,b)=>lumOf(a)-lumOf(b)),ink=by[0].map(v=>v*.55),paper=by[3].map(v=>v+(255-v)*.45);
 if(kind===8||kind===13){const main=push(A[1],paper,2.2);return[[paper,main,ink,ink],[ink,push(A[1],paper,3.4),paper,main]].map(l=>l.map(hexOf))}
 const main=push(A[1],A[0],3.4);return[[A[0],main,A[2],ink],[A[0],push(A[1],main,1.6),A[2],A[3]]].map(l=>l.map(hexOf))}
let kept={};
// words only: an emoji is left out
const plain=t=>String(t).replace(/(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]|\ufe0f|\u200d|\u20e3/gu,'').trim()||'SF';
function draw(o,text,{colors,unit=560,t=0,strip=false,whole=false,to}={}){text=plain(text);
 const id=[write(o),text,strip,got.size].join('|'),P=kept.id===id?kept.P:(kept={id,P:place(o,text,strip)}).P,move=Math.round(o.w),k=t*o.t,amt=o.x,live=move>0;
 let C=o.c==='match'?colors:o.c.split('-').map(h=>'#'+h),B=C;if(P.band&&!strip)[B,C]=onBand(C,modeOf(o));const pad=strip?.3:0,w=strip?P.wide+pad*2:2,h=strip?1+pad*2:1.6;if(strip)unit=Math.min(unit*.3,1900/w);
 const W=Math.max(2,Math.round(w*unit)),H=Math.max(2,Math.round(h*unit)),x=to?.getContext('2d')||out;for(const c of[x,lay]){if(c.canvas.width!==W||c.canvas.height!==H){c.canvas.width=W;c.canvas.height=H}else{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H)}}
 const mode=strip?0:modeOf(o),face=Math.round(o.f),arc=strip||P.band||P.path?0:o.a*.95,tilt=strip?0:o.r*Math.PI/180,q=[...P.units].map(u=>{const r1=hash(u.i,1)*2-1,r2=hash(u.i,2)*2-1,r3=hash(u.i,3);let X=u.x,Y=u.y,turn=0,grow=1,a=1,f=face,z=u.z,thin=1;const onto=P.path?u.s:0;if(P.path)X=onto-RIM.all/2;
  if(o.v>.004)Y+=o.v*.13*Math.sin(X*5.2);
  if(o.j>.004){X+=r1*o.j*z*18;Y+=r2*o.j*z*24;turn+=(hash(u.i,4)*2-1)*o.j*.5}
  if(o.m>.004&&r3<o.m&&!u.emoji)f=hash(u.i,5)*LATIN|0;
  if(move===1)Y+=amt*.16*(strip?.8:1)*z*100*Math.sin(X*4.5-k*3.2);
  else if(move===2)Y+=amt*z*60*Math.max(0,Math.sin(k*3.4-u.i*.55))**1.5;
  else if(move===3)grow=1+amt*.42*Math.sin(k*2.6-u.i*.4);
  else if(move===4){const all=P.units.at(-1).i+1,each=.11,cycle=all*each+3.2,n=whole?9:(k%cycle)-u.i*each;a=Math.min(1,Math.max(0,n/.18));grow=1+(1-a)*(.3+amt)}
  else if(move===5){const b=Math.floor(k*9);turn+=(hash(u.i,b)*2-1)*amt*.22;X+=(hash(u.i,b+50)*2-1)*amt*z*7;Y+=(hash(u.i,b+90)*2-1)*amt*z*7}
  else if(move===6&&!u.emoji){const n=k*(.4+amt*2)+hash(u.i,8);f=hash(u.i,Math.floor(n)+11)*LATIN|0;const s=n%1;grow=s<.12?.75+s/.12*.25:1}
  if(P.path){const off=X-(u.s-RIM.all/2),s=u.s+off,A=rim(s-.03),B=rim(s+.03),M=rim(s),d=Math.atan2(B[1]-A[1],B[0]-A[0]),lift=Y-P.cap*.45;X=M[0]-Math.sin(d)*lift;Y=M[1]+Math.cos(d)*lift;turn+=d}
  else if(!strip&&o.u>.004){const R=1.12,q=Math.min(1.35,Math.abs(X)/R)*Math.sign(X),k=o.u;X+=(R*Math.sin(q)-X)*k;thin=1+(Math.max(.3,Math.cos(q))-1)*k}   // wrapped: closer together and narrower toward the sides
  if(P.band){const d=lean(o,X);const y=Y;Y=hang(o,X)+y*Math.cos(d);X-=y*Math.sin(d);turn+=d}
  if(Math.abs(arc)>.01){const R=1/arc,th=X/R;X=(R+Y)*Math.sin(th);Y=(R+Y)*Math.cos(th)-R;turn-=th}
  if(tilt){const c=Math.cos(tilt),s=Math.sin(tilt);[X,Y]=[X*c-Y*s,X*s+Y*c];turn+=tilt}
  let squeeze=1;if(f!==face){ruler.font=css(f,100);const n=ruler.measureText(u.ch),m=Math.max(1,n.width);squeeze=Math.min(1.6,u.w/m);const hi=n.actualBoundingBoxAscent;grow*=Math.min(1.35,Math.max(.6,(P.up/o.h)/Math.max(20,hi)))**.6;ruler.font=css(face,100)}
  squeeze*=thin;return{...u,X:(X+w/2)*unit,Y:(h/2-(Y+P.mid*(strip?0:1)))*unit,turn,s:z*grow*unit,a,f,squeeze}});
 const set=(c,u,dx=0,dy=0)=>{c.setTransform(1,0,0,1,u.X+dx,u.Y+dy);c.rotate(-u.turn);c.transform(1,0,-o.s,1,0,0);c.scale(u.s*u.squeeze,u.s*o.h);c.font=css(u.f,100);c.globalAlpha=u.a};
 for(const c of[x,lay]){c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';c.lineCap='round'}
 const heavy=o.b*13,line=o.o*22,glyph=(c,u,extra)=>{const l=heavy+extra;c.fillText(u.ch,0,0);if(l>.3&&!u.emoji){c.lineWidth=l;c.strokeText(u.ch,0,0)}};
 if(P.band)banner(x,o,P.band,mode,B,W,H,unit,P.mid,tilt);
 // depth: the letters pushed back, drawn from far to near
 if(o.d>.004){const g=o.e*Math.PI/180,far=o.d*(P.units[0]?.z||.003)*100*.34*unit,n=Math.min(live?16:44,Math.max(2,Math.ceil(far/1.4)));x.fillStyle=x.strokeStyle=C[3];for(let i=n;i>0;i--)for(const u of q)if(!u.emoji){set(x,u,Math.cos(g)*far*i/n,-Math.sin(g)*far*i/n);glyph(x,u,line)}}
 if(line>.3){x.fillStyle=x.strokeStyle=C[2];for(const u of q)if(!u.emoji){set(x,u);glyph(x,u,line)}}
 // the letters themselves: first as a stencil, then the paint goes through it
 const fill=Math.round(o.g);lay.globalCompositeOperation='source-over';
 for(const u of q){if(u.emoji)continue;set(lay,u);const c=fill===3?C[u.i%2]:'#fff';lay.fillStyle=lay.strokeStyle=c;if(fill===5){lay.lineWidth=5+heavy*.6;lay.strokeText(u.ch,0,0)}else glyph(lay,u,0)}
 lay.setTransform(1,0,0,1,0,0);lay.globalAlpha=1;
 if(fill!==3){lay.globalCompositeOperation='source-in';const ys=q.map(u=>u.Y),top=Math.min(...ys)-P.up*(q[0]?.s||1),low=Math.max(...ys)+P.down*(q[0]?.s||1);let c=C[0];
  if(fill===1){c=lay.createLinearGradient(0,top,0,low);c.addColorStop(.1,C[0]);c.addColorStop(.95,C[1])}
  if(fill===4){c=lay.createLinearGradient(W*.12,0,W*.88,H*.25);for(let i=0;i<=6;i++)c.addColorStop(i/6,`hsl(${i*52+(move?t*40:0)} 92% 62%)`)}
  lay.fillStyle=c;lay.fillRect(0,0,W,H);
  if(fill===2){lay.globalCompositeOperation='source-atop';lay.fillStyle=C[1];const step=Math.max(4,unit*.052);lay.beginPath();for(let a=-H;a<W;a+=step*2){lay.moveTo(a,H);lay.lineTo(a+H,0);lay.lineTo(a+H+step,0);lay.lineTo(a+step,H);lay.closePath()}lay.fill()}
  lay.globalCompositeOperation='source-over'}
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.drawImage(lay.canvas,0,0);
 for(const u of q)if(u.emoji){set(x,u);x.fillStyle='#fff';x.fillText(u.ch,0,0)}
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
 return{canvas:x.canvas,live,wide:W/H,tall:H,unit,run:P.wide};
}
// a style at random, one that can still be read
function random(o={}){const R=(a,b)=>a+Math.random()*(b-a),any=a=>a[Math.random()*a.length|0],odds=p=>Math.random()<p;
 return first({f:Math.random()*LATIN|0,k:odds(.25)?1:0,p:odds(.25)?R(.02,.14):0,s:odds(.2)?any([-.25,.25]):0,h:odds(.25)?R(.8,1.45):1,m:odds(.08)?R(.4,1):0,i:any([0,1,2,2,3]),on:odds(.45)?1:0,bs:Math.random()*14|0,a:odds(.3)?any([R(.35,.8),R(-.7,-.3)]):0,r:odds(.25)?any([-8,8,-12]):0,v:odds(.15)?R(.4,.9):0,j:odds(.12)?R(.2,.5):0,
  g:any([0,0,0,1,2,3,4,5]),o:odds(.45)?R(.25,.7):0,d:odds(.45)?R(.25,.8):0,e:any([225,270,300,315]),w:odds(.3)?1+Math.random()*6|0:0,x:R(.3,.6),t:R(.7,1.3),...o})}
// the four colors of the letters that go with a design: letters, second, outline, depth. c is sharp-blurred-backdrop-glow
function palette(c){const[a,b,d]=c.split('-').map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)),mix=(x,y,k)=>x.map((v,i)=>v+(y[i]-v)*k),hex=v=>'#'+v.map(n=>Math.round(255*Math.min(1,Math.max(0,n))).toString(16).padStart(2,'0')).join(''),pale=d[0]*.3+d[1]*.59+d[2]*.11>.5;
 return(pale?[a,mix(b,a,.35),mix(d,[1,1,1],.6),b.map(v=>v*.5)]:[a,mix(b,a,.45),d.map(v=>v*.45),d.map(v=>v*.22)]).map(hex)}
window.Type={palette,FACES,LATIN,CASES,FITS,BANNERS,FILLS,MOVES,DIALS,WHOLE,first,read,write,css,load,draw,random,half};
})();
