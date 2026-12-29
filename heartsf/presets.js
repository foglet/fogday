// The presets of fogday.com/heartsf: designs made in /plexus and lettering made in /type.
// A preset can have dates: 'look|2027-02-01|2027-02-14' is there from the first day through the last, by the visitor's own calendar. wand: false leaves the magic wand's looks out.
// presets.json holds the ones every visitor gets. A change is first a draft, kept in this browser only, until it is published to that file
(()=>{
'use strict';
const base=new URL('.',document.currentScript.src).href,KEY='heartsf-presets',EDIT='https://github.com/foglet/fogday/edit/main/heartsf/presets.json',fine=s=>typeof s==='string'&&/^[\w=&.%-]{0,900}(\|(\d{4}-\d\d-\d\d)?\|(\d{4}-\d\d-\d\d)?)?$/.test(s);
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')},look=s=>s.split('|')[0],dates=s=>{const[,a='',b='']=s.split('|');return[a,b]},onNow=s=>{const[a,b]=dates(s),t=today();return(!a||a<=t)&&(!b||t<=b)},dated=(s,a,b)=>look(s)+(a||b?`|${a}|${b}`:'');
const clean=j=>({designs:(Array.isArray(j?.designs)?j.designs:[]).filter(fine).slice(0,99),types:(Array.isArray(j?.types)?j.types:[]).filter(fine).slice(0,99),wand:j?.wand!==false}),text=o=>JSON.stringify(o,null,1)+'\n';
// the banner that words come on until there is one of your own
const STARTERS=['f=9&on=1&bs=1'];
let live=clean(),draft=null,ready=null;
const stored=()=>{try{const j=JSON.parse(localStorage.getItem(KEY)||'null');return j&&clean(j)}catch(e){return null}},keep=o=>{draft=text(o)===text(live)?null:o;try{draft?localStorage.setItem(KEY,JSON.stringify(draft)):localStorage.removeItem(KEY)}catch(e){}};
const load=()=>ready??=fetch(base+'presets.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{live=clean(j);const d=stored();if(d)keep(d)});
const now=()=>draft||live,copy=()=>JSON.parse(JSON.stringify(now()));
window.Presets={load,list:k=>now()[k].filter(onNow).map(look),raw:(k,dated)=>dated?now()[k]:now()[k].map(look),get wand(){return now().wand},get waiting(){return!!draft},
 treatments(){const L=window.Presets.list('types');return L.length?L:STARTERS},
 add(k,s){const o=copy();if(!o[k].some(x=>look(x)===s)){o[k].push(s);keep(o)}},drop(k,s){const o=copy();o[k]=o[k].filter(x=>x!==s);keep(o)},date(k,s,a,b){const o=copy();o[k]=o[k].map(x=>x===s?dated(s,a,b):x);keep(o)},magic(v){const o=copy();o.wand=v;keep(o)},reset(){keep(live)},
 // the same small panel in both generators. current: the preset string of what is on screen, or why it cannot go to heartsf
 panel(box,{kind,current,wear,note,label,drawn}){const draw=()=>{const L=now()[kind],c=current(),on=L.findIndex(s=>look(s)===c.preset),up=L.filter(onNow).length;box.replaceChildren();const el=(t,a,p=box)=>{const e=document.createElement(t);Object.assign(e,a);p.append(e);return e};
   drawn?.();el('p',{className:'say',textContent:(c.why||(L.length?`${up} ${kind==='types'?'type style':'design'}${up===1?'':'s'} on heartsf today${up<L.length?`, ${L.length-up} on other days`:''}${draft?'. Not published yet':''}`:kind==='types'?'heartsf uses one plain ribbon banner until you add your own':'heartsf makes designs at random until you add one. Then only yours show'))+(c.why?'':kind==='types'?'. For now heartsf shows plain type under the heart, so these are kept but not used':'. You add everything you see on the heart')});
   const row=el('div',{className:'mine'});L.forEach((s,i)=>{const b=el('button',{textContent:label?label(look(s)):i+1,onclick(){wear(look(s));draw()}},row);b.setAttribute('aria-label',(kind==='types'?'Type style ':'Design ')+(i+1)+(onNow(s)?'':', not shown today'));b.setAttribute('aria-pressed',i===on);b.classList.toggle('later',!onNow(s))});
   if(on>=0){const w=el('div',{className:'when'}),[a,b]=dates(L[on]);[['From',a],['Until',b]].forEach(([n,v],i)=>{const l=el('label',{textContent:n},w),e=el('input',{type:'date',value:v},l);e.onchange=()=>{const D=[a,b];D[i]=e.value;if(D[0]&&D[1]&&D[0]>D[1]){note('Until is before From');return draw()}window.Presets.date(kind,L[on],...D);draw();box.querySelectorAll('.when input')[i]?.focus()}})}
   if(kind==='designs'){const w=el('button',{className:'switch',textContent:'Magic wand looks',onclick(){window.Presets.magic(!now().wand);draw();box.querySelector('.switch').focus()}});w.setAttribute('role','switch');w.setAttribute('aria-checked',now().wand);el('i',{},w)}
   const go=el('div',{className:'go'});if(!c.why)el('button',{textContent:on<0?'Add to heartsf':'Remove',onclick(){on<0?window.Presets.add(kind,c.preset):window.Presets.drop(kind,L[on]);draw()}},go);
   if(draft){el('a',{textContent:'Publish',href:EDIT,target:'_blank',rel:'noopener',onclick(){navigator.clipboard?.writeText(text(draft)).then(()=>note('Copied. On GitHub: select all, paste, Commit',9000),()=>note('Copying is blocked in this browser',5000))}},go);
    el('button',{textContent:'Undo all',onclick(){window.Presets.reset();draw()}},go)}};
  load().then(draw);return draw}};
})();
