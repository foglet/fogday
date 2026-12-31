// "Show more love" in the language the visitor's device is set to. Each is at most 28 letters long, as long as the words under the heart may be.
// The first of the device's languages that is here is taken; without any, it stays English. Chinese is by script: Hant is the traditional one
(()=>{const HELLO={
en:'Show more love',es:'Muestra más amor',fr:'Montrez plus d’amour',de:'Zeig mehr Liebe',it:'Mostra più amore',pt:'Mostre mais amor',nl:'Toon meer liefde',ca:'Mostra més amor',gl:'Mostra máis amor',eu:'Erakutsi maitasun gehiago',
sv:'Visa mer kärlek',da:'Vis mere kærlighed',no:'Vis mer kjærlighet',fi:'Näytä enemmän rakkautta',is:'Sýndu meiri ást',et:'Näita rohkem armastust',lv:'Parādi vairāk mīlestības',lt:'Parodyk daugiau meilės',
pl:'Okaż więcej miłości',cs:'Projevte více lásky',sk:'Prejavte viac lásky',hu:'Mutass több szeretetet',ro:'Arată mai multă iubire',hr:'Pokaži više ljubavi',sr:'Покажи више љубави',sl:'Pokaži več ljubezni',bg:'Покажи повече любов',uk:'Покажи більше любові',ru:'Покажи больше любви',el:'Δείξε περισσότερη αγάπη',tr:'Daha çok sevgi göster',
ar:'أظهر المزيد من الحب',he:'תראו יותר אהבה',fa:'عشق بیشتری نشان بده',ur:'مزید محبت دکھائیں',hi:'और प्यार दिखाओ',mr:'अधिक प्रेम दाखवा',bn:'আরও ভালোবাসা দেখাও',pa:'ਹੋਰ ਪਿਆਰ ਦਿਖਾਓ',gu:'વધુ પ્રેમ બતાવો',ta:'மேலும் அன்பு காட்டுங்கள்',te:'మరింత ప్రేమ చూపండి',
hans:'多一点爱',hant:'多一點愛',ja:'もっと愛を',ko:'더 많은 사랑을',vi:'Hãy yêu thương nhiều hơn',th:'แสดงความรักให้มากขึ้น',id:'Tunjukkan lebih banyak cinta',ms:'Tunjukkan lebih kasih sayang',fil:'Magmahal nang higit pa',sw:'Onyesha upendo zaidi',af:'Wys meer liefde'},
 SAME={nb:'no',nn:'no',bs:'hr',tl:'fil',iw:'he',in:'id'};
const pick=t=>{const p=String(t).toLowerCase().split(/[-_]/),l=p[0];if(l==='zh'||l==='yue')return p.includes('hans')?'hans':p.includes('hant')||l==='yue'||p.some(x=>x==='tw'||x==='hk'||x==='mo')?'hant':'hans';if(l==='sr'&&p.includes('latn'))return'hr';const k=SAME[l]||l;return k!=='hans'&&k!=='hant'&&HELLO[k]?k:''};
for(const t of navigator.languages?.length?navigator.languages:[navigator.language||'en']){const k=pick(t);if(!k)continue;const c=document.getElementById('caption');c.defaultValue=c.value=HELLO[k];c.lang=document.getElementById('words').lang=k==='hans'?'zh-Hans':k==='hant'?'zh-Hant':k;break}
window.HELLOS=HELLO})();
