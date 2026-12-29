// The presets of fogday.com/heartsf: designs made in /plexus and lettering made in /type.
// presets.json holds the ones every visitor gets. A change is first a draft, kept in this browser only, until it is published to that file
(()=>{
'use strict';
const base=new URL('.',document.currentScript.src).href,KEY='heartsf-presets',EDIT='https://github.com/foglet/fogday/edit/main/heartsf/presets.json',fine=s=>typeof s==='string'&&/^[\w=&.%-]{0,900}$/.test(s);
const clean=j=>({designs:(Array.isArray(j?.designs)?j.designs:[]).filter(fine).slice(0,99),types:(Array.isArray(j?.types)?j.types:[]).filter(fine).slice(0,99)}),text=o=>JSON.stringify(o,null,1)+'\n';
// type treatments to begin with. They step aside once there are three of your own
const STARTERS=['f=9&d=0.45&o=0.35','f=1&i=2&o=0.3','f=9&on=1&bs=1','f=8&i=1&g=4&o=0.5&w=3&x=0.25','f=2&on=1&bs=4&a=0.6','f=14&i=1&g=2&o=0.4&d=0.3','f=12&i=3','f=4&on=1&bs=2&a=0.6','f=5&g=3&o=0.4','f=11&on=1&bs=7','f=10&i=2&g=1&o=0.3&d=0.4&e=270','f=1&k=1&p=0.04&on=1&bs=10','f=13&b=0.2&a=0.4&d=0.25','f=7&on=1&bs=8&r=-6','f=16&q=1','f=6&on=1&bs=5','f=0&m=1&j=0.3&o=0.5','f=14&on=1&bs=9','f=11&a=0.5&o=0.3&d=0.6&e=250','f=0&b=0.3&on=1&bs=11&a=0.6','f=9&o=0.4&w=1&x=0.4','f=3&on=1&bs=12','f=14&on=1&bs=6'];
let live=clean(),draft=null,ready=null;
const stored=()=>{try{const j=JSON.parse(localStorage.getItem(KEY)||'null');return j&&clean(j)}catch(e){return null}},keep=o=>{draft=text(o)===text(live)?null:o;try{draft?localStorage.setItem(KEY,JSON.stringify(draft)):localStorage.removeItem(KEY)}catch(e){}};
const load=()=>ready??=fetch(base+'presets.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{live=clean(j);const d=stored();if(d)keep(d)});
const now=()=>draft||live,copy=()=>JSON.parse(JSON.stringify(now()));
window.Presets={load,list:k=>now()[k],get waiting(){return!!draft},
 treatments(){const L=now().types;return L.length>2?L:[...L,...STARTERS]},
 add(k,s){const o=copy();if(!o[k].includes(s)){o[k].push(s);keep(o)}},drop(k,s){const o=copy();o[k]=o[k].filter(x=>x!==s);keep(o)},reset(){keep(live)},
 // the same small panel in both generators. current: the preset string of what is on screen, or why it cannot go to heartsf
 panel(box,{kind,current,wear,note,label}){const draw=()=>{const L=now()[kind],c=current(),on=L.indexOf(c.preset);box.replaceChildren();const el=(t,a,p=box)=>{const e=document.createElement(t);Object.assign(e,a);p.append(e);return e};
   el('p',{className:'say',textContent:c.why||(L.length?`${L.length} ${kind==='types'?'type style':'design'}${L.length>1?'s':''} on heartsf${draft?', not published yet':''}`:kind==='types'?`heartsf has ${STARTERS.length} starter styles until you add three`:'heartsf makes designs at random until you add three')});
   const row=el('div',{className:'mine'});L.forEach((s,i)=>{const b=el('button',{textContent:label?label(s):i+1,onclick(){wear(s);draw()}},row);b.setAttribute('aria-label',(kind==='types'?'Type style ':'Design ')+(i+1));b.setAttribute('aria-pressed',i===on)});
   const go=el('div',{className:'go'});if(!c.why)el('button',{textContent:on<0?'Add to heartsf':'Remove',onclick(){on<0?window.Presets.add(kind,c.preset):window.Presets.drop(kind,c.preset);draw()}},go);
   if(draft){el('a',{textContent:'Publish',href:EDIT,target:'_blank',rel:'noopener',onclick(){navigator.clipboard?.writeText(text(draft)).then(()=>note('Copied. On GitHub: select all, paste, Commit',9000),()=>note('Copying is blocked in this browser',5000))}},go);
    el('button',{textContent:'Undo all',onclick(){window.Presets.reset();draw()}},go)}};
  load().then(draw);return draw}};
})();
