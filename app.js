'use strict';
const VER='v21 · 1 déc. 2026',KEY='zhcards.v1',GR=['F','E','D','C','B','A'],IV=[.007,1,3,7,14,30],DAY=864e5;
const DRV_URL=''; // Optionnel : colle ici l'URL de ton Google Apps Script (sinon renseigne-la dans Réglages)
const SNAP_KEY='zh.snap',SNAP_CACHE='./_cards_snapshot.json',GH_LIST_CACHE='./_gh_list.json',EX_KEY='zh.ex',EX_CACHE='./_examples.json';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let S=JSON.parse(localStorage.getItem(KEY)||'null')||{c:{},size:50,auto:true};
let cards=[],tab='home',dd='',ddq='',tq='',sess=null,qs='',calM=null,chartN=7,loadErr='',ghErr='';
let snap={gh:[],dr:[],drUrl:''},pendingSnap=null,loading=false;
let exCache={},exBundled={},exPend={},exMiss={},exPool={},exJob=null;
try{
  const rawEx=JSON.parse(localStorage.getItem(EX_KEY)||'{}')||{};
  Object.entries(rawEx).forEach(([k,v])=>{if(v&&v.zh)exCache[k]=v});
}catch(e){exCache={}}
const dk=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
const stt=c=>S.c[c.id]||{l:null,due:0,n:0,tags:[]};
const ens=c=>S.c[c.id]||(S.c[c.id]={l:null,due:0,n:0,tags:[]});
const gl=c=>{const l=stt(c).l;return l==null?'N':GR[l]};
const tg=c=>[...new Set([...c.tags,...(stt(c).tags||[])])];
const pl=(n,w)=>n+' '+w+(n>1?'s':'');
const collate=(x,y)=>x.localeCompare(y,'fr',{numeric:true});
const decksL=()=>[...new Set(cards.map(c=>c.deck))].sort(collate);
const act=()=>{const d=decksL();return (S.fd||[]).filter(x=>d.includes(x))};
const tagsAll=()=>{const a=act();return [...new Set(cards.filter(c=>!a.length||a.includes(c.deck)).flatMap(tg))].sort(collate)};
const actT=()=>{const t=tagsAll();return (S.ft||[]).filter(x=>t.includes(x))};
const visBase=()=>{const a=act(),t=actT();return cards.filter(c=>(!a.length||a.includes(c.deck))&&(!t.length||tg(c).some(x=>t.includes(x))))};
const vis=()=>{const l=S.fl||[],b=visBase();return l.length?b.filter(c=>l.includes(gl(c))):b};
/* menus déroulants à cases à cocher (decks / tags) : plusieurs choix = « ou » */
function rr(){const l=$('#ddl'),s=l?l.scrollTop:0,v=$('#view').scrollTop;render();const n=$('#ddl');if(n)n.scrollTop=s;$('#view').scrollTop=v}
function ddSet(k){dd=dd===k?'':k;ddq='';render()}
function ddItems(){
  const d=dd==='d',list=d?decksL():tagsAll(),cnt={},q=ddq.trim().toLowerCase(),a=act();
  (d?cards:cards.filter(c=>!a.length||a.includes(c.deck))).forEach(c=>(d?[c.deck]:tg(c)).forEach(x=>cnt[x]=(cnt[x]||0)+1));
  return list.map((v,i)=>[v,i,cnt[v]||0]).filter(x=>!q||x[0].toLowerCase().includes(q));
}
function ddList(){
  const sel=dd==='d'?act():actT(),it=ddItems();
  return it.map(([v,i,n])=>`<label class=ck><input type=checkbox ${sel.includes(v)?'checked':''} onchange="ddToggle(${i})"><span>${esc(v)}</span><small>${n}</small></label>`).join('')||'<p class=mu style="padding:8px">Aucun résultat</p>';
}
function ddFill(){$('#ddl').innerHTML=ddList()}
function ddToggle(i){const d=dd==='d',v=(d?decksL():tagsAll())[i],a=d?act():actT(),j=a.indexOf(v);j<0?a.push(v):a.splice(j,1);S[d?'fd':'ft']=a;save();rr()}
function ddAll(on){const d=dd==='d',cur=d?act():actT();S[d?'fd':'ft']=on?[...new Set([...cur,...ddItems().map(x=>x[0])])]:[];save();rr()}
function fsel(){
  const a=act(),t=actT(),sm=(l,one,all,n)=>l.length?(l.length===1?esc(l[0]):l.length+' '+n):all;
  const btn=(k,txt)=>`<button class="ddb${dd===k?' op':''}" onclick="ddSet('${k}')"><span>${txt}</span><i>${dd===k?'▲':'▼'}</i></button>`;
  return `<h3>Filtres</h3><div class=row>${btn('d',sm(a,0,'Tous les decks','decks'))}${btn('t',sm(t,0,'Tous les tags','tags'))}</div>`+(dd?`<div class=ddp><input type=search placeholder="Rechercher…" value="${esc(ddq)}" oninput="ddq=this.value;ddFill()"><div class=dda><button onclick="ddAll(1)">Tout cocher</button><button onclick="ddAll(0)">Tout décocher</button></div><div id=ddl>${ddList()}</div></div>`:'');
}
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
// niveau suivant : r = 0 oublié, 1 difficile, 2 bien, 3 facile (0..5 = F..A)
const nl=(l,r)=>r===0?0:l==null?[0,1,2,4][r]:Math.max(0,Math.min(5,l+[0,-1,1,2][r]));

/* ---------- CSV ---------- */
function parseCSV(t){
  t=t.replace(/^\uFEFF/,'');
  const first=t.split('\n')[0],d=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows=[];let r=[],f='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
    else if(ch==='"')q=true;
    else if(ch===d){r.push(f);f=''}
    else if(ch==='\n'){r.push(f);rows.push(r);r=[];f=''}
    else if(ch!=='\r')f+=ch;
  }
  if(f||r.length){r.push(f);rows.push(r)}
  return rows.filter(r=>r.some(x=>x.trim()));
}
const H={
  hanzi:/^(hanzi|chinese|chinois|caract[eè]re?s?|characters?|word|mot|漢字|汉字|正體中文|繁體中文|中文|字)$|正體中文|繁體中文|\(zh[-_]?tw\)/i,
  pinyin:/^(pinyin|拼音)$|拼音|\(pinyin\)/i,
  zhuyin:/^(zhuyin|bopomofo|注音)$|注音|\(zhuyin\)/i,
  tags:/^(tags?|lesson|le[cç]on|unit|category|cat[eé]gorie|[eé]tiquettes?)$/i,
  meaning:/^(meaning|english|anglais|英文|英語|英语|d[eé]finition|translation|traduction|sens|fran[cç]ais|french|gloss|en)$|英文|英語|\(en\)/i,
  exZh:/^(example|examples?|sentence|exemple|phrase|例句|例句中文|example[_ -]?zh|ex[_ -]?zh)$/i,
  exPy:/^(example[_ -]?pinyin|sentence[_ -]?pinyin|ex[_ -]?pinyin|ex[_ -]?py|例句拼音)$/i,
  exEn:/^(example[_ -]?en|example[_ -]?english|example[_ -]?meaning|example[_ -]?translation|sentence[_ -]?en|ex[_ -]?en|例句英文|例句翻譯)$/i
};
function toCards(rows,deck){
  const h=rows[0].map(x=>String(x??'').trim().toLowerCase()),ix={};let hasH=false;
  for(const k in H){const i=h.findIndex(x=>H[k].test(x));if(i>=0){ix[k]=i;hasH=true}}
  if(!hasH)Object.assign(ix,h.length===3?{hanzi:0,pinyin:1,meaning:2}:{hanzi:0,pinyin:1,zhuyin:2,tags:3,meaning:4});
  if(ix.hanzi==null)ix.hanzi=0;
  const les=/^(lesson|leçon|lecon|unit)$/.test(h[ix.tags]??''),tv=v=>les&&/^\d+$/.test(v)?h[ix.tags]+' '+v:v; // colonne « Lesson » = 9 → tag « lesson 9 »
  const seen={}; // un même mot présent deux fois dans le deck garde une progression séparée (id « …#2 »)
  return (hasH?rows.slice(1):rows).map(r=>{const g=k=>ix[k]==null?'':String(r[ix[k]]??'').trim(),k0=deck+'/'+g('hanzi'),n=seen[k0]=(seen[k0]||0)+1;
    const o={id:n>1?k0+'#'+n:k0,deck,hanzi:g('hanzi'),pinyin:g('pinyin'),zhuyin:g('zhuyin'),meaning:g('meaning'),tags:tv(g('tags')).split(/[;|]/).map(x=>x.trim()).filter(Boolean)};
    if(g('exZh'))o.exZh=g('exZh');
    if(g('exPy'))o.exPy=g('exPy');
    if(g('exEn'))o.exEn=g('exEn');
    return o}).filter(c=>c.hanzi);
}

/* ---------- Génération automatique du Pinyin et du Zhuyin manquants ---------- */
const PY_CDNS=['https://cdn.jsdelivr.net/npm/pinyin-pro@3/dist/index.js','https://unpkg.com/pinyin-pro@3/dist/index.js'];
const CC_CDNS=['https://cdn.jsdelivr.net/npm/opencc-js@1.0.5/dist/umd/full.js','https://unpkg.com/opencc-js@1.0.5/dist/umd/full.js'];
let pyProm=null,ccProm=null,ccT2S=null,ccS2T=null;
function loadScriptOnce(urls,check){
  return (async()=>{
    for(const src of urls){
      const ok=await new Promise(res=>{
        let done=false;const fin=v=>{if(!done){done=true;clearTimeout(tm);res(v)}};
        const tm=setTimeout(()=>fin(false),8000);
        const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';
        s.onload=()=>fin(!!check());
        s.onerror=()=>fin(false);
        document.head.appendChild(s);
      });
      if(ok)return check();
    }
    return null;
  })();
}
function loadPinyinLib(){
  if(window.pinyinPro&&window.pinyinPro.pinyin)return Promise.resolve(window.pinyinPro);
  if(pyProm)return pyProm;
  pyProm=loadScriptOnce(PY_CDNS,()=>window.pinyinPro&&window.pinyinPro.pinyin?window.pinyinPro:null).then(r=>{if(!r)pyProm=null;return r});
  return pyProm;
}
function loadOpenCC(){
  if(ccT2S&&ccS2T)return Promise.resolve({t2s:ccT2S,s2t:ccS2T});
  if(ccProm)return ccProm;
  ccProm=loadScriptOnce(CC_CDNS,()=>window.OpenCC&&window.OpenCC.Converter?window.OpenCC:null).then(lib=>{
    if(!lib){ccProm=null;return null}
    try{
      ccT2S=lib.Converter({from:'tw',to:'cn'});
      ccS2T=lib.Converter({from:'cn',to:'tw'});
      return {t2s:ccT2S,s2t:ccS2T};
    }catch(e){ccProm=null;return null}
  });
  return ccProm;
}
// Quelques prononciations usuelles de Taïwan (國語) différentes du mandarin continental
const TW_OV={'垃圾':'lè sè','法國':'fà guó','星期':'xīng qí','星期一':'xīng qí yī','星期二':'xīng qí èr','星期三':'xīng qí sān','星期四':'xīng qí sì','星期五':'xīng qí wǔ','星期六':'xīng qí liù','星期日':'xīng qí rì','星期天':'xīng qí tiān','企業':'qì yè','危險':'wéi xiǎn','品質':'pǐn zhí','高麗菜':'gāo lì cài','俄羅斯':'è luó sī','微風':'wéi fēng','微笑':'wéi xiào','微波爐':'wéi bō lú','綜合':'zòng hé','期盼':'qí pàn','期待':'qí dài','期間':'qí jiān','期末':'qí mò','假期':'jià qí','日期':'rì qí'};
const Z_TM={'ā':['a',1],'á':['a',2],'ǎ':['a',3],'à':['a',4],'ē':['e',1],'é':['e',2],'ě':['e',3],'è':['e',4],'ī':['i',1],'í':['i',2],'ǐ':['i',3],'ì':['i',4],'ō':['o',1],'ó':['o',2],'ǒ':['o',3],'ò':['o',4],'ū':['u',1],'ú':['u',2],'ǔ':['u',3],'ù':['u',4],'ǖ':['ü',1],'ǘ':['ü',2],'ǚ':['ü',3],'ǜ':['ü',4],'ń':['n',2],'ň':['n',3],'ǹ':['n',4],'ḿ':['m',2],'ê':['ê',0]};
const Z_IN={zh:'ㄓ',ch:'ㄔ',sh:'ㄕ',b:'ㄅ',p:'ㄆ',m:'ㄇ',f:'ㄈ',d:'ㄉ',t:'ㄊ',n:'ㄋ',l:'ㄌ',g:'ㄍ',k:'ㄎ',h:'ㄏ',j:'ㄐ',q:'ㄑ',x:'ㄒ',r:'ㄖ',z:'ㄗ',c:'ㄘ',s:'ㄙ'};
const Z_FI={a:'ㄚ',o:'ㄛ',e:'ㄜ',ê:'ㄝ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',er:'ㄦ',i:'ㄧ',ia:'ㄧㄚ',io:'ㄧㄛ',ie:'ㄧㄝ',iai:'ㄧㄞ',iao:'ㄧㄠ',iu:'ㄧㄡ',iou:'ㄧㄡ',ian:'ㄧㄢ',in:'ㄧㄣ',iang:'ㄧㄤ',ing:'ㄧㄥ',iong:'ㄩㄥ',u:'ㄨ',ua:'ㄨㄚ',uo:'ㄨㄛ',uai:'ㄨㄞ',ui:'ㄨㄟ',uei:'ㄨㄟ',uan:'ㄨㄢ',un:'ㄨㄣ',uen:'ㄨㄣ',uang:'ㄨㄤ',ueng:'ㄨㄥ',ong:'ㄨㄥ',ü:'ㄩ',üe:'ㄩㄝ',üan:'ㄩㄢ',ün:'ㄩㄣ'};
const Z_ZR={yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yai:'ㄧㄞ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',yong:'ㄩㄥ',yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ',wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ',zhi:'ㄓ',chi:'ㄔ',shi:'ㄕ',ri:'ㄖ',zi:'ㄗ',ci:'ㄘ',si:'ㄙ',hm:'ㄏㄇ',hng:'ㄏㄥ',m:'ㄇ',n:'ㄣ',ng:'ㄥ'};
const Z_TN=['','','ˊ','ˇ','ˋ'];
function stripTone(raw){
  let s=raw.normalize('NFC').toLowerCase().replace(/u:/g,'ü').replace(/v/g,'ü'),t=0;
  const m=s.match(/^(.+?)([1-5])$/);if(m){s=m[1];t=m[2]==='5'?0:+m[2]}
  let b='';for(const ch of s){const x=Z_TM[ch];if(x){b+=x[0];if(x[1])t=x[1]}else b+=ch}
  return [b,t];
}
function baseToZy(b){
  if(Z_ZR[b])return Z_ZR[b];
  if(Z_FI[b])return Z_FI[b];
  for(const ln of [2,1]){
    if(b.length>ln&&Z_IN[b.slice(0,ln)]){
      const ini=b.slice(0,ln);let fin=b.slice(ln);
      if((ini==='j'||ini==='q'||ini==='x')&&fin[0]==='u')fin='ü'+fin.slice(1);
      if(Z_FI[fin])return Z_IN[ini]+Z_FI[fin];
    }
  }
  return null;
}
function sylToZy(raw){
  const [b,t]=stripTone(raw);if(!b)return '';
  let er='',zy=baseToZy(b);
  if(!zy&&b.length>1&&b.endsWith('r')&&b!=='er'){zy=baseToZy(b.slice(0,-1));if(zy)er='ㄦ'}
  if(!zy)return null;
  return (t===0?'˙'+zy:zy+Z_TN[t])+er;
}
function segPyToZy(tk){
  if(/^[A-Z]+$/.test(tk))return tk;
  const w=sylToZy(tk);if(w!=null)return w;
  const parts=tk.split(/['’]/).filter(Boolean),res=[];
  for(const p of parts){
    const n=p.length,dp=Array(n+1).fill(null);dp[0]=[];
    for(let i=0;i<n;i++){
      if(!dp[i])continue;
      for(let j=Math.min(n,i+8);j>i;j--){
        const z=sylToZy(p.slice(i,j));
        if(z!=null){const cand=[...dp[i],z];if(!dp[j]||cand.length<dp[j].length)dp[j]=cand}
      }
    }
    if(dp[n])res.push(...dp[n]);else return tk;
  }
  return res.join(' ');
}
function pyToZy(py){
  if(!py)return '';
  return py.normalize('NFC').replace(/[\p{Script=Latin}'’][\p{Script=Latin}'’1-5]*/gu,segPyToZy).trim();
}
function markNumPy(py){
  return py.replace(/\b([a-züv:]+)([1-5])\b/gi,(m,w,d)=>{
    let s=w.toLowerCase().replace(/u:/g,'ü').replace(/v/g,'ü'),t=+d;
    if(t===5)return s;
    const ix=s.includes('a')?s.indexOf('a'):s.includes('e')?s.indexOf('e'):s.includes('ou')?s.indexOf('o'):Math.max(s.lastIndexOf('o'),s.lastIndexOf('i'),s.lastIndexOf('u'),s.lastIndexOf('ü'));
    return ix<0?m:s.slice(0,ix)+TW[s[ix]][t-1]+s.slice(ix+1);
  });
}
function zhToPy(txt,lib){
  if(!txt||!lib)return '';
  const k=txt.trim();
  if(TW_OV[k])return TW_OV[k];
  try{
    const arr=lib.pinyin(k,{type:'array',toneType:'symbol',nonZh:'consecutive'});
    return arr.map(x=>x.trim()).filter(Boolean).join(' ')
      .replace(/\s+([,.;:!?。，、；：！？)\]】）」』…])/g,'$1')
      .replace(/([(\[【（「『])\s+/g,'$1');
  }catch(e){return ''}
}
async function enrichReadings(list){
  const needPy=list.some(c=>(!c.pinyin&&han(c.hanzi).length)||(c.exZh&&!c.exPy&&han(c.exZh).length));
  const lib=needPy?await loadPinyinLib():null;
  for(const c of list){
    if(c.pinyin&&/[a-züv][1-5]\b/i.test(c.pinyin)&&!hasT(c))c.pinyin=markNumPy(c.pinyin);
    if(!c.pinyin&&lib&&han(c.hanzi).length)c.pinyin=zhToPy(c.hanzi,lib);
    if(!c.zhuyin&&c.pinyin)c.zhuyin=pyToZy(c.pinyin);
    if(c.exZh&&!c.exPy&&lib&&han(c.exZh).length)c.exPy=zhToPy(c.exZh,lib);
  }
}

/* ---------- Phrases d'exemple (100 % hors ligne : decks/examples.json + cache permanent + pré-téléchargement) ---------- */
const exOn=()=>S.ex!==false;
const exKey=c=>c.hanzi.trim();
function normExObj(v){
  if(!v||!v.zh)return null;
  const o={zh:String(v.zh).trim(),py:String(v.py||'').trim(),en:String(v.en||'').trim()};
  if(v.src)o.src=v.src;
  return o.zh?o:null;
}
async function loadExCache(){
  try{
    const c=await caches.open('hanzi-data'),m=await c.match(EX_CACHE);
    if(m){
      const d=await m.json();
      if(d&&typeof d==='object')Object.entries(d).forEach(([k,v])=>{const o=normExObj(v);if(o&&!exCache[k])exCache[k]=o});
    }
  }catch(e){}
  // Charge aussi le fichier optionnel decks/examples.json hébergé sur le dépôt GitHub (et mis en cache hors ligne par sw.js)
  try{
    const r=await fetchT('decks/examples.json',{cache:'no-cache'},6000);
    if(r.ok){
      const d=await r.json();
      if(d&&typeof d==='object'){
        const b={};
        Object.entries(d).forEach(([k,v])=>{const o=normExObj(v);if(o)b[k.trim()]=o});
        exBundled=b;
      }
    }
  }catch(e){}
}
async function saveExCache(){
  const clean={};
  Object.entries(exCache).forEach(([k,v])=>{const o=normExObj(v);if(o)clean[k]=o});
  exCache=clean;
  const txt=JSON.stringify(clean);
  try{const c=await caches.open('hanzi-data');await c.put(EX_CACHE,new Response(txt,{headers:{'Content-Type':'application/json'}}))}catch(e){}
  try{localStorage.setItem(EX_KEY,txt)}catch(e){}
}
function getEx(c){
  if(!c)return null;
  if(c.exZh)return {zh:c.exZh,py:c.exPy||'',en:c.exEn||'',src:'deck'};
  const k=exKey(c);
  return exCache[k]||exBundled[k]||null;
}
function exStats(){
  const seen=new Map();
  cards.forEach(c=>{const k=exKey(c);if(k&&han(k).length&&!seen.has(k))seen.set(k,c)});
  let have=0,miss=[];
  seen.forEach(c=>{if(getEx(c))have++;else miss.push(c)});
  return {total:seen.size,have,miss};
}
function exParts(hz){
  const main=hz.replace(/[（(][^）)]*[）)]/g,'').split(/[/／、,;；]/)[0].trim()||hz.trim();
  const pts=main.split(/[…~～—\-\s]+|\.{2,}/).map(x=>x.trim()).filter(x=>han(x).length);
  return pts.length?pts:[main];
}
function highlightWord(sent,hz){
  const pts=exParts(hz).filter(Boolean).sort((a,b)=>b.length-a.length);
  if(!pts.length)return esc(sent);
  const rx=new RegExp('('+pts.map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g');
  return sent.split(rx).map((seg,i)=>i%2===1?`<mark>${esc(seg)}</mark>`:esc(seg)).join('');
}
async function fetchGeminiEx(c,avoidZh){
  const gk=(S.gkey||'').trim();if(!gk)return null;
  const w=exParts(c.hanzi).join('…');
  const prompt=`Write ONE very simple, short everyday example sentence (5 to 14 characters) in Traditional Chinese (Taiwan usage, 正體中文) using the word "${w}"${c.meaning?` (English meaning: ${c.meaning})`:''}.${avoidZh?` Use a DIFFERENT sentence from: "${avoidZh}".`:''} Reply ONLY with valid JSON: {"zh":"...","py":"...","en":"..."} where "zh" is the Traditional Chinese sentence, "py" is tone-marked Pinyin with spaces, and "en" is a clear English translation.`;
  const r=await fetchT(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(gk)}`,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',temperature:.8}})
  },12000);
  if(!r.ok){const e=new Error('Gemini HTTP '+r.status);e.status=r.status;throw e}
  const j=await r.json();
  const txt=j?.candidates?.[0]?.content?.parts?.[0]?.text||'';
  const m=txt.match(/\{[\s\S]*\}/);if(!m)return null;
  const o=JSON.parse(m[0]);
  if(!o.zh||!o.en)return null;
  let py=(o.py||'').trim();
  if(!py){const lib=await loadPinyinLib();py=zhToPy(o.zh,lib)}
  return {zh:String(o.zh).trim(),py,en:String(o.en).trim(),src:'gemini'};
}
function extractTatoeba(j,parts,convS2T){
  const arr=Array.isArray(j?.data)?j.data:Array.isArray(j?.results)?j.results:[];
  const out=[],seen=new Set();
  for(const s of arr){
    let zh=String(s?.text||'').trim();
    if(!zh||!parts.every(p=>zh.includes(p)))continue;
    const rawTr=Array.isArray(s.translations)?s.translations.flat(2):[];
    const enObj=rawTr.find(t=>t&&t.text&&(!t.lang||t.lang==='eng'));
    if(!enObj)continue;
    if(convS2T&&s.script!=='Hant'){try{zh=convS2T(zh)}catch(e){}}
    if(seen.has(zh))continue;
    seen.add(zh);
    out.push({zh,en:String(enObj.text).trim(),hant:s.script==='Hant'?1:0});
  }
  out.sort((a,b)=>(b.hant-a.hant)||Math.abs(a.zh.length-10)-Math.abs(b.zh.length-10));
  return out.slice(0,8);
}
async function fetchTatoebaEx(c,cycle){
  const k=exKey(c),pts=exParts(c.hanzi);
  if(!pts.length||!han(pts.join('')).length)return null;
  let pool=exPool[k];
  if(!pool){
    const q=pts.join(' ');
    let list=[];
    // 1. D'abord les phrases directement en chinois traditionnel
    try{
      const r=await fetchT(`https://api.tatoeba.org/unstable/sentences?lang=cmn&script=Hant&q=${encodeURIComponent(q)}&trans:lang=eng&showtrans:lang=eng&sort=words&limit=10`,{},8000);
      if(r.ok)list=extractTatoeba(await r.json(),pts,null);
    }catch(e){}
    // 2. Sinon recherche en chinois simplifié (corpus beaucoup plus vaste) + conversion automatique vers le chinois traditionnel de Taïwan
    if(!list.length){
      const cc=await loadOpenCC();
      const sPts=cc?pts.map(p=>cc.t2s(p)):pts;
      const qS=sPts.join(' ');
      try{
        const r=await fetchT(`https://api.tatoeba.org/unstable/sentences?lang=cmn&q=${encodeURIComponent(qS)}&trans:lang=eng&showtrans:lang=eng&sort=words&limit=10`,{},8000);
        if(r.ok)list=extractTatoeba(await r.json(),sPts,cc?cc.s2t:null);
      }catch(e){}
    }
    pool=exPool[k]={list,i:0};
  }
  if(!pool.list.length)return null;
  if(cycle)pool.i=(pool.i+1)%pool.list.length;
  const item=pool.list[pool.i];
  const lib=await loadPinyinLib();
  const py=zhToPy(item.zh,lib);
  return {zh:item.zh,py,en:item.en,src:'tatoeba'};
}
async function ensureEx(c,force){
  if(!exOn()||!c||c.exZh)return;
  const k=exKey(c);
  if(!force&&(getEx(c)||exMiss[k]))return;
  if(!navigator.onLine)return;
  if(exPend[k])return;
  exPend[k]=true;
  if(sess&&sess.flip&&sess.q[0]&&exKey(sess.q[0])===k)updateExBox(c);
  try{
    let ex=null;
    const prev=getEx(c)?.zh||'';
    if((S.gkey||'').trim()){
      try{ex=await fetchGeminiEx(c,force?prev:'')}catch(e){}
    }
    if(!ex)ex=await fetchTatoebaEx(c,!!force);
    if(ex){
      delete exMiss[k];
      exCache[k]=ex;
      saveExCache();
    }else if(!getEx(c)){
      exMiss[k]=true; // en mémoire uniquement, jamais figé hors ligne
    }
  }finally{
    delete exPend[k];
    if(sess&&sess.flip&&sess.q[0]&&exKey(sess.q[0])===k)updateExBox(c);
  }
}
function exHtml(c){
  if(!exOn())return '';
  const k=exKey(c),ex=getEx(c),ld=!!exPend[k],i=cards.indexOf(c);
  if(ld)return `<div class=exb id=exb><div class=exh><span>EXEMPLE</span></div><p class=mu style="margin:4px 0">Recherche d'un exemple…</p></div>`;
  if(ex&&ex.zh){
    return `<div class=exb id=exb><div class=exh><span>EXEMPLE</span><div class=exa><button onclick="speakEx(${i})" title="Écouter la phrase">🔊</button>${c.exZh?'':`<button onclick="editEx(${i})" title="Modifier l'exemple">✎</button><button onclick="refreshEx(${i})" title="Autre exemple">↻</button>`}</div></div><div class=exz>${highlightWord(ex.zh,c.hanzi)}</div>${ex.py?`<div class=exp>${esc(ex.py)}</div>`:''}${ex.en?`<div class=exe>${esc(ex.en)}</div>`:''}</div>`;
  }
  const msg=!navigator.onLine?'Non téléchargé (hors ligne)':'Aucun exemple enregistré';
  return `<div class=exb id=exb><div class=exh><span>EXEMPLE</span><div class=exa><button onclick="editEx(${i})" title="Ajouter un exemple">✎</button>${navigator.onLine?`<button onclick="refreshEx(${i})" title="Rechercher">↻</button>`:''}</div></div><p class=mu style="margin:2px 0;font-size:13px">${msg}</p></div>`;
}
function updateExBox(c){
  const el=$('#exb');if(!el)return;
  const tmp=document.createElement('div');tmp.innerHTML=exHtml(c);
  if(tmp.firstElementChild)el.replaceWith(tmp.firstElementChild);
}
function speakEx(i){const c=cards[i];if(!c)return;const ex=getEx(c);if(ex&&ex.zh)speakTxt(ex.zh)}
function refreshEx(i){
  const c=cards[i];if(!c||c.exZh)return;
  const k=exKey(c);
  delete exMiss[k];
  if(!getEx(c))delete exPool[k];
  ensureEx(c,true);
}
async function editEx(i){
  const c=cards[i];if(!c)return;
  const cur=getEx(c)||{zh:'',py:'',en:''};
  const zh=prompt(`Phrase d'exemple en chinois pour « ${c.hanzi} »\n(laisse vide pour annuler)`,cur.zh||'');
  if(zh===null||!zh.trim())return;
  const en=prompt('Traduction anglaise de la phrase',cur.en||'');
  if(en===null)return;
  const lib=await loadPinyinLib();
  const py=zhToPy(zh.trim(),lib)||cur.py||'';
  const k=exKey(c);
  delete exMiss[k];
  exCache[k]={zh:zh.trim(),py,en:en.trim(),src:'manual'};
  await saveExCache();
  updateExBox(c);
}
function updateExJobUI(){
  const btn=$('#exdlb'),st=$('#exst');
  const s=exStats();
  if(st)st.textContent=`${s.have}/${s.total} mots enregistrés hors ligne`;
  if(!btn)return;
  if(exJob){
    btn.textContent=`⏹ Arrêter (${exJob.done}/${exJob.total} · +${exJob.found} trouvés)`;
  }else{
    btn.textContent=s.miss.length?`⬇ Télécharger les exemples hors ligne (${s.miss.length} manquants)`:'✓ Tous les exemples sont enregistrés hors ligne';
  }
}
async function toggleDlEx(){
  if(exJob){exJob.stop=true;return}
  if(!navigator.onLine){alert('Connecte-toi à Internet pour télécharger les exemples hors ligne.');return}
  const s=exStats();
  if(!s.miss.length)return;
  exJob={done:0,total:s.miss.length,found:0,stop:false,noGem:false};
  updateExJobUI();
  await Promise.all([loadPinyinLib(),loadOpenCC()]);
  const hasGk=!!(S.gkey||'').trim();
  for(const c of s.miss){
    if(exJob.stop)break;
    const k=exKey(c);
    let ex=null,usedGem=false;
    if(hasGk&&!exJob.noGem){
      try{ex=await fetchGeminiEx(c,'');usedGem=!!ex}
      catch(e){if(e&&e.status===429)exJob.noGem=true}
    }
    if(!ex)ex=await fetchTatoebaEx(c,false);
    if(ex){
      delete exMiss[k];
      exCache[k]=ex;
      exJob.found++;
      if(exJob.found%5===0)await saveExCache();
    }
    exJob.done++;
    updateExJobUI();
    if(!exJob.stop&&exJob.done<exJob.total)await new Promise(r=>setTimeout(r,usedGem?1200:280));
  }
  await saveExCache();
  exJob=null;
  if(tab==='settings'&&!sess&&!W&&!Q&&!M)setV();
  else updateExJobUI();
}
function expEx(){
  const all={...exBundled,...exCache};
  const out={};
  Object.keys(all).sort(collate).forEach(k=>{const o=normExObj(all[k]);if(o)out[k]={zh:o.zh,py:o.py,en:o.en}});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));
  a.download='examples.json';a.click();
}
async function impEx(f){
  if(!f)return;
  try{
    const o=JSON.parse(await f.text());
    if(!o||typeof o!=='object'||Array.isArray(o))throw 0;
    let n=0;
    Object.entries(o).forEach(([k,v])=>{const e=normExObj(v);if(e){exCache[k.trim()]=e;delete exMiss[k.trim()];n++}});
    await saveExCache();
    render();
    alert(pl(n,'exemple')+' importé'+(n>1?'s':'')+' hors ligne.');
  }catch(e){alert('Fichier examples.json invalide')}
}

/* ---------- Persistance locale des decks (ouverture instantanée + résilience hors ligne) ---------- */
const drvUrl=()=>((S.drv??DRV_URL)||'').trim();
const cleanCard=c=>{
  const o={id:c.id,deck:c.deck,hanzi:c.hanzi,pinyin:c.pinyin||'',zhuyin:c.zhuyin||'',meaning:c.meaning||'',tags:Array.isArray(c.tags)?c.tags:[]};
  if(c.exZh)o.exZh=c.exZh;if(c.exPy)o.exPy=c.exPy;if(c.exEn)o.exEn=c.exEn;
  return o;
};
const snapSig=sn=>JSON.stringify([sn.drUrl,sn.gh.map(cleanCard),sn.dr.map(cleanCard)]);
function applySnap(sn){
  if(sn)snap=sn;
  cards=[...snap.gh,...snap.dr].map(cleanCard);
  cards.forEach((c,i)=>c.i=i);
}
function flushPending(){if(pendingSnap&&!sess&&!W&&!Q&&!M){applySnap(pendingSnap);pendingSnap=null}}
function hydrateSync(){
  try{
    const raw=JSON.parse(localStorage.getItem(SNAP_KEY)||'null');
    if(raw&&(Array.isArray(raw.gh)||Array.isArray(raw.dr))){
      const u=drvUrl();
      applySnap({gh:raw.gh||[],dr:u&&raw.drUrl===u?(raw.dr||[]):[],drUrl:u});
      return cards.length>0;
    }
  }catch(e){}
  return false;
}
async function hydrateAsync(){
  const u=drvUrl();
  try{
    const c=await caches.open('hanzi-data'),m=await c.match(SNAP_CACHE);
    if(m){
      const raw=await m.json();
      if(raw&&(Array.isArray(raw.gh)||Array.isArray(raw.dr))){
        applySnap({gh:raw.gh||[],dr:u&&raw.drUrl===u?(raw.dr||[]):[],drUrl:u});
        if(cards.length)return true;
      }
    }
  }catch(e){}
  if(u){
    let data=null;
    try{const c=await caches.open('hanzi-data'),m=await c.match('./_drive_decks.json');if(m)data=await m.json()}catch(e){}
    if(!data)try{data=JSON.parse(localStorage.getItem('zh.drv_cache')||'null')}catch(e){}
    if(data&&Array.isArray(data.decks)){
      const dr=data.decks.flatMap(d=>{const rows=Array.isArray(d.rows)?d.rows:(d.csv?parseCSV(d.csv):[]);return rows.length?toCards(rows,d.name||'Google Sheet'):[]});
      if(dr.length){await enrichReadings(dr);applySnap({gh:snap.gh,dr,drUrl:u});return true}
    }
  }
  return false;
}
async function saveSnap(sn){
  const payload={gh:sn.gh.map(cleanCard),dr:sn.dr.map(cleanCard),drUrl:sn.drUrl||''};
  const txt=JSON.stringify(payload);
  try{localStorage.setItem(SNAP_KEY,txt)}catch(e){}
  try{const c=await caches.open('hanzi-data');await c.put(SNAP_CACHE,new Response(txt,{headers:{'Content-Type':'application/json'}}))}catch(e){}
}

/* ---------- Chargement des decks (GitHub decks/ + Google Drive via Apps Script) ---------- */
async function fetchT(u,opt={},ms=15000){
  const ac=typeof AbortController!=='undefined'?new AbortController():null;
  const tm=ac?setTimeout(()=>ac.abort(),ms):null;
  try{return await fetch(u,ac?{...opt,signal:ac.signal}:opt)}
  finally{if(tm)clearTimeout(tm)}
}
async function loadDrive(u,prevDr){
  let data=null,lastErr=null;
  const sep=u.includes('?')?'&':'?';
  for(let attempt=0;attempt<2;attempt++){
    try{
      const r=await fetchT(u+sep+'t='+Date.now(),{redirect:'follow'},15000);
      if(!r.ok){const err=new Error('HTTP '+r.status);err.fatal=r.status>=400&&r.status<500;throw err}
      const j=await r.json();
      if(j&&j.error){const err=new Error(j.error);err.fatal=true;throw err}
      if(!j||!Array.isArray(j.decks)){const err=new Error('Format JSON invalide');err.fatal=true;throw err}
      data=j;break;
    }catch(e){
      lastErr=e;
      if(e&&e.fatal)break;
      if(attempt===0)await new Promise(r=>setTimeout(r,1200));
    }
  }
  if(data){
    try{const c=await caches.open('hanzi-data');await c.put('./_drive_decks.json',new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}))}catch(e){}
    try{localStorage.setItem('zh.drv_cache',JSON.stringify(data))}catch(e){}
    const list=data.decks.flatMap(d=>{
      const rows=Array.isArray(d.rows)?d.rows:(d.csv?parseCSV(d.csv):[]);
      return rows.length?toCards(rows,d.name||'Google Sheet'):[];
    });
    return {ok:true,cards:list};
  }
  loadErr='Google Drive inaccessible ('+(lastErr&&lastErr.message?lastErr.message:'hors ligne')+') — copie hors ligne utilisée si disponible.';
  if(prevDr&&prevDr.length)return {ok:false,cards:prevDr};
  try{const c=await caches.open('hanzi-data'),m=await c.match('./_drive_decks.json');if(m)data=await m.json()}catch(e){}
  if(!data)try{data=JSON.parse(localStorage.getItem('zh.drv_cache')||'null')}catch(e){}
  if(data&&Array.isArray(data.decks)){
    const list=data.decks.flatMap(d=>{
      const rows=Array.isArray(d.rows)?d.rows:(d.csv?parseCSV(d.csv):[]);
      return rows.length?toCards(rows,d.name||'Google Sheet'):[];
    });
    return {ok:false,cards:list};
  }
  return {ok:false,cards:[]};
}
async function cachedDeckNames(){
  const set=new Set();
  try{const a=JSON.parse(localStorage.getItem('zh.decks')||'[]');if(Array.isArray(a))a.forEach(x=>set.add(String(x)))}catch(e){}
  try{
    const c=await caches.open('hanzi-data');
    const m=await c.match(GH_LIST_CACHE);
    if(m){const a=await m.json();if(Array.isArray(a))a.forEach(x=>set.add(String(x)))}
    const ks=await c.keys();
    ks.forEach(req=>{const m2=new URL(req.url).pathname.match(/\/decks\/([^/?#]+\.csv)$/i);if(m2)set.add(decodeURIComponent(m2[1]))});
  }catch(e){}
  return [...set].filter(n=>/\.csv$/i.test(n));
}
async function deckList(prevNames,forceApi){
  let apiList=null,apiErr='',idxList=[];
  const m=location.hostname.match(/^(.+)\.github\.io$/),p=location.pathname.split('/')[1],repo=p&&!p.includes('.')?p:location.hostname;
  const lastTs=Number(localStorage.getItem('zh.gh_ts')||0);
  const skipApi=!forceApi&&prevNames.length>0&&(Date.now()-lastTs)<15*60*1000;
  try{
    const r=await fetchT('decks/index.json',{cache:'no-cache'},6000);
    if(r.ok){const j=await r.json();if(Array.isArray(j))idxList=j.filter(n=>/\.csv$/i.test(String(n)))}
  }catch(e){}
  if(m&&!skipApi){
    try{
      const r=await fetchT(`https://api.github.com/repos/${m[1]}/${repo}/contents/decks`,{},8000);
      if(r.ok){
        const j=await r.json();
        if(Array.isArray(j))apiList=j.map(x=>x.name).filter(n=>/\.csv$/i.test(n));
      }else{
        apiErr=r.status===403?'limite API GitHub atteinte (HTTP 403)':'HTTP '+r.status;
      }
    }catch(e){apiErr=e&&e.message?e.message:'réseau indisponible'}
  }
  if(apiList){
    const merged=[...new Set([...apiList,...idxList])];
    try{localStorage.setItem('zh.decks',JSON.stringify(merged));localStorage.setItem('zh.gh_ts',String(Date.now()))}catch(e){}
    try{const c=await caches.open('hanzi-data');await c.put(GH_LIST_CACHE,new Response(JSON.stringify(merged),{headers:{'Content-Type':'application/json'}}))}catch(e){}
    return {names:merged,src:'api',err:''};
  }
  const mem=await cachedDeckNames();
  const merged=[...new Set([...idxList,...mem,...prevNames])].filter(n=>/\.csv$/i.test(n));
  if(merged.length)try{localStorage.setItem('zh.decks',JSON.stringify(merged))}catch(e){}
  return {names:merged,src:idxList.length?'index':'cache',err:apiErr};
}
async function loadGithub(prevGh,forceApi){
  const byDeck={};
  (prevGh||[]).forEach(c=>(byDeck[c.deck]||(byDeck[c.deck]=[])).push(c));
  const prevNames=Object.keys(byDeck).map(d=>d+'.csv');
  const {names,src,err}=await deckList(prevNames,forceApi);
  if(err){
    ghErr='GitHub ('+err+')'+(names.length?' — '+pl(names.length,'deck')+' chargé'+(names.length>1?'s':'')+' via index/cache.':' — liste tes fichiers .csv dans decks/index.json pour éviter la limite API GitHub.');
  }
  if(!names.length)return src==='api'?[]:(prevGh||[]);
  const res=await Promise.all(names.map(async n=>{
    const dn=n.replace(/\.csv$/i,'');
    try{
      const r=await fetchT('decks/'+encodeURIComponent(n),{cache:'no-cache'},10000);
      if(!r.ok)return byDeck[dn]||[];
      const rows=parseCSV(await r.text());
      return rows.length?toCards(rows,dn):(byDeck[dn]||[]);
    }catch(e){return byDeck[dn]||[]}
  }));
  const flat=res.flat();
  if(!flat.length&&!ghErr&&err)ghErr='GitHub : '+err;
  return flat.length?flat:(prevGh||[]);
}
async function load(bg){
  if(loading&&bg)return;
  loading=true;
  try{
    loadErr='';ghErr='';
    const u=drvUrl(),prevGh=snap.gh||[],prevDr=u&&snap.drUrl===u?(snap.dr||[]):[];
    const [gh,drRes]=await Promise.all([
      loadGithub(prevGh,!bg),
      u?loadDrive(u,prevDr):Promise.resolve({ok:true,cards:[]}),
      loadExCache()
    ]);
    const dr=drRes.cards||[];
    await enrichReadings(gh);
    await enrichReadings(dr);
    const nextSnap={gh,dr,drUrl:u};
    const changed=snapSig(nextSnap)!==snapSig(snap);
    await saveSnap(nextSnap);
    const busy=!!(sess||W||Q||M||(bg&&(dd||document.activeElement?.tagName==='INPUT')));
    if(busy){if(changed)pendingSnap=nextSnap}
    else{
      applySnap(nextSnap);
      pendingSnap=null;
      if(!bg||changed||tab==='settings')render();
    }
  }catch(e){
    if(!cards.length)render();
  }finally{loading=false}
}

/* ---------- Audio (voix mandarin de l'appareil) ---------- */
function speakTxt(txt){
  const s=window.speechSynthesis;if(!s||!txt)return;s.cancel();
  const u=new SpeechSynthesisUtterance(txt);u.lang='zh-TW';u.rate=.82;
  const v=s.getVoices().find(v=>/zh[-_]TW/i.test(v.lang));if(v)u.voice=v;s.speak(u);
}
function speak(i){if(cards[i])speakTxt(cards[i].hanzi)}

/* ---------- Tags ---------- */
function tagIdx(i){
  const c=cards[i],s=ens(c);
  const v=prompt('Tags ajoutés (séparés par des virgules)\nTags du CSV : '+(c.tags.join(', ')||'aucun'),(s.tags||[]).join(', '));
  if(v===null)return;
  s.tags=[...new Set(v.split(/[,;]/).map(x=>x.trim()).filter(Boolean))];save();render();
}

/* ---------- Session ---------- */
function pick(n){
  const v=vis(),now=Date.now();
  const due=v.filter(c=>{const s=stt(c);return s.l!=null&&s.due<=now}).sort((a,b)=>stt(a).l-stt(b).l||stt(a).due-stt(b).due);
  const nw=shuf(v.filter(c=>stt(c).l==null));
  const rest=v.filter(c=>{const s=stt(c);return s.l!=null&&s.due>now}).sort((a,b)=>stt(a).due-stt(b).due);
  const all=[...due,...nw,...rest];return shuf(n?all.slice(0,n):all);
}
function start(){
  const m=S.sm||'std',q=pick(m==='win'?(S.wz||0):S.size);if(!q.length)return;dd='';
  sess={q,total:q.length,done:0,fail:0,flip:false,rq:new Set(),t0:Date.now(),mode:m};render();
}
function quit(){sess=null;flushPending();render()}
function flip(){sess.flip=true;if(S.auto)speak(cards.indexOf(sess.q[0]));review(1)}
function rate(r){
  const c=sess.q.shift(),s=ens(c);
  s.l=nl(s.l,r);s.due=Date.now()+IV[s.l]*DAY;s.n++;
  const now=Date.now(),h=S.h||(S.h={}),e=h[dk(now)]||(h[dk(now)]={n:0,a:[0,0,0,0],ms:0});
  e.n++;e.a[r]++;e.ms+=Math.min(now-sess.t0,6e4);sess.t0=now;save();
  if(sess.mode==='win'){ // jusqu'à réussite : une carte ratée revient (4 à 6 cartes plus loin) et ne fait pas avancer le compteur
    if(r===0){sess.fail++;sess.q.splice(Math.min(sess.q.length,4+(Math.random()*3|0)),0,c)}else sess.done++;
  }else{ // standard : chaque réponse fait avancer le compteur ; une carte « Oublié » revient une fois et s'ajoute au total
    sess.done++;if(r===0&&!sess.rq.has(c.id)){sess.rq.add(c.id);sess.q.push(c);sess.total++}
  }
  sess.flip=false;render();
}

/* ---------- Vues ---------- */
function render(){
  flushPending();
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  $('nav').style.display=sess||W||Q||M?'none':'';
  sess?review():W?writeS():Q?quizV():M?memoV():({home:homeV,cards:listV,write:writeV,stats:statsV,settings:setV})[tab]();
}
const fz=(c,base)=>{const n=[...c.hanzi].length,per=n>6?Math.ceil(n/2):n;return `font-size:min(${base},calc((100vw - 84px)/${per}))`};
function review(anim){
  if(!sess.q.length)return endV();
  const c=sess.q[0],i=cards.indexOf(c),g=gl(c),p=sess.done/sess.total*100;
  if(exOn()){ensureEx(c,false);if(sess.q[1])ensureEx(sess.q[1],false)}
  const top=`<div class=top><button class=x onclick="quit()">✕</button><div class=bar><i style="width:${p}%"></i></div><span>${sess.done}/${sess.total}${sess.mode==='win'&&sess.fail?' · '+sess.fail+' ✗':''}</span></div>`;
  const back=`<div class="card bk ${anim?'in':''}"><div class=bki><div class=big style="${fz(c,'19vw,80px')}">${esc(c.hanzi)}</div><div class=py>${esc(c.pinyin)}</div><div class=zy>${esc(c.zhuyin)}</div>${c.meaning?`<div class=mn>${esc(c.meaning)}</div>`:''}<button class=spk onclick="speak(${i})">🔊</button>${exHtml(c)}<div class=chips><span class="badge g${g}">${g==='N'?'Nouveau':g}</span>${tg(c).map(t=>`<span class=chip>${esc(t)}</span>`).join('')}<span class=chip onclick="tagIdx(${i})">🏷 tag</span></div></div></div>
  <div class=rate>${['Oublié','Difficile','Bien','Facile'].map((t,r)=>`<button style="background:var(--g${'FDBA'[r]})" onclick="rate(${r})">${t}<small>→ ${GR[nl(stt(c).l,r)]}</small></button>`).join('')}</div>`;
  const front=`<div class=card onclick="flip()"><div class=big style="${fz(c,'32vw,140px')}">${esc(c.hanzi)}</div><p class=mu>Touche pour retourner</p></div><div class=rate style="visibility:hidden"><button>x<small>x</small></button></div>`;
  $('#view').innerHTML=`<div class=rv>${top}${sess.flip?back:front}</div>`;
}
function endV(){
  $('#view').innerHTML=`<div class=rv style="justify-content:center;text-align:center"><h1>完成</h1><p class=mu>${sess.mode==='win'?pl(sess.total,'carte')+' réussie'+(sess.total>1?'s':'')+(sess.fail?' · '+pl(sess.fail,'échec')+' en chemin':' du premier coup'):pl(sess.done,'réponse')}</p><button class=go onclick="quit()">Retour</button></div>`;
}
const MD=[['std','Standard'],['win','Réussite'],['quiz','Quiz tons'],['aud','Audio tons'],['memo','Mémo']];
const MDT={std:"Un nombre fixe de cartes. Chaque réponse fait avancer le compteur ; une carte « Oublié » revient une fois et s'ajoute au total.",win:"Toutes les cartes du filtre. Une carte « Oublié » revient jusqu'à ce que tu la réussisses : le compteur n'avance que sur les réussites.",quiz:"Le caractère s'affiche : choisis le pinyin avec les bons tons parmi 4.",aud:"Écoute le mot (le caractère est caché), puis choisis le pinyin avec les bons tons parmi 4.",memo:"16 tuiles par planche : associe les 8 mots en chinois à leur traduction anglaise."};
const sgb=(k,o,d,fn)=>`<div class=seg>${o.map(([v,t])=>`<button class="${(S[k]??d)===v?'on':''}" onclick="S.${k}=${v};save();${fn}()">${t}</button>`).join('')}</div>`;
function lsel(){
  const n={N:0,A:0,B:0,C:0,D:0,E:0,F:0},sel=S.fl||[];visBase().forEach(c=>n[gl(c)]++);
  return `<div class=tiles>${['N','A','B','C','D','E','F'].map(k=>`<div class="tile g${k}${sel.includes(k)?' sel':''}" onclick="tlv('${k}')"><b>${n[k]}</b><span>${k==='N'?'Nouveau':k}</span></div>`).join('')}</div><p class=mu style="margin:8px 2px 0">${sel.length?'Niveaux choisis : '+sel.map(k=>k==='N'?'Nouveau':k).join(', ')+' · touche un niveau pour le retirer':'Touche un ou plusieurs niveaux pour filtrer (rien = tous)'}</p>`;
}
function tlv(k){const a=S.fl||[],i=a.indexOf(k);i<0?a.push(k):a.splice(i,1);S.fl=a;save();render()}
function homeV(){
  if(S.rm==='t')return tableV();
  const v=vis(),now=Date.now(),sm=S.sm||'std',due=v.filter(c=>{const s=stt(c);return s.l!=null&&s.due<=now}).length;
  const qz=sm==='quiz'||sm==='aud',mm=sm==='memo',nq=qz?v.filter(hasT).length:0;
  const nm=mm?v.filter(hasM).length:0,mb=mm?memoBoards(v,S.mb??1):[],mt=mb.reduce((s,b)=>s+b.length*2,0);
  const cnt=mm?mb.length:qz?Math.min(S.qn||20,nq):sm==='win'?(S.wz?Math.min(S.wz,v.length):v.length):Math.min(S.size,v.length);
  const sz=mm
    ?`<h3>Nombre de planches</h3>${sgb('mb',[[1,'1'],[2,'2'],[3,'3'],[0,'Toutes']],1,'homeV')}`
    :`<h3>${qz?'Nombre de questions':sm==='win'?'Nombre de cartes':'Cartes par session'}</h3>`
      +(qz?sgb('qn',[[10,'10'],[20,'20'],[30,'30']],20,'homeV'):sm==='win'?sgb('wz',[[0,'Toutes'],[50,'50'],[80,'80'],[100,'100']],0,'homeV'):sgb('size',[[50,'50'],[80,'80'],[100,'100']],50,'homeV'));
  const goLbl=mm?(mb.length?`${pl(mb.length,'planche')} · ${mt} tuiles`:'0 planche'):pl(cnt,qz?'question':'carte');
  $('#view').innerHTML=`<h1>漢字卡</h1>${rmSeg()}`+(!cards.length
    ?(loading?`<p class=mu>Chargement des decks…</p>`:`<p class=mu>Aucune carte chargée. Ajoute un fichier .csv dans decks/ ou configure un lien Google Drive dans Réglages, puis recharge.</p>${ghErr?`<p class=err>${esc(ghErr)}</p>`:''}${loadErr?`<p class=err>${esc(loadErr)}</p>`:''}`)
    :`${lsel()}
    <p class=mu style="margin:6px 2px 0">${due} à revoir aujourd'hui · ${pl(v.length,'carte')}${qz?' · '+nq+' avec tons':mm?' · '+nm+' avec traduction':''}</p>
    ${fsel()}
    <h3>Mode</h3><div class="seg s5">${MD.map(([k,t])=>`<button class="${sm===k?'on':''}" onclick="S.sm='${k}';save();homeV()">${t}</button>`).join('')}</div>
    <p class=mu style="margin:8px 2px 0">${MDT[sm]}</p>
    ${sz}
    <button class=go onclick="go()">Commencer (${goLbl})</button>`);
}
function listV(){
  $('#view').innerHTML=`<h1>Cartes</h1><input type=search id=qs placeholder="Rechercher un mot, pinyin, traduction ou tag" value="${esc(qs)}" oninput="qs=this.value;fillList()"><div id=ls style="margin-top:12px"></div>`;
  fillList();
}
function fillList(){
  const t=qs.trim().toLowerCase(),v=cards.filter(c=>!t||[c.hanzi,c.pinyin,c.zhuyin,c.meaning,c.deck,...tg(c)].join(' ').toLowerCase().includes(t));
  $('#ls').innerHTML=v.slice(0,300).map(c=>{const i=cards.indexOf(c),g=gl(c),t=tg(c);
    return `<div class=it onclick="tagIdx(${i})"><span class=h>${esc(c.hanzi)}</span><div class=m><div>${esc(c.pinyin)} ${esc(c.zhuyin)}</div>${c.meaning?`<div class=em>${esc(c.meaning)}</div>`:''}<small>${esc(c.deck)}${t.length?' · '+t.map(esc).join(', '):''}</small></div><span class="badge g${g}">${g}</span></div>`}).join('')
    +(v.length>300?`<p class=mu>${v.length-300} cartes de plus : affine la recherche.</p>`:'')||'<p class=mu>Aucun résultat</p>';
}
function setV(){
  const d={};cards.forEach(c=>d[c.deck]=(d[c.deck]||0)+1);
  const u=drvUrl(),gk=(S.gkey||'').trim(),es=exStats();
  $('#view').innerHTML=`<h1>Réglages</h1>
  <label class=btn style="color:var(--tx);display:flex;justify-content:space-between;align-items:center">Audio au retournement<input type=checkbox ${S.auto?'checked':''} onchange="S.auto=this.checked;save()"></label>
  <label class=btn style="color:var(--tx);display:flex;justify-content:space-between;align-items:center">Phrases d'exemple au verso<input type=checkbox ${exOn()?'checked':''} onchange="S.ex=this.checked;save()"></label>
  <h3>Source des decks · ${u?'GitHub + Google Drive':'GitHub (decks/)'}</h3>
  <input type=url id=drvu placeholder="URL Google Apps Script (en plus de GitHub)" value="${esc(u)}" autocomplete="off" spellcheck="false">
  <button class=btn style="margin-top:8px" onclick="saveDrv()">Enregistrer la source et recharger</button>
  ${ghErr?`<p class=err>${esc(ghErr)}</p>`:''}
  ${loadErr?`<p class=err>${esc(loadErr)}</p>`:''}
  <h3>Decks · ${cards.length} cartes</h3>
  ${Object.entries(d).map(([k,n])=>`<div class=it><div class=m>${esc(k)}</div><span class=mu>${n}</span></div>`).join('')||'<p class=mu>Aucun deck</p>'}
  <button class=btn onclick="reload()">↻ Recharger les decks</button>
  <h3>Phrases d'exemple hors ligne · <span id=exst>${es.have}/${es.total} mots enregistrés hors ligne</span></h3>
  <button class=btn id=exdlb onclick="toggleDlEx()">${exJob?`⏹ Arrêter (${exJob.done}/${exJob.total} · +${exJob.found} trouvés)`:es.miss.length?`⬇ Télécharger les exemples hors ligne (${es.miss.length} manquants)`:'✓ Tous les exemples sont enregistrés hors ligne'}</button>
  <button class=btn onclick="expEx()">Exporter examples.json (pour GitHub)</button>
  <label class=btn>Importer un fichier examples.json<input type=file accept=".json,application/json" hidden onchange="impEx(this.files[0])"></label>
  <details class=optd><summary>Option avancée : clé API Gemini ${gk?'(active)':'(non configurée)'}</summary>
    <input type=password id=gkey placeholder="Clé API Gemini gratuite (optionnelle)" value="${esc(gk)}" autocomplete="off" spellcheck="false" style="margin-top:8px">
    <button class=btn style="margin-top:8px" onclick="saveGkey()">Enregistrer la clé Gemini</button>
    <p class=mu style="margin:0 2px">Permet de générer des phrases sur mesure en chinois traditionnel de Taïwan pour les mots absents de Tatoeba lors du téléchargement hors ligne.</p>
  </details>
  <h3>Sauvegarde de la progression</h3>
  <button class=btn onclick="exp()">Exporter (fichier JSON)</button>
  <label class=btn>Importer une sauvegarde<input type=file accept=".json,application/json" hidden onchange="imp(this.files[0])"></label>
  <h3>Application</h3>
  <button class=btn onclick="upd()">Forcer la mise à jour de l'application</button>
  <p class=mu style="text-align:center">Version ${VER}</p>`;
}
async function saveDrv(){S.drv=($('#drvu').value||'').trim();save();await reload()}
function saveGkey(){S.gkey=($('#gkey').value||'').trim();save();exMiss={};setV()}
async function upd(){try{const r=await navigator.serviceWorker.getRegistrations();await Promise.all(r.map(x=>x.unregister()));const k=await caches.keys();await Promise.all(k.filter(x=>x!=='hanzi-data').map(x=>caches.delete(x)))}catch(e){}location.reload()}
async function reload(){$('#view').innerHTML='<p class=mu>Chargement…</p>';await load(false);render()}
function exp(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='hanzi-progress-'+new Date().toISOString().slice(0,10)+'.json';a.click()}
async function imp(f){if(!f)return;try{const o=JSON.parse(await f.text());if(!o.c)throw 0;S={size:50,auto:true,...o};save();render();alert('Sauvegarde importée')}catch(e){alert('Fichier invalide')}}


/* ---------- Historique (flashcards + écriture) ---------- */
let hTab='c';
function calGo(n){let m=calM.m+n,y=calM.y;if(m<0){m=11;y--}if(m>11){m=0;y++}calM={y,m};statsV()}
function statsV(){
  const w=hTab==='w',sc=$('#view').scrollTop,h=(w?S.hw:S.h)||{},keys=Object.keys(h).sort(),now=new Date();
  const dn=d=>(h[dk(d)]||{}).n||0,sum=n=>{let t=0;for(let i=0;i<n;i++)t+=dn(addD(now,-i));return t};
  const kd=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
  const fd=d=>d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const tot=keys.reduce((s,k)=>s+h[k].n,0),q=[0,0,0,0];
  keys.forEach(k=>h[k].a.forEach((v,i)=>q[i]+=v));
  const ms=keys.reduce((s,k)=>s+h[k].ms,0),avg=keys.length?ms/keys.length/6e4:0;
  let cur=0,d=new Date(now);if(!dn(d))d=addD(d,-1);while(dn(d)){cur++;d=addD(d,-1)}
  let best=0,run=0,prev=null;
  keys.forEach(k=>{if(!h[k].n)return;const dt=kd(k);run=prev&&dk(addD(prev,1))===k?run+1:1;prev=dt;if(run>best)best=run});
  const bk=keys.reduce((b,k)=>!b||h[k].n>h[b].n?k:b,null);
  const bars=[];for(let i=chartN-1;i>=0;i--){const dt=addD(now,-i);bars.push([dt,dn(dt)])}
  const mx=Math.max(1,...bars.map(b=>b[1]));
  if(!calM)calM={y:now.getFullYear(),m:now.getMonth()};
  const off=(new Date(calM.y,calM.m,1).getDay()+6)%7,nd=new Date(calM.y,calM.m+1,0).getDate(),hm=Math.max(1,...keys.map(k=>h[k].n));
  const atNow=calM.y===now.getFullYear()&&calM.m===now.getMonth();
  let cells='';for(let i=0;i<off;i++)cells+='<div></div>';
  for(let i=1;i<=nd;i++){const k=dk(new Date(calM.y,calM.m,i)),n=(h[k]||{}).n||0,goal=!w&&n>=100,lv=!n?0:w?Math.ceil(n/hm*4):goal?4:Math.max(1,Math.ceil(n/25));
    cells+=`<div class="d l${lv}${k===dk(now)?' td':''}"${lv?` style="background:color-mix(in srgb,${w?'var(--ac)':goal?'var(--gA)':'var(--gF)'} ${goal?90:lv*25}%,var(--cd))"`:''}>${i}${n?`<small>${n}</small>`:''}</div>`}
  const qc=['--gF','--gD','--gB','--gA'],ql=w?LV.map(x=>x[0]):['Oublié','Difficile','Bien','Facile'];
  const ok=w?q[2]+q[3]:tot-q[0],fm=m=>m<1?Math.round(m*60)+' s':Math.round(m)+' min';
  const wk=Object.values(S.w||{}),extra=w?`<div class="st w"><span>Caractères différents travaillés</span><b>${wk.length}</b><small>dont ${wk.filter(l=>l===3).length} notés Parfait au dernier essai · ${keys.reduce((s,k)=>s+(h[k].st||0),0)} traits tracés</small></div>`:'';
  $('#view').innerHTML=`<h1>Historique</h1>
  <div class=seg style="margin-bottom:14px">${[['c','Flashcards'],['w','Écriture']].map(([k,t])=>`<button class="${hTab===k?'on':''}" onclick="hTab='${k}';$('#view').scrollTop=0;statsV()">${t}</button>`).join('')}</div>
  <div class=grid2>
    <div class="st w"><span>${w?'Caractères tracés':'Cartes révisées'}</span><b>${tot}</b></div>
    <div class=st><span>Série en cours</span><b>${cur} j</b><small>record : ${best} j</small></div>
    <div class=st><span>Meilleur jour</span><b>${bk?h[bk].n:0}</b><small>${bk?fd(kd(bk)):'–'}</small></div>
    <div class=st><span>7 derniers jours</span><b>${sum(7)}</b></div>
    <div class=st><span>30 derniers jours</span><b>${sum(30)}</b></div>
  </div>
  <div class=pn><div class=hd><span>${w?'Caractères par jour':'Cartes par jour'}</span><div class="seg s">${[7,30].map(x=>`<button class="${chartN===x?'on':''}" onclick="chartN=${x};statsV()">${x} j</button>`).join('')}</div></div>
    <div class=chart>${bars.map(([dt,n],i)=>`<div class=col><i${i===bars.length-1?' class=t':''} style="height:${n/mx*100}%"></i></div>`).join('')}</div>
    <div class=ax><span>${fd(bars[0][0])}</span><span>max ${mx}</span><span>aujourd'hui</span></div></div>
  <div class=pn><div class=hd><button class=nav2 onclick="calGo(-1)">‹</button><span style="text-transform:capitalize">${new Date(calM.y,calM.m,1).toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</span><button class=nav2 style="${atNow?'visibility:hidden':''}" onclick="calGo(1)">›</button></div>
    <div class=cal>${['L','M','M','J','V','S','D'].map(x=>`<div class=wd>${x}</div>`).join('')}${cells}</div>${w?'':'<p class=mu style="margin:10px 0 0">🔴 de 1 à 99 cartes · 🟢 100 cartes ou plus (objectif du jour)</p>'}</div>
  <div class=grid2>
    <div class=st><span>Temps moyen par jour</span><b>${keys.length?fm(avg):'–'}</b><small>${keys.length} jour${keys.length>1?'s':''} ${w?'pratiqué':'révisé'}${keys.length>1?'s':''}</small></div>
    <div class=st><span>Taux de réussite</span><b>${tot?Math.round(ok/tot*100)+' %':'–'}</b><small>${w?'tracés Bien ou Parfait':'réponses hors « Oublié »'}</small></div>
    ${extra}
  </div>
  <div class=pn><div class=hd><span>${w?'Qualité des tracés':'Qualité des réponses'}</span></div>
    <div class=qb>${tot?q.map((v,i)=>`<i style="width:${v/tot*100}%;background:var(${qc[i]})"></i>`).join(''):''}</div>
    <div class=ql>${ql.map((t,i)=>`<div><i style="background:var(${qc[i]})"></i>${t} · ${q[i]}${tot?` (${Math.round(q[i]/tot*100)} %)`:''}</div>`).join('')}</div></div>
  ${tot?'':`<p class=mu>L'historique se remplit à chaque ${w?'caractère tracé':'carte révisée'}.</p>`}`;
  $('#view').scrollTop=sc;
}

/* ---------- Écriture des caractères (Hanzi Writer) ---------- */
const HWV='2.0.1',LV=[['À refaire','--gF','🔁'],['Moyen','--gD','😐'],['Bien','--gB','👍'],['Parfait','--gA','🌟']];
const hwURL=c=>`https://cdn.jsdelivr.net/npm/hanzi-writer-data@${HWV}/${encodeURIComponent(c)}.json`;
const hwLoad=(c,ok,err)=>fetch(hwURL(c)).then(r=>r.ok?r.json():Promise.reject()).then(ok).catch(err);
const han=s=>[...s].filter(ch=>/\p{Script=Han}/u.test(ch));
let W=null,wr=null;
function writeV(){
  const m=S.wm||1,cnt=new Set(vis().flatMap(c=>han(c.hanzi))).size;
  const sg=(k,o,d)=>`<div class=seg>${o.map(([v,t])=>`<button class="${(S[k]||d)===v?'on':''}" onclick="S.${k}=${v};save();writeV()">${t}</button>`).join('')}</div>`;
  $('#view').innerHTML=`<h1>Écriture</h1><p class=mu>Trace chaque caractère trait par trait, au doigt ou à l'Apple Pencil.</p>`+(!cards.length?'':
  `<h3>Mode</h3>${sg('wm',[[1,'Apprentissage'],[2,'Sans modèle']],1)}
  <p class=mu style="margin:8px 2px 0">${m===1?'Le caractère est en filigrane et l\'ordre des traits est animé avant que tu traces.':'Aucun modèle : tu écris de mémoire. L\'ordre des traits est quand même vérifié.'}</p>
  ${fsel()}${lsel()}
  <h3>Caractères par session</h3>${sg('wn',[[10,'10'],[20,'20'],[30,'30']],10)}
  <h3>Tolérance du tracé</h3>${sg('tol',[[.8,'Stricte'],[1,'Normale'],[1.3,'Souple']],1)}
  <button class=go onclick="wStart()">Commencer (${pl(Math.min(S.wn||10,cnt),'caractère')})</button>`);
}
function wStart(){
  const seen=new Map();
  vis().forEach(c=>{const hs=han(c.hanzi);hs.forEach((ch,i)=>{if(!seen.has(ch))seen.set(ch,{ch,c,i,n:hs.length})})});
  const it=shuf([...seen.values()]).sort((a,b)=>((S.w||{})[a.ch]??-1)-((S.w||{})[b.ch]??-1)).slice(0,S.wn||10);
  if(!it.length)return;dd='';
  it.forEach(x=>fetch(hwURL(x.ch)).catch(()=>{})); // préchargement : sert aussi de cache hors ligne
  sess=null;W={it,i:0,res:[],mode:S.wm||1};render();
}
function wQuit(){W=null;wr=null;flushPending();render()}
function wNext(){W.i++;writeS()}
function writeS(){
  if(W.i>=W.it.length)return wEnd();
  const x=W.it[W.i],sz=Math.round(Math.max(220,Math.min(innerWidth-32,innerHeight-340,520)));
  const sy=s=>{const a=(s||'').trim().split(/\s+/);return a.length===x.n?a[x.i]:s};
  const word=[...x.c.hanzi].map(ch=>ch===x.ch?`<u>${esc(ch)}</u>`:esc(ch)).join('');
  $('#view').innerHTML=`<div class=rv><div class=top><button class=x onclick="wQuit()">✕</button><div class=bar><i style="width:${W.i/W.it.length*100}%"></i></div><span>${W.i}/${W.it.length}</span></div>
  <div class=wwrap><div class=wh style="width:${sz}px"><div><b>${esc(sy(x.c.pinyin))}</b><span>${esc(sy(x.c.zhuyin))}</span></div>${x.n>1?`<div class=cw>${word}</div>`:''}</div>
  <div class=wbox style="width:${sz}px;height:${sz}px"><svg class=wgrid viewBox="0 0 100 100" preserveAspectRatio="none"><rect x=.5 y=.5 width=99 height=99 /><path d="M50 0V100M0 50H100M0 0L100 100M100 0L0 100"/></svg><div id=wc></div></div>
  <div id=wres style="width:100%;display:flex;justify-content:center"></div></div>
  <div class=wbtn><button onclick="wOrder()">▶ Ordre des traits</button><button onclick="wRetry()">↺ Recommencer</button></div></div>`;
  wInit(sz);
}
function wInit(sz){
  const x=W.it[W.i],dm=matchMedia('(prefers-color-scheme: dark)').matches;
  W.n=0;W.peek=false;W.done=false;
  wr=HanziWriter.create('wc',x.ch,{width:sz,height:sz,padding:Math.round(sz*.08),showCharacter:false,showOutline:W.mode===1,
    strokeColor:dm?'#e5e9f5':'#14213d',outlineColor:dm?'#454b5c':'#c9d0de',drawingColor:dm?'#ffffff':'#14213d',highlightColor:'#7f9cf5',
    strokeAnimationSpeed:1.4,delayBetweenStrokes:250,leniency:S.tol||1,showHintAfterMisses:W.mode===1?1:false,markStrokeCorrectAfterMisses:3,
    charDataLoader:hwLoad,
    onLoadCharDataError:()=>{$('#wres').innerHTML='<div class=wr style="--c:var(--gD)"><b>Caractère indisponible</b><span>Données non chargées (connexion ?).</span><button class=go onclick="wNext()">Passer</button></div>'}});
  W.mode===1?wOrder():wQuiz();
}
function wQuiz(){
  W.n=0;W.t0=Date.now();wr.cancelQuiz();
  wr.quiz({onCorrectStroke:()=>W.n++,onComplete:d=>wDone(d.totalMistakes)});
}
function wOrder(){
  if(W.done)return;
  if(W.mode===2)W.peek=true; // consulter l'ordre sans modèle plafonne la note
  wr.cancelQuiz();
  wr.animateCharacter({onComplete:()=>{if(!W.done)wQuiz()}});
}
function wRetry(){
  if(W.done){W.res.pop();W.done=false;$('#wres').innerHTML=''}
  wQuiz();
}
function wDone(m){
  W.done=true;const n=Math.max(W.n,1),x=W.it[W.i];
  let l=m===0?3:m<=Math.ceil(n*.15)?2:m<=Math.ceil(n*.5)?1:0;
  if(W.peek)l=Math.min(l,1);
  W.res.push({ch:x.ch,l,m});(S.w||(S.w={}))[x.ch]=l;
  const now=Date.now(),hw=S.hw||(S.hw={}),e=hw[dk(now)]||(hw[dk(now)]={n:0,a:[0,0,0,0],ms:0,st:0});
  e.n++;e.a[l]++;e.ms+=Math.min(now-W.t0,18e4);e.st+=n;save();
  $('#wres').innerHTML=`<div class=wr style="--c:var(${LV[l][1]})"><b>${LV[l][2]} ${LV[l][0]}</b><span>${m?m+' erreur'+(m>1?'s':''):'Aucune erreur'} · ${n} trait${n>1?'s':''}${W.peek?' · ordre consulté':''}</span><button class=go onclick="wNext()">${W.i+1<W.it.length?'Suivant':'Terminer'}</button></div>`;
}
function wEnd(){
  const r=W.res,c=[0,0,0,0];r.forEach(x=>c[x.l]++);
  $('#view').innerHTML=`<div class=rv><div class=top><button class=x onclick="wQuit()">✕</button><div class=bar><i style="width:100%"></i></div><span>${r.length}/${W.it.length}</span></div>
  <h1 style="margin-top:24px">完成</h1>
  <div class=ql>${[3,2,1,0].map(l=>`<div><i style="background:var(${LV[l][1]})"></i>${LV[l][0]} · ${c[l]}</div>`).join('')}</div>
  <div class=wgs>${r.map(x=>`<span style="--c:var(${LV[x.l][1]})">${esc(x.ch)}</span>`).join('')}</div>
  <button class=go onclick="wQuit()">Retour</button></div>`;
}


/* ---------- Mode tableau : toutes les infos de chaque carte sur une ligne ---------- */
function rmSeg(){return `<div class=seg style="margin-bottom:14px">${[['f','Flashcards'],['t','Tableau']].map(([k,t])=>`<button class="${(S.rm||'f')===k?'on':''}" onclick="S.rm='${k}';save();dd='';render()">${t}</button>`).join('')}</div>`}
function tableV(){
  $('#view').innerHTML=`<h1>漢字卡</h1>${rmSeg()}${cards.length?fsel()+lsel():''}`+(!cards.length?'<p class=mu>Aucune carte chargée.</p>':
  `<input type=search placeholder="Rechercher dans le tableau" value="${esc(tq)}" oninput="tq=this.value;tFill()" style="margin-top:12px"><p class=mu id=tn style="margin:10px 2px"></p>
  <div class=tw><div class="tr th"><span>Chinese</span><span>Pinyin</span><span>Zhuyin</span><span>English</span></div><div id=tbd></div></div>`);
  if(cards.length)tFill();
}
function tFill(){
  const t=tq.trim().toLowerCase(),r=vis().filter(c=>!t||[c.hanzi,c.pinyin,c.zhuyin,c.meaning,c.deck,...tg(c)].join(' ').toLowerCase().includes(t));
  $('#tn').textContent=pl(r.length,'carte')+' · touche un caractère pour l\'entendre';
  $('#tbd').innerHTML=r.map(c=>`<div class=tr><b class=h onclick="speak(${c.i})">${esc(c.hanzi)}</b><span class=p>${esc(c.pinyin)}</span><span class=z>${esc(c.zhuyin)}</span><span class=e>${esc(c.meaning)}</span></div>`).join('');
}

/* ---------- Quiz des tons & mode audio ---------- */
const TM={'ā':['a',1],'á':['a',2],'ǎ':['a',3],'à':['a',4],'ē':['e',1],'é':['e',2],'ě':['e',3],'è':['e',4],'ī':['i',1],'í':['i',2],'ǐ':['i',3],'ì':['i',4],'ō':['o',1],'ó':['o',2],'ǒ':['o',3],'ò':['o',4],'ū':['u',1],'ú':['u',2],'ǔ':['u',3],'ù':['u',4],'ǖ':['ü',1],'ǘ':['ü',2],'ǚ':['ü',3],'ǜ':['ü',4]};
const TW={a:'āáǎà',e:'ēéěè',i:'īíǐì',o:'ōóǒò',u:'ūúǔù',ü:'ǖǘǚǜ'};
const toneMarks=p=>[...p].map((ch,i)=>TM[ch]?[i,TM[ch][0],TM[ch][1]]:null).filter(Boolean);
const hasT=c=>toneMarks(c.pinyin.normalize('NFC')).length>0;
function toneVariants(p){ // 3 pinyin « pièges » : mêmes syllabes, tons modifiés
  const ch=[...p],mk=toneMarks(p),out=new Set();
  for(let k=0;k<150&&out.size<3;k++){
    const a=[...ch],m=shuf(mk.slice()).slice(0,mk.length>1&&Math.random()<.4?2:1);
    m.forEach(([i,b,t])=>{const o=[1,2,3,4].filter(x=>x!==t);a[i]=TW[b][o[Math.random()*3|0]-1]});
    const v=a.join('');if(v!==p)out.add(v);
  }
  return [...out];
}
let Q=null;
const go=()=>{const m=S.sm||'std';m==='memo'?startM():m==='quiz'||m==='aud'?startQ(m==='aud'):start()};
function startQ(aud){
  const it=shuf(vis().filter(hasT)).slice(0,S.qn||20).map(c=>{const p=c.pinyin.normalize('NFC');return {c,p,opts:shuf([p,...toneVariants(p)])}});
  if(!it.length)return;dd='';
  Q={it,i:0,ok:0,res:[],aud,sel:null};render();if(aud)speak(it[0].c.i);
}
function quizV(){
  if(Q.i>=Q.it.length)return qEnd();
  const x=Q.it[Q.i],a=Q.sel!=null,n=Q.it.length;
  const head=Q.aud&&!a
    ?`<button class=spk style="width:96px;height:96px;font-size:42px" onclick="speak(${x.c.i})">🔊</button><p class=mu style="margin-top:12px">Écoute, puis choisis le pinyin avec les bons tons</p>`
    :`<div class=big style="${fz(x.c,'28vw,110px')}">${esc(x.c.hanzi)}</div>`+(a?`<div class=zy>${esc(x.c.zhuyin)}</div>${x.c.meaning?`<div class=mn>${esc(x.c.meaning)}</div>`:''}`:'<p class=mu style="margin-top:8px">Choisis le pinyin avec les bons tons</p>');
  $('#view').innerHTML=`<div class=rv><div class=top><button class=x onclick="qQuit()">✕</button><div class=bar><i style="width:${(Q.i+(a?1:0))/n*100}%"></i></div><span>${Q.i+(a?1:0)}/${n} · ${Q.ok} ✓</span></div>
  <div class=qa>${head}</div>
  <div class=opts>${x.opts.map((o,k)=>`<button class="opt${a?(o===x.p?' ok':k===Q.sel?' ko':' dim'):''}"${a?' disabled':''} onclick="qPick(${k})">${esc(o)}</button>`).join('')}</div>
  ${a?`<div class=wbtn><button onclick="speak(${x.c.i})">🔊 Réécouter</button><button style="background:var(--ac);color:#fff" onclick="qNext()">${Q.i+1<n?'Suivant':'Terminer'}</button></div>`:''}</div>`;
}
function qPick(k){
  if(Q.sel!=null)return;const x=Q.it[Q.i];Q.sel=k;const ok=x.opts[k]===x.p;if(ok)Q.ok++;Q.res.push({c:x.c,p:x.p,ok});
  quizV();if(!Q.aud&&S.auto)speak(x.c.i);
}
function qNext(){Q.i++;Q.sel=null;quizV();if(Q.aud&&Q.i<Q.it.length)speak(Q.it[Q.i].c.i)}
function qQuit(){Q=null;flushPending();render()}
function qEnd(){
  const bad=Q.res.filter(r=>!r.ok);
  $('#view').innerHTML=`<div style="text-align:center"><h1 style="margin-top:24px">${Q.ok}/${Q.it.length}</h1><p class=mu>${Math.round(Q.ok/Q.it.length*100)} % de bonnes réponses · ${Q.aud?'Audio tons':'Quiz tons'}</p></div>
  ${bad.length?`<h3>À revoir</h3>${bad.map(r=>`<div class=it onclick="speak(${r.c.i})"><span class=h>${esc(r.c.hanzi)}</span><div class=m>${esc(r.p)}<small>${esc(r.c.zhuyin)}${r.c.meaning?' · '+esc(r.c.meaning):''}</small></div><span>🔊</span></div>`).join('')}`:'<p class=mu style="text-align:center">Aucune erreur 🎉</p>'}
  <button class=go onclick="qQuit()">Retour</button>`;
}

/* ---------- Mode Mémo (16 tuiles par planche : 8 paires chinois ↔ anglais) ---------- */
const hasM=c=>!!(c.meaning&&c.meaning.trim());
function memoBoards(list,maxB,rnd){
  const src=list.filter(hasM),rem=rnd?shuf(src.slice()):src.slice(),boards=[];
  while(rem.length>=2&&(!maxB||boards.length<maxB)){
    const b=[],sh=new Set(),sm=new Set(),next=[];
    for(const c of rem){
      const hk=c.hanzi.trim(),mk=c.meaning.trim().toLowerCase();
      if(b.length<8&&!sh.has(hk)&&!sm.has(mk)){b.push(c);sh.add(hk);sm.add(mk)}
      else next.push(c);
    }
    if(b.length<2)break;
    boards.push(b);rem.length=0;rem.push(...next);
  }
  return boards;
}
let M=null;
function mClear(){if(M&&M.tm){clearTimeout(M.tm);M.tm=null}}
function mMakeTiles(b){return shuf(b.flatMap(c=>[{id:c.id,c,k:'zh',done:false},{id:c.id,c,k:'en',done:false}]))}
function startM(){
  const boards=memoBoards(vis(),S.mb??1,true);
  if(!boards.length)return;
  dd='';mClear();
  M={boards,bi:0,tiles:mMakeTiles(boards[0]),open:[],bad:[],tm:null,moves:0,err:0,last:null,miss:{},t0:Date.now(),dur:0,end:false};
  render();
}
function mQuit(){mClear();M=null;flushPending();render()}
function mNextBoard(){
  if(!M)return;
  mClear();M.bi++;M.tiles=mMakeTiles(M.boards[M.bi]);M.open=[];M.bad=[];M.last=null;memoV();
}
function mTap(idx){
  if(!M||M.end)return;
  const t=M.tiles[idx];
  if(!t||t.done)return;
  if(M.tm){clearTimeout(M.tm);M.tm=null;M.bad=[];M.open=[]}
  if(M.open.length===1){
    if(M.open[0]===idx){M.open=[];memoV();return}
    if(M.tiles[M.open[0]].k===t.k){M.open=[idx];memoV();return}
  }
  M.open.push(idx);
  if(M.open.length<2){memoV();return}
  const [i1,i2]=M.open,a=M.tiles[i1],b=M.tiles[i2];
  M.moves++;
  if(a.id===b.id&&a.k!==b.k){
    a.done=b.done=true;M.open=[];M.last=a.c;
    if(S.auto)speak(a.c.i);
    if(M.tiles.every(x=>x.done)&&M.bi+1>=M.boards.length)M.dur=Date.now()-M.t0;
    memoV();
  }else{
    M.err++;
    M.miss[a.id]=(M.miss[a.id]||0)+1;
    if(b.id!==a.id)M.miss[b.id]=(M.miss[b.id]||0)+1;
    M.bad=[i1,i2];memoV();
    M.tm=setTimeout(()=>{if(!M)return;M.tm=null;M.bad=[];M.open=[];memoV()},550);
  }
}
function mTileFz(t){
  if(t.k==='zh'){const n=[...t.c.hanzi].length;return n<=1?'mzh1':n===2?'mzh2':n===3?'mzh3':'mzh4'}
  const n=t.c.meaning.length;return n<=12?'men1':n<=28?'men2':'men3';
}
function memoV(){
  if(M.end)return mEnd();
  const totP=M.boards.reduce((s,b)=>s+b.length,0);
  const prevP=M.boards.slice(0,M.bi).reduce((s,b)=>s+b.length,0);
  const bP=M.boards[M.bi].length,bD=M.tiles.filter(t=>t.done).length/2,allDone=bD===bP;
  const pct=(prevP+bD)/totP*100,n=M.tiles.length,cols=n<=4?2:n<=6?3:4,rows=Math.ceil(n/cols);
  const info=M.boards.length>1?`Planche ${M.bi+1}/${M.boards.length} · ${bD}/${bP}`:`${bD}/${bP} paires${M.err?' · '+M.err+' ✗':''}`;
  const tiles=M.tiles.map((t,idx)=>{
    const open=M.open.includes(idx),bad=M.bad.includes(idx);
    const cls=['mt',t.k,t.done?'ok':'',open&&!bad?'sel':'',bad?'ko':'',mTileFz(t)].filter(Boolean).join(' ');
    const txt=t.k==='zh'?esc(t.c.hanzi):esc(t.c.meaning);
    return `<button class="${cls}"${t.done?' disabled':''} onclick="mTap(${idx})"><span>${txt}</span></button>`;
  }).join('');
  const fb=M.last
    ?`<div class=mfb onclick="speak(${M.last.i})"><b class=h>${esc(M.last.hanzi)}</b><div class=m>${esc(M.last.pinyin)} ${esc(M.last.zhuyin)}<small>${esc(M.last.meaning)}</small></div><span>🔊</span></div>`
    :`<div class="mfb empty"><span class=mu>Associe chaque mot chinois à sa traduction anglaise</span></div>`;
  const nextBtn=allDone
    ?(M.bi+1<M.boards.length
      ?`<button class=go style="margin-top:10px" onclick="mNextBoard()">Planche suivante (${M.bi+2}/${M.boards.length}) →</button>`
      :`<button class=go style="margin-top:10px" onclick="M.end=true;memoV()">Voir le résumé</button>`)
    :'';
  $('#view').innerHTML=`<div class=rv><div class=top><button class=x onclick="mQuit()">✕</button><div class=bar><i style="width:${pct}%"></i></div><span>${info}</span></div>
  <div class=mgrid style="--mc:${cols};--mr:${rows}">${tiles}</div>${fb}${nextBtn}</div>`;
}
function mEnd(){
  const all=M.boards.flat(),pairs=all.length,sec=Math.max(1,Math.round((M.dur||Date.now()-M.t0)/1000));
  const tm=sec>=60?Math.floor(sec/60)+' min '+String(sec%60).padStart(2,'0')+' s':sec+' s';
  const bad=all.filter(c=>M.miss[c.id]).sort((a,b)=>M.miss[b.id]-M.miss[a.id]);
  const ok=all.filter(c=>!M.miss[c.id]);
  const row=c=>`<div class=it onclick="speak(${c.i})"><span class=h>${esc(c.hanzi)}</span><div class=m><div>${esc(c.pinyin)} ${esc(c.zhuyin)}</div><div class=em>${esc(c.meaning)}</div></div><span>🔊</span></div>`;
  $('#view').innerHTML=`<div style="text-align:center"><h1 style="margin-top:24px">完成</h1>
  <p class=mu>${pl(pairs,'paire')} · ${pl(M.moves,'essai')}${M.err?' · '+pl(M.err,'erreur'):' · sans erreur 🎉'} · ${tm}</p></div>
  ${bad.length?`<h3>À revoir (${bad.length})</h3>${bad.map(row).join('')}`:''}
  ${ok.length?`<h3>${bad.length?'Autres paires':'Toutes les paires'} (${ok.length})</h3>${ok.map(row).join('')}`:''}
  <div class=wbtn style="margin-top:16px"><button onclick="mQuit()">Retour</button><button style="background:var(--ac);color:#fff" onclick="startM()">Rejouer</button></div>`;
}

/* ---------- Démarrage ---------- */
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;sess=null;W=null;wr=null;Q=null;mClear();M=null;dd='';flushPending();render()});
(async()=>{
  loadExCache();
  if(hydrateSync()){
    render();
    load(true);
  }else{
    $('#view').innerHTML='<p class=mu>Chargement…</p>';
    if(await hydrateAsync()){
      render();
      load(true);
    }else{
      await load(false);
      render();
    }
  }
})();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!cards.length&&!loading)load(true)});
window.speechSynthesis?.getVoices();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
