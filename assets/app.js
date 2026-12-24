{
const P=window.PRIZES,MK=P.makers;
const WD='日月火水木金土';
const normId=t=>String(t).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const norm=normId;
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
const seenId={};
function mkMonth(key){
  const [y,m]=key.split('-').map(Number);
  const first=new Date(y,m-1,1).getDay(),nd=new Date(y,m,0).getDate();
  const rows=[];let r=[];for(let i=0;i<first;i++)r.push('');for(let d=1;d<=nd;d++){r.push(d);if(r.length===7){rows.push(r);r=[]}}
  if(r.length){while(r.length<7)r.push('');rows.push(r)}
  const range=w=>{const ds=(rows[w-1]||[]).filter(x=>x);return ds.length?m+'/'+ds[0]+'〜'+m+'/'+ds[ds.length-1]:''};
  const items=P.items.filter(x=>x.m===key).map(x=>{
    const md=x.d.match(/^(\d{1,2})\/(\d{1,2})/),day=md&&+md[1]===m?+md[2]:null,w=x.d.match(/第(\d)週/);
    let wk=day?Math.floor((day+first-1)/7)+1:(w?+w[1]:0);if(wk>rows.length)wk=0;
    let id=normId(x.nm);if(seenId[id])id+='@'+key;seenId[id]=1;
    const o={id,m:key,day,wk,mk:x.mk,ti:x.ti,nm:x.nm,dl:x.dl?1:0,ty:x.ty||'フィギュア',re:x.re||'',lm:x.lm||null,pi:x.pi||'',ps:x.ps||'',pn:x.pn||'',ws:x.ws||''};
    o.date=day?x.d:(wk?range(wk)+(/頃/.test(x.d)?'頃':''):x.d.replace(/^(\d+月)/,'$1 '));
    o.slot=day?new Date(y,m-1,day):(wk?new Date(y,m-1,Math.max(1,(wk-1)*7-first+1)):null);
    return o});
  return {id:key,y,m,items,rows,range,days:new Set(items.filter(o=>o.day).map(o=>o.day))};
}
// ★の番号は商品名から作る。同じ名前が過去の月にあっても番号がずれないよう、2026-12 以降を先に作る
const MBY={};for(const k of [...P.months.filter(k=>k>='2026-12'),...P.months.filter(k=>k<'2026-12')])MBY[k]=mkMonth(k);
const MONTHS=P.months.map(k=>MBY[k]);
const ALL=MONTHS.flatMap(M=>M.items),BYID=Object.fromEntries(ALL.map(o=>[o.id,o]));
const findItem=(m,nm)=>ALL.find(o=>o.m===m&&normId(o.nm)===normId(nm));
const CHANGES=P.changes||[];
const CLS={'追加':'','日付変更':'mv','延期':'mv','中止':'dn'},LBL={'追加':'NEW'};
const LATEST={};if(CHANGES[0]&&(today-new Date(CHANGES[0].d+'T00:00:00'))<15*864e5)for(const r of CHANGES[0].list){const o=findItem(r[1],r[2]);if(o)LATEST[o.id]=r}
const KEY='prize-cal-public-v1';
let st={ty:'',tab:'',mi:0,sel:0,day:0,q:'',view:'',grp:'',max:120,chk:{},got:{},img:{},rec:{},tabs:[],hide:[],edit:false,sai:[],p:100};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){for(const k of ['chk','got','img','rec'])if(s[k]&&typeof s[k]==='object')st[k]=s[k];for(const k of ['tabs','hide'])if(Array.isArray(s[k]))st[k]=s[k].filter(x=>typeof x==='string');if(Array.isArray(s.sai))st.sai=s.sai.filter(x=>x&&typeof x==='object'&&+x.y>0);if(s.p===200)st.p=200}}catch(e){}
const resolve=k=>{if(BYID[k])return k;const n=String(k).replace(/@\d{4}-\d{2}$/,'');return BYID[n]?n:k};
const fix=o=>{const r={};for(const k in o)r[resolve(k)]=o[k];return r};
st.chk=fix(st.chk);st.got=fix(st.got);st.img=fix(st.img);st.rec=fix(st.rec);for(const x of st.sai)if(x.id)x.id=resolve(x.id);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({chk:st.chk,got:st.got,img:st.img,rec:st.rec,tabs:st.tabs,hide:st.hide,sai:st.sai,p:st.p}))}catch(e){toast('この端末に保存できませんでした')}};

const FAV=!!window.FAVPAGE;
const hid=t=>{let h=2166136261;for(const c of t){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h.toString(36)};
const HID={};for(const o of ALL){o.h=hid(o.id);HID[o.h]=o.id}
const cur=MONTHS.findIndex(M=>M.y===today.getFullYear()&&M.m===today.getMonth()+1);
st.mi=cur>=0?cur:Math.max(0,MONTHS.findIndex(M=>new Date(M.y,M.m,0)>=today));
// 月を開いたときに最初に見せる日：今日か次の入荷日 → 週だけ決まっている週 → 終わった月は最初の日 → 日にち未定
function defSel(){const M=MONTHS[st.mi],D=M.items.filter(o=>o.day).sort((a,b)=>a.day-b.day),W=M.items.filter(o=>o.wk&&!o.day).sort((a,b)=>a.wk-b.wk);
  const wEnd=o=>new Date(M.y,M.m-1,+o.slot.getDate()+(7-o.slot.getDay()));
  const d=D.find(o=>o.slot>=today),w=W.find(o=>wEnd(o)>today),o=(d&&w?(w.wk<d.wk?w:d):d||w)||(st.mi===cur?D[D.length-1]:D[0])||W[0];
  st.sel=o?o.wk:0;st.day=o&&o.day||0}
defSel();
// ★の引き継ぎ：#import=c.<ID>.<ID>…~g.<ID>… のリンクで開くと、お気に入りを今の★に足し合わせる（データはリンクの中だけ。どこにも送らない）
(()=>{const m=location.hash.match(/^#import=([0-9a-z.~cg]+)$/);if(!m)return;
  const part=p=>((m[1].split("~").find(x=>x.startsWith(p+"."))||"").split(".").slice(1)).map(h=>HID[h]).filter(Boolean);
  const c=part("c"),g=part("g");
  history.replaceState(null,"",location.pathname+location.search);
  if(!c.length)setTimeout(()=>toast("引き継ぎのリンクを読み込めませんでした"),300);
  else if(confirm("お気に入り"+c.length+"件（うちゲット済み"+g.length+"件）を取り込みますか？\n今付いている★は消えずに、足し合わせます。")){
    for(const k of c)st.chk[k]=1;for(const k of g)st.got[k]=1;
    save();if(!FAV)location.replace("mypage.html#imported="+c.length);else setTimeout(()=>toast(c.length+"件のお気に入りを取り込みました"),300)}})();

const $=id=>document.getElementById(id);
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>{t.classList.remove('on');t.textContent=''},3500)}
const SVG=(d,s=26)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const STAR=SVG('<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.400 6.4 20.400l1.100-6.300L3 9.700l6.200-.9z"/>');
const KINDS=['橋渡し','確率機','三本爪','二本爪','ペラ輪','Dリング','たこ焼き','オンクレ','その他'];
const yen=n=>Number(n).toLocaleString('ja-JP')+'円';

// 1手の料金。0は「合わせない」（500円で6手などの台）。前からある記録は、金額と手数から読み取る
const priceOf=R=>R&&R.p!==undefined?R.p:R&&R.te&&R.yen?(R.yen===R.te*100?100:R.yen===R.te*200?200:0):st.p;
const saiOf=id=>st.sai.filter(x=>x.id===id);
const saiSum=a=>a.reduce((t,x)=>t+ +x.y,0);

// ゲットした後に残す記録（金額・個数・手数・台の設定・メモ）
function recForm(o){const R=st.rec[o.id]||{},id=esc(o.id);
  return `<h2>ゲットの記録</h2><div class="recf">
  <label>使った金額<span><input type="number" inputmode="numeric" min="0" step="100" data-rec="${id}" data-f="yen" value="${R.yen??''}" aria-label="使った金額（円）">円</span></label>
  <label>手数<span><input type="number" inputmode="numeric" min="0" data-rec="${id}" data-f="te" value="${R.te??''}" aria-label="手数（回）">手</span></label>
  <label>1手の料金<select data-rec="${id}" data-f="p">${[[100,'100円'],[200,'200円'],[0,'その他']].map(([v,t])=>`<option value="${v}"${priceOf(R)===v?' selected':''}>${t}</option>`).join('')}</select></label>
  <label>個数<span><input type="number" inputmode="numeric" min="1" data-rec="${id}" data-f="n" value="${R.n??''}" placeholder="1" aria-label="取った個数">個</span></label>
  <label class="w">台の設定<select data-rec="${id}" data-f="kind"><option value="">選ぶ</option>${KINDS.map(k=>`<option${R.kind===k?' selected':''}>${k}</option>`).join('')}</select></label>
  <label class="w">メモ<input type="text" maxlength="80" data-rec="${id}" data-f="memo" value="${esc(R.memo||'')}" placeholder="例：初期位置から縦ハメで3手"></label></div>`}

const spend=()=>{let t=0,c=0,p=0,pc=0;for(const k in st.got){if(!st.chk[k]||!BYID[k])continue;const R=st.rec[k]||{},n=Math.max(1,+R.n||1);p+=n;if(R.yen){t+=+R.yen;c++;pc+=n}}return {t,c,p,pc}};
const fmt=d=>(d.getMonth()+1)+'/'+d.getDate()+'（'+WD[d.getDay()]+'）';
const workOf=o=>o.ti.replace(/（[^）]*）/g,'').replace(/\s*(Season\s*\d+|死滅回游|[0-9]+期).*$/i,'').replace(/^(劇場版|映画)\s*/,'').trim();
const tnorm=t=>norm(String(t).replace(/^(劇場版|映画)\s*/,'').replace(/[『』「」]/g,''));
const titleHit=(ti,tab)=>{const a=tnorm(ti),b=tnorm(tab);return a.includes(b)||b.includes(a)};
function learnTabs(o){const t=workOf(o);if(t&&!st.tabs.includes(t)&&!st.hide.includes(t)){st.tabs.push(t);return true}return false}
const clean=o=>o.nm.replace(/（[^）]*）/g,'').replace(/[～~〜]/g,' ').trim();
const XSER=['Luminasta','Grandista','GLITTER&GLAMOURS','ESPRESTO','Desktop Cute','Coreful','MOFLOCK','AMP+','AMP＋','AMP','BiCute Bunnies Figure','BiCute Dark Figure','BiCute Ribbons Figure','BiCute','ぬーどるストッパーフィギュアプラス','ぬーどるストッパーフィギュア','ぬーどるストッパー','ムチュートフィギュア','FIGURIZMα','XStellar','ハイプレミアムフィギュア','Vivitフィギュア','SOFVIMATES','Figuno','MAXIMATICPLUS','MAXIMATIC','ワールドコレクタブルフィギュア','-Relax time-','Relax time','Noir Edge Collection','VIBRATION STARS','MATCH MAKERS','BANPRESTO EVOLVE','SOLID EDGE WORKS','-THE出陣-','BATTLE RECORD COLLECTION','G×materia','BoC\'z we/n','BoC\'z','Yumemirize','BRILLIANT','GigantiX','Eternal Romance','THE AMAZING HEROES','おすわりフィギュア','28Fig','HYOKOFIG','忍界造形列伝','BLOOD OF SAIYANS','History Box','CROSS POSING','THEORAMA SOUL','Portrelic','Mometria','パッケージフィギュアコレクション','フィグライフ！','フィグライフ','Core Creature Impact','Trio-Try-iT Figure','melffy figure','XrossLinkMAX フィギュア','One-Seventh Caratフィギュア','SQフィギュア','KING OF ARTIST','#hololive IF','ポージングBIGソフビ','Pose Mateフィギュア','こーどリールフィギュア','ころふぃぎゅ','きゃらごん','プレミアムフィギュア','Fluffy Puffy'];
const JP=/[぀-ヿ㐀-鿿]/;
const GEN=['おおきな','ひっかけ','デスクトップ','モニタートップ','チアリーダー','ALL STARS','ミニライトセット','ゆらゆらソーラー','スケール','リアル','名馬'];
function xq(o){
  let s=o.nm.normalize('NFKC');
  s=s.replace(/\([^)]*\)/g,' ').replace(/【[^】]*】/g,' ').replace(/[～~]([^～~]*)[～~]/g,(m,a)=>/ver\.?\s*$/i.test(a)?' ':' '+a+' ').replace(/\s+as\s+.*$/,' ');
  for(const x of XSER.slice().sort((a,b)=>b.length-a.length)){const k=x.normalize('NFKC');const i=s.toLowerCase().indexOf(k.toLowerCase());if(i>=0)s=s.slice(0,i)+' '+s.slice(i+k.length)}
  s=s.replace(/タイクレ限定|ナムコ限定|ラウンドワン限定|GiGO限定|大阪先行|再登場|Renewal|Special color ver\.?|METALLIC COLOR ver\.?|[Vv]er\.?|[Vv]ol\.?\s*\d+|\d+周年|フィギュア|Figure|figure|スペシャル|[ⅠⅡⅢⅣⅤⅥⅦⅧ]\b|[ⅠⅡⅢⅣⅤⅥⅦⅧ]/g,' ');
  const toks=s.split(/[\s\-–]+/).map(t=>t.replace(/^[・:：!！?？&]+|[・:：!！?？&]+$/g,'')).filter(t=>t&&!/^\d+$/.test(t)&&!/^[A-Z]$/.test(t)&&!/^(I|II|III|IV|V|VI|VII|VIII|IX|X)$/.test(t));
  const jp=toks.map(t=>t.replace(/(?<=[^\x00-\x7f])(?:I{1,3}|IV|VI{0,3}|IX|X)$/,'')).filter(t=>(t.match(/[\u3040-\u30ff\u3400-\u9fff]/g)||[]).filter(c=>!/[ッー]/.test(c)).length>=1);
  const en=toks.flatMap(t=>t.split('・')).filter(t=>/[A-Za-z]/.test(t)&&!JP.test(t)&&!/^(I|II|III|IV|V|VI|VII|VIII|IX|X)$/.test(t));
  let core;
  const jq=jp.filter(t=>!GEN.includes(t)),J=jq.length?jq:jp;
  if(J.length){const last=J[J.length-1],prev=J[J.length-2];core=(prev&&(prev+last).length<=18)?prev+' '+last:last;
    if(en.length&&(o.ti.normalize('NFKC').includes(core)||GEN.includes(core)))core=GEN.includes(core)?en.slice(-2).join(' '):core+' '+en.slice(-2).join(' ')}
  else core=en.slice(-3).join(' ');
  const wt=o.ti.normalize('NFKC').replace(/^(劇場版|映画)\s*/,'').replace(/\([^)]*\)/g,'').split(/-/)[0].trim().split(/\s+/);let wi=0;while(wi<wt.length-1&&!JP.test(wt[wi]))wi++;let w=wt.slice(0,wi+1).join(' ');w=w.replace(/シリーズ$/,'');if(w.includes(' '))w='"'+w+'"';
  if(!core||core.replace(/[^\p{L}\p{N}]/gu,'').length<=3||GEN.includes(core)){core=(w&&!core.includes(w)?w+' ':'')+(core||'')}
  return core.trim()+' (重心 OR #重心情報)';
}
const mer=(o,m)=>'https://jp.mercari.com/search?keyword='+encodeURIComponent(clean(o))+(m==='low'?'&status=on_sale&sort=price&order=asc':'&status=sold_out%7Ctrading&sort=created_time&order=desc')+(P.mp?'&'+P.mp:'');
// ---- 商品の見せ方
const mk=o=>MK[o.mk]||o.mk;
const news=o=>LATEST[o.id]?(LATEST[o.id][0]==='追加'?'新しく追加':LATEST[o.id][0]==='日付変更'?'日付変更 '+LATEST[o.id][5]:LATEST[o.id][0]):'';
const picOf=o=>st.img[o.id]||o.pi;
const img=(o,alt)=>`<img src="${esc(picOf(o))}" alt="${alt?esc(o.nm):''}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('.ph').classList.add('ng')">`;
const star=o=>{const on=!!st.chk[o.id];return `<button type="button" class="star" data-star="${esc(o.id)}" aria-pressed="${on}" aria-label="${esc(o.nm)}をお気に入りに入れる">${STAR}</button>`};
const sub=(o,day)=>[mk(o),day?(/頃/.test(o.date)?'前後する場合あり':''):o.date.replace(/^第/,o.m.slice(5).replace(/^0/,'')+'月第'),o.lm?o.lm[0]:'',o.re].filter(Boolean).map(esc).join('・');
const flag=(o,chg)=>{const a=[chg?(chg[0]==='追加'?'新しく追加':chg[0]+' '+chg[5]):news(o),o.dl?'延期の可能性あり':'',st.got[o.id]&&st.chk[o.id]?'ゲットした':''].filter(Boolean);return a.length?`<b class="flag">${esc(a.join('・'))}</b>`:''};
const tile=(o,day,chg)=>`<div class="tile"><a class="op" href="#p-${o.h}"><span class="ph">${img(o,1)}</span><span class="ti">${esc(o.ti)}</span><span class="nm">${esc(o.nm)}</span></a><div class="mt"><span class="sb">${flag(o,chg)}${sub(o,day)}</span>${star(o)}</div></div>`;
const line=(o,day,chg)=>`<div class="line"><a class="op" href="#p-${o.h}"><span class="ti">${esc(o.ti)}</span><span class="nm">${esc(o.nm)}</span><span class="sb">${flag(o,chg)}${sub(o,day)}</span></a>${star(o)}</div>`;
// 写真のある商品を大きく並べ、写真のない商品は文字だけの一覧にする
function shelf(a,day,chg){const P=a.filter(picOf),N=a.filter(o=>!picOf(o)),c=o=>chg&&chg.get(o);
  return (P.length?`<div class="tiles">${P.map(o=>tile(o,day,c(o))).join('')}</div>`:'')+(N.length?`${P.length?'<h3>公式写真がまだない商品</h3>':''}<div class="lines">${N.map(o=>line(o,day,c(o))).join('')}</div>`:'')}

// ---- 入荷日の画面
const rng=(M,w)=>[...new Set(M.range(w).split('〜'))].join('〜');
const wcount=(M,w)=>M.items.filter(o=>o.wk===w).length;
function calHtml(M){const isCur=st.mi===cur,cnt={},fav={},wk={};for(const o of M.items){if(o.day){cnt[o.day]=(cnt[o.day]||0)+1;if(st.chk[o.id]&&!st.got[o.id])fav[o.day]=1}else if(o.wk)wk[o.wk]=1}
  const row=st.sel||(isCur?Math.floor((today.getDate()+M.rows[0].filter(x=>!x).length-1)/7)+1:1);
  return M.rows.map((r,i)=>`<div class="wk${i+1===row?' on':''}">${r.map((d,j)=>{if(!d)return '<span></span>';const c=cnt[d]||0,on=st.browse&&st.sel===i+1&&(st.day===d),t=isCur&&d===today.getDate();
    return `<button type="button" data-d="${d}" data-w="${i+1}" aria-pressed="${on}"${c||wk[i+1]?'':' disabled'} class="${c?'has':''}" aria-label="${M.m}月${d}日 ${c?c+'件':'入荷なし'}${fav[d]?' お気に入りあり':''}"><small>${t?'今日':WD[j]}</small><b>${d}</b><small>${c?c+'件':''}${fav[d]?'<i>★</i>':''}</small></button>`}).join('')}</div>`).join('')}
const TYS=['フィギュア','ぬいぐるみ','ソフビ','マスコット','雑貨'];
const inTy=o=>!st.ty||(st.ty==='再販'?!!o.re:st.ty==='限定'?!!o.lm:o.ty===st.ty);
function tyHtml(pool){const T=TYS.filter(t=>pool.some(o=>o.ty===t));if(pool.some(o=>o.re))T.push('再販');if(pool.some(o=>o.lm))T.push('限定');
  if(st.ty&&!T.includes(st.ty))st.ty='';
  return T.length>1?['',...T].map(t=>`<button type="button" data-ty="${t}" aria-pressed="${st.ty===t}">${t||'すべて'}</button>`).join(''):''}
const headHtml=(t,s,n)=>`<h1>${esc(t)}${s?`<span>${esc(s)}</span>`:''}</h1><p><b>${n}</b>件</p>`;
function calOnly(){const M=MONTHS[st.mi];st.browse=!st.view;$('cal').innerHTML=calHtml(M)}
function render(){
  if(FAV){renderFav();return}
  const M=MONTHS[st.mi],S=st.view==='search',U=st.view==='upd';
  $('msel').value=String(st.mi);calOnly();
  $('home').classList.toggle('off',!!st.view);$('home').classList.toggle('open',!!st.open);
  $('mtog').textContent=st.open?'1週間だけ見る':'1か月を見る';$('mtog').setAttribute('aria-expanded',String(!!st.open));
  $('whole').innerHTML='この週ぜんぶ'+(st.sel?'<small>'+wcount(M,st.sel)+'件</small>':'');$('whole').setAttribute('aria-pressed',String(!st.view&&!!st.sel&&!st.day));$('whole').disabled=!st.sel||!wcount(M,st.sel);
  $('prev').disabled=st.mi===0&&st.sel<=1;$('next').disabled=st.mi===MONTHS.length-1&&(st.sel===0||st.sel>=M.rows.length);
  $('bsearch').setAttribute('aria-expanded',String(S));$('bsearch').lastChild.textContent=S?'やめる':'探す';
  $('bnews').setAttribute('aria-pressed',String(U));
  $('srch').hidden=!S;
  const nT=wcount(M,0),tb=nT?`日にち未定の${M.m}月の商品を見る（${nT}件）`:'';
  for(const b of document.querySelectorAll('[data-tbd]')){b.hidden=!nT||(!st.view&&!st.sel);b.textContent=tb}
  if(U){renderNews();return}
  if(S){renderSearch();return}
  const D=st.day,W=st.sel;let pool=M.items.filter(o=>o.wk===W);if(D)pool=pool.filter(o=>!o.day||o.day===D);
  $('tyBox').innerHTML=tyHtml(pool);
  const f=o=>st.chk[o.id]&&!st.got[o.id]?0:1,key=o=>o.day||99,a=pool.filter(inTy).sort((x,y)=>key(x)-key(y)||f(x)-f(y));
  const main=D?a.filter(o=>o.day):a.filter(o=>o.day||!W||!a.some(x=>x.day)),rest=a.filter(o=>!main.includes(o));
  if(D){const d=new Date(M.y,M.m-1,D),n=Math.round((d-today)/864e5);$('head').innerHTML=headHtml(M.m+'月'+D+'日',WD[d.getDay()]+'曜日に入荷'+(n===0?'（今日）':n===1?'（明日）':n>1?'（あと'+n+'日）':''),main.length)}
  else $('head').innerHTML=headHtml(W?M.m+'月第'+W+'週':'日にち未定',W?rng(M,W)+'に入荷':M.m+'月中に入荷する予定',main.length+rest.length);
  let h='';
  if(D||!W||!main.some(o=>o.day))h=shelf(main,!!D);
  else for(const d of [...new Set(main.map(o=>o.day))])h+=`<h2>${M.m}月${d}日（${WD[new Date(M.y,M.m-1,d).getDay()]}）</h2>`+shelf(main.filter(o=>o.day===d),1);
  if(rest.length)h+=`<h2>この週のどこかで入荷<small>日にちはまだ決まっていません</small></h2>`+shelf(rest,0);
  $('list').innerHTML=h||'<p class="empty">この週の入荷予定は、まだ見つかっていません。</p>'}
function renderNews(){$('tyBox').innerHTML='';const n=CHANGES[0]?CHANGES[0].list.length:0;
  $('head').innerHTML=headHtml('更新情報',CHANGES[0]?md(CHANGES[0].d)+'の更新':'',n);
  let h='';CHANGES.forEach((c,i)=>{const m=new Map(),gone=[];for(const r of c.list){const o=findItem(r[1],r[2]);if(o)m.set(o,r);else gone.push(r)}
    const cnt={};c.list.forEach(r=>cnt[r[0]]=(cnt[r[0]]||0)+1);
    h+=`<h2>${md(c.d)}<small>${Object.entries(cnt).map(([k,v])=>esc(k)+v+'件').join('・')}</small></h2>`+shelf([...m.keys()],0,m)+(gone.length?'<div class="lines">'+gone.map(r=>`<div class="line"><div class="op"><span class="ti">${esc(r[3])}</span><span class="nm">${esc(r[2])}</span><span class="sb"><b class="flag">${esc(r[0]+' '+r[5])}</b>${esc(MK[r[4]]||r[4])}</span></div></div>`).join('')+'</div>':'')});
  $('list').innerHTML=h||'<p class="empty">まだ更新はありません。日曜と水曜の夜に確認して、追加・日付変更・延期をここにまとめます。</p>'}
const md=d=>{const x=String(d).split('-');return +x[1]+'月'+ +x[2]+'日'};
function renderSearch(){const nq=norm(st.q),fav=Object.keys(st.chk).map(k=>BYID[k]).filter(Boolean),cnt=t=>fav.filter(o=>titleHit(o.ti,t)).length,on=nq||st.tab||st.ty==='再販'||st.ty==='限定';
  const tabs=st.tabs.slice().sort((a,b)=>cnt(b)-cnt(a)),nR=ALL.filter(o=>o.re).length,nL=ALL.filter(o=>o.lm).length;
  $('tabsBox').innerHTML=nq?'':(tabs.length?`<div class="hd"><h2>よく取る作品</h2><button type="button" data-edit>${st.edit?'終わる':'減らす'}</button></div><div class="opts">${tabs.map(t=>`<button type="button" data-tab="${esc(t)}" aria-pressed="${!st.edit&&st.tab===t}">${st.edit?'<s aria-hidden="true">×</s>':''}${esc(t)}<small>${ALL.filter(o=>titleHit(o.ti,t)).length}</small></button>`).join('')}</div>`:'')
    +`<h2>印のある商品</h2><div class="opts"><button type="button" data-all="再販" aria-pressed="${!st.tab&&st.ty==='再販'}">再販・再登場<small>${nR}</small></button><button type="button" data-all="限定" aria-pressed="${!st.tab&&st.ty==='限定'}">オンクレ・店舗限定<small>${nL}</small></button></div>`;
  $('tyBox').innerHTML='';
  if(!on){$('head').innerHTML='';$('list').innerHTML='';return}
  const a=ALL.filter(o=>nq?norm(mk(o)+o.ti+o.nm).includes(nq):st.tab?titleHit(o.ti,st.tab):inTy(o));
  const mEnd=o=>o.slot?(o.day?o.slot:new Date(+o.slot+6*864e5)):new Date(+o.m.slice(0,4),+o.m.slice(5),0);
  const up=a.filter(o=>mEnd(o)>=today).sort((x,y)=>mEnd(x)-mEnd(y)),old=a.filter(o=>mEnd(o)<today).sort((x,y)=>mEnd(y)-mEnd(x));
  $('head').innerHTML=headHtml(nq?'検索の結果':st.tab||(st.ty==='再販'?'再販・再登場':'オンクレ・店舗限定'),'全部の月から',a.length);
  let left=st.max,h='';for(const [t,x] of [['これから入荷',up],['もう入荷した商品',old]]){if(!x.length||left<=0)continue;h+=`<h2>${t}<small>${x.length}件</small></h2>`+shelf(x.slice(0,left));left-=x.length}
  if(a.length>st.max)h+=`<button type="button" class="btn w" data-moreres>つづきを見る（残り${a.length-st.max}件）</button>`;
  $('list').innerHTML=h||`<p class="empty">「${esc(st.q)}」に当てはまる商品はありません。作品名を短くすると見つかることがあります。</p>`}

// ---- 商品の画面（金額カウンター・ゲット・お賽銭・相場へのリンク）
let open=null,backY=0,came=false;const TITLE=document.title;
const whenOf=o=>{const M=MBY[o.m];return o.day?`${M.y===today.getFullYear()||M.y===today.getFullYear()+1&&today.getMonth()>8?'':M.y+'年'}${M.m}月${o.day}日（${WD[o.slot.getDay()]}）${/頃/.test(o.date)?'頃':''}`+(o.slot<today?'に入荷ずみ':'に入荷'):o.wk?`${M.m}月第${o.wk}週（${rng(M,o.wk)}）に入荷`:o.date.replace(/\s/g,'').replace('未定','')+'に入荷（日にちは未定）'};
const lnk=(h,t,sp)=>`<a href="${esc(h)}" target="_blank" rel="noopener${sp?' sponsored':''}">${t}</a>`;
function links(o){const k=encodeURIComponent(clean(o));
  return `<h2>いくらで売り買いされているか</h2><div class="lks">${lnk(mer(o,'sold'),'メルカリ相場を見る（売れた値段）',1)}${lnk(mer(o,'low'),'メルカリ最安値を見る',1)}${lnk('https://auctions.yahoo.co.jp/closedsearch/closedsearch?p='+k,'ヤフオクの落札価格を見る')}${lnk('https://www.suruga-ya.jp/search?search_word='+k,'駿河屋の価格を見る')}</div>
  <h2>取り方と写真</h2><div class="lks">${lnk('https://x.com/search?q='+encodeURIComponent(xq(o))+'&f=live','Xで重心の情報を探す')}${lnk('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(o.nm.replace(/（[^）]*）/g,'')+' '+o.ti+' プライズ'),'ほかの写真を探す')}${o.ps?lnk(o.ps,'公式の商品ページを見る'):''}${o.ws?`<a href="works/${o.ws}.html">${esc(workOf(o)||o.ti)}の入荷をまとめて見る</a>`:''}</div>`}
function counter(o){const id=esc(o.id),R=st.rec[o.id]||{},got=!!st.got[o.id];
  return `<div class="count"><div class="big"><div><h2>${got?'ゲットまでに使った金額':'使った金額'}</h2><output data-o="yen"></output></div><output data-o="te"></output></div>${got?'':`<div class="pr" role="group" aria-label="1手の料金"><span>1手の料金</span><button type="button" data-price="100" data-sid="${id}">100円</button><button type="button" data-price="200" data-sid="${id}">200円</button></div><button type="button" class="plus" data-step="1" data-sid="${id}"></button><button type="button" class="minus" data-step="-1" data-sid="${id}"></button>`}</div>`}
function renderItem(){const o=BYID[open],on=!!st.chk[o.id],got=on&&!!st.got[o.id],id=esc(o.id),p=st.img[o.id];
  $('item').className='item'+(on?' small':'');
  $('item').innerHTML=`<button type="button" class="bk" data-back>${SVG('<path d="m15 5-7 7 7 7"/>',20)}一覧に戻る</button>
  <div class="cols"><div class="pcol">${!p&&o.pi?`<a class="ph" href="${esc(o.ps)}" target="_blank" rel="noopener" title="押すと大きく見る" data-zoom="${esc(o.pi)}" data-site="${esc(o.pn)}">${img(o,1)}</a><p class="src">写真の出典：<a href="${esc(o.ps)}" target="_blank" rel="noopener">${esc(o.pn)}</a></p>`:`${p?`<span class="ph">${img(o,1)}</span>`:''}<label class="addp">${p?'写真を選び直す':'自分の写真を付ける'}<input type="file" accept="image/*" data-img="${id}"></label>`}</div>
  <div class="icol"><p class="ti">${esc(o.ti)}</p><h1>${esc(o.nm)}</h1><p class="when">${esc(whenOf(o))}</p><p class="sb">${flag(o)}${[mk(o),o.ty,o.lm?o.lm[0]:'',o.re].filter(Boolean).map(esc).join('・')}</p>
  ${on?`${counter(o)}<div data-sl></div>${got?`${recForm(o)}<a class="btn pri w" href="mypage.html#report-${o.h}">Xでゲット報告する</a><button type="button" class="txt" data-got="${id}">ゲットを取り消す</button>`:`<div class="two"><button type="button" class="btn" data-got="${id}">ゲットした</button><button type="button" class="btn" data-sai="${id}">お賽銭にする</button></div><p class="note">「お賽銭にする」は、取れずにあきらめた金額をメモして0円に戻します。</p>`}<button type="button" class="txt" data-star="${id}">お気に入りから外す</button>`
    :`<button type="button" class="btn pri w xl" data-star="${id}">お気に入りに入れて金額を数える</button>`}
  ${links(o)}</div></div>`;
  if(on)sync(o.id)}
// 金額の表示をそろえる（入力中の欄を作り直さないよう、変わった所だけ書き換える）
function sync(id){if(open!==id)return;const B=$('item'),R=st.rec[id]||{},p=priceOf(R),q=p||100,s=k=>B.querySelector(k);if(!s('.count'))return;
  s('[data-o=yen]').innerHTML=Number(R.yen||0).toLocaleString('ja-JP')+'<small>円</small>';s('[data-o=te]').innerHTML=(R.te||0)+'<small>手</small>';
  B.querySelectorAll('[data-price]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.price===p)));
  const pl=s('[data-step="1"]');if(pl){pl.innerHTML=(p?'1手ぶん足す':'100円足す')+(p?'<small>＋'+q+'円</small>':'');const mi=s('[data-step="-1"]');mi.textContent=p?'1手ぶん戻す':'100円戻す';mi.disabled=!R.yen&&!R.te;s('[data-sai]').disabled=!R.yen}
  for(const i of B.querySelectorAll('[data-rec]')){const f=i.dataset.f;if(f==='yen'||f==='te')i.value=R[f]??'';else if(f==='p')i.value=String(p)}
  const a=saiOf(id);s('[data-sl]').innerHTML=a.length?`<p class="sl">この景品のお賽銭 <b>${yen(saiSum(a))}</b>${a.length>1?'（'+a.length+'回）':''}<button type="button" data-saiback="${esc(id)}">取り消す</button></p>`:''}
function showRec(id){const R=st.rec[id]||{};if(!Object.keys(R).some(k=>k!=='p'&&k!=='b')&&R.p===undefined)delete st.rec[id];save();sync(id);if(FAV)renderFav()}

// ---- 画面の切り替え。商品の画面は #p-… なので、スマホの「戻る」でも一覧に戻れる
function route(){const h=location.hash.slice(1),m=h.match(/^p-([0-9a-z]+)$/),was=open;
  if(m&&HID[m[1]]){if(!was)backY=scrollY;came=came||!!route.n;route.n=1;open=HID[m[1]];$('home').hidden=true;$('item').hidden=false;document.body.classList.add('initem');renderItem();document.title=BYID[open].nm+' | プライズカレンダー';scrollTo(0,0);return}
  open=null;route.n=1;came=false;$('item').hidden=true;$('item').innerHTML='';$('home').hidden=false;document.body.classList.remove('initem');document.title=TITLE;
  const i=MONTHS.findIndex(M=>M.id===h);
  if(!FAV&&h==='news'){if(!was){st.view='upd'}}
  else if(!FAV&&i>=0&&!was){st.mi=i;st.view='';st.ty='';defSel()}
  render();
  if(FAV&&/^report/.test(h)&&$('report')){$('report').open=true;const r=HID[h.slice(7)];if(r&&st.got[r])repList(r);setTimeout(()=>$('report').scrollIntoView({block:'start'}),50);return}
  if(FAV&&/^imported=/.test(h)){const n=parseInt(h.slice(9),10)||0;history.replaceState(null,'',location.pathname);setTimeout(()=>toast(n+'件のお気に入りを取り込みました'),200)}
  if(was)scrollTo(0,backY)}
const setHash=()=>{try{history.replaceState(null,'',st.mi===cur?location.pathname+location.search:'#'+MONTHS[st.mi].id)}catch(e){}};
const pick=(w,d)=>{st.sel=w;st.day=d||0;st.view='';st.ty='';setHash();render()};
if(!FAV){
  $('msel').innerHTML=MONTHS.map((M,i)=>`<option value="${i}">${M.y}年${M.m}月（${M.items.length}件）</option>`).join('');
  $('msel').addEventListener('change',e=>{st.mi=+e.target.value;st.view='';st.ty='';defSel();setHash();render()});
  $('mtog').addEventListener('click',()=>{st.open=!st.open;render()});
  $('cal').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const d=+b.dataset.d,w=+b.dataset.w;st.open=false;pick(w,b.classList.contains('has')?d:0)});
  $('whole').addEventListener('click',()=>pick(st.sel,0));
  const go=s=>{let M=MONTHS[st.mi],w=st.sel;if(!w)w=s>0?M.rows.length+1:M.rows.length;else w+=s;
    if(w<1){if(!st.mi)return;st.mi--;w=MONTHS[st.mi].rows.length}else if(w>M.rows.length){if(st.mi>=MONTHS.length-1)return;st.mi++;w=1}
    M=MONTHS[st.mi];const a=M.items.filter(o=>o.wk===w&&o.day).sort((x,y)=>x.day-y.day),f=a.find(o=>o.slot>=today)||a[0];pick(w,f?f.day:0)};
  $('prev').addEventListener('click',()=>go(-1));$('next').addEventListener('click',()=>go(1));
  document.querySelectorAll('[data-tbd]').forEach(b=>b.addEventListener('click',()=>{pick(0,0);$('head').scrollIntoView({block:'center'})}));
  $('bsearch').addEventListener('click',()=>{const on=st.view!=='search';st.view=on?'search':'';st.q=st.tab=st.ty='';st.max=120;$('q').value='';if(location.hash)setHash();render();scrollTo(0,0);if(on)$('q').focus()});
  $('bnews').addEventListener('click',()=>{const on=st.view!=='upd';st.view=on?'upd':'';st.ty='';if(location.hash)setHash();render();scrollTo(0,0)});
  $('q').addEventListener('input',e=>{st.q=e.target.value;st.tab='';st.ty='';st.max=120;render()});
  $('tyBox').addEventListener('click',e=>{const b=e.target.closest('[data-ty]');if(!b)return;st.ty=b.dataset.ty;render()});
  $('tabsBox').addEventListener('click',e=>{if(e.target.closest('[data-edit]')){st.edit=!st.edit;st.tab='';render();return}
    const al=e.target.closest('[data-all]');if(al){const t=al.dataset.all;st.tab='';st.ty=st.ty===t?'':t;st.max=120;render();return}
    const b=e.target.closest('[data-tab]');if(!b)return;const t=b.dataset.tab;
    if(st.edit){st.tabs=st.tabs.filter(x=>x!==t);if(!st.hide.includes(t))st.hide.push(t);save();render();return}
    st.ty='';st.max=120;st.tab=st.tab===t?'':t;render()});
}
document.addEventListener('click',e=>{const T=s=>e.target.closest(s);let b;
  if(T('[data-moreres]')){st.max+=240;render();return}
  if(T('[data-back]')){if(came)history.back();else{history.replaceState(null,'',location.pathname+location.search);route();scrollTo(0,0)}return}
  if(b=T('[data-step]')){stepRec(b.dataset.sid,+b.dataset.step);return}
  if(b=T('[data-price]')){setRec(b.dataset.sid,'p',b.dataset.price);return}
  if(b=T('[data-sai]')){toSai(b.dataset.sai);return}
  if(b=T('[data-saiback]')){backSai(b.dataset.saiback);return}
  if(b=T('[data-got]')){const i=b.dataset.got;if(st.got[i])delete st.got[i];else st.got[i]=Date.now();save();renderItem();if(FAV)renderFav();toast(st.got[i]?'ゲットおめでとうございます。記録しました':'ゲットを取り消しました');return}
  if(b=T('[data-star]')){const i=b.dataset.star;let msg='お気に入りから外しました';
    if(st.chk[i]){delete st.chk[i];delete st.got[i]}else{st.chk[i]=1;msg='お気に入りに入れました';if(BYID[i])learnTabs(BYID[i])}save();if(!(open&&st.chk[i]))toast(msg);
    if(open){renderItem();if(FAV)renderFav();return}
    if(FAV){renderFav();return}
    b.setAttribute('aria-pressed',String(!!st.chk[i]));calOnly()}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.rec){setRec(t.dataset.rec,t.dataset.f,t.value);return}
  const f=t.dataset.img&&t.files&&t.files[0];if(!f)return;const i=t.dataset.img;
  const url=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{const S=400,c=document.createElement('canvas'),r=Math.max(S/im.width,S/im.height),w=im.width*r,h=im.height*r;
    c.width=S;c.height=S;c.getContext('2d').drawImage(im,(S-w)/2,(S-h)/2,w,h);URL.revokeObjectURL(url);
    st.img[i]=c.toDataURL('image/jpeg',.75);save();if(open)renderItem();if(FAV)renderFav()};
  im.onerror=()=>toast('この画像は読み込めませんでした');im.src=url});

// ---- お気に入りの画面
const recNote=o=>{const R=st.rec[o.id]||{},s=saiSum(saiOf(o.id));return [R.n>1?R.n+'個':'',R.yen?yen(R.yen):'',R.te?R.te+'手':'',R.kind||'',s?'お賽銭 '+yen(s):''].filter(Boolean).join('・')};
function favRow(o){const n=recNote(o);return `<a class="fr" href="#p-${o.h}"><span class="ph${picOf(o)?'':' no'}">${picOf(o)?img(o):'写真なし'}</span><span class="fx"><span class="ti">${esc(o.ti)}</span><span class="nm">${esc(o.nm)}</span><span class="nt">${st.got[o.id]?'':esc(o.wk&&!o.day?+o.m.slice(5)+'月'+'第'+o.wk+'週':o.date)+(/未定|中旬/.test(o.date)?'':' 入荷')}${n?(st.got[o.id]?'':'　')+esc(n):''}</span></span></a>`}
function renderFav(){const f=Object.keys(st.chk).map(k=>BYID[k]).filter(Boolean).sort((a,b)=>(a.slot||9e15)-(b.slot||9e15)),nx=f.filter(o=>!st.got[o.id]),gt=f.filter(o=>st.got[o.id]).reverse(),sp=spend(),s=saiSum(st.sai);
  $('sum').innerHTML=`<div><h2>取るのに使った</h2><p class="n ac">${sp.t.toLocaleString('ja-JP')}<small>円</small></p><p>${sp.p}個ゲット${sp.c?'・1個あたり'+yen(Math.round(sp.t/sp.pc)):''}</p></div><div><h2>お賽銭</h2><p class="n">${s.toLocaleString('ja-JP')}<small>円</small></p><p>${s?'合わせて'+yen(sp.t+s):'取れずにあきらめた分'}</p></div>`;
  $('list').innerHTML=(f.length?'':'<p class="empty">気になる商品の星を押すと、ここに並びます。<a href="index.html">入荷日の一覧を見る</a></p>')+(nx.length?`<h2>これから取りに行く<small>${nx.length}件</small></h2><div class="frs">${nx.map(favRow).join('')}</div>`:'')+(gt.length?`<h2>ゲットした<small>${gt.length}件</small></h2><div class="frs">${gt.map(favRow).join('')}</div>`:'');
  const g=$('fbox').querySelector('.gtab'),op=g&&g.open;$('fbox').innerHTML=gotTable();const g2=$('fbox').querySelector('.gtab');if(op&&g2)g2.open=true;
  saiList();repList()}

function gotRows(){return Object.keys(st.got).filter(k=>st.chk[k]&&BYID[k]).map(k=>{const o=BYID[k],R=st.rec[k]||{};return {o,R,n:Math.max(1,+R.n||1)}}).sort((a,b)=>(a.o.slot||9e15)-(b.o.slot||9e15))}
function gotTable(){const rows=gotRows();if(!rows.length)return '';
  return `<details class="gtab"><summary>取ったプライズの一覧（${rows.length}種類・${rows.reduce((a,r)=>a+r.n,0)}個）</summary><div class="kt"><table><thead><tr><th>入荷</th><th>作品</th><th>商品</th><th>個数</th><th>金額</th><th>手数</th><th>台</th><th>メモ</th></tr></thead><tbody>${rows.map(({o,R,n})=>`<tr><td>${esc(o.date)}</td><td>${esc(o.ti)}</td><td>${esc(o.nm)}</td><td>${n}</td><td>${R.yen?yen(R.yen):''}</td><td>${R.te||''}</td><td>${esc(R.kind||'')}</td><td>${esc(R.memo||'')}</td></tr>`).join('')}</tbody></table></div><button class="btn" type="button" id="csv">表をCSVで保存（Excel・スプレッドシート用）</button></details>`}
function gotCsv(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const L=[['入荷','メーカー','作品','商品','個数','金額','手数','台','メモ'].map(q).join(',')].concat(gotRows().map(({o,R,n})=>[o.date,MK[o.mk]||o.mk,o.ti,o.nm,n,R.yen||'',R.te||'',R.kind||'',R.memo||''].map(q).join(',')));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+L.join('\r\n')],{type:'text/csv'}));a.download='prize-get.csv';document.body.append(a);a.click();a.remove()}
if(window.FAVPAGE)document.addEventListener('click',e=>{if(e.target.id==='csv')gotCsv()});
function setRec(id,f,v){const R=st.rec[id]||(st.rec[id]={}),p0=priceOf(R);
  v=String(v).trim();if(f==='p'){v=+v;R.p=v;if(v)st.p=v;link(R,p0)}else{if(f==='yen'||f==='te'||f==='n'){v=v===''?'':Math.max(0,Math.round(+v)||0)}if(v===''||v===0&&f==='te'||f==='n'&&v<=1)delete R[f];else R[f]=v;
  if(f==='yen'||f==='te'){R.p=p0;R.b=f==='yen'?'y':'t';link(R,p0)}}
  showRec(id)}
// 金額と手数をそろえる。最後に入れたほう（b: y=金額 / t=手数・ボタン）を元にする
function link(R,p0){const p=R.p;if(!p)return;const y=R.b==='y'||!R.te&&R.b!=='t'||(R.p!==p0&&R.yen&&R.yen!==(R.te||0)*p0&&p0>0);
  if(y){if(!R.yen){delete R.te;return}const t=Math.floor(R.yen/p);if(t)R.te=t;else delete R.te;if(R.yen%p)toast(yen(R.yen)+'は1手'+p+'円で割り切れないので、手数は'+t+'手にしました')}
  else if(R.te)R.yen=R.te*p;else{delete R.yen}}
function stepRec(id,d){const R=st.rec[id]||(st.rec[id]={}),p=priceOf(R);
  if(!p){const v=Math.max(0,(+R.yen||0)+d*100);if(v)R.yen=v;else delete R.yen;showRec(id);return}
  const t=Math.max(0,(R.te||Math.floor((+R.yen||0)/p))+d),y=Math.max(0,(+R.yen||(R.te||0)*p)+d*p);
  R.p=p;R.b='t';if(t)R.te=t;else delete R.te;if(t&&y)R.yen=y;else delete R.yen;showRec(id)}
function toSai(id){const R=st.rec[id],o=BYID[id];if(!R||!R.yen||!o)return;
  st.sai.push({id,nm:o.nm,ti:o.ti,d:ymd(new Date()),y:R.yen,t:R.te||0,p:priceOf(R)});const y=R.yen;delete R.yen;delete R.te;delete R.b;showRec(id);toast(yen(y)+'をお賽銭にメモしました。金額は0に戻しました')}
function backSai(id){let i=-1;st.sai.forEach((x,j)=>{if(x.id===id)i=j});if(i<0)return;const x=st.sai.splice(i,1)[0],R=st.rec[id]||(st.rec[id]={});
  R.yen=(+R.yen||0)+ +x.y;const t=(R.te||0)+(+x.t||0);if(t)R.te=t;R.p=R.yen===t*100?100:R.yen===t*200?200:0;R.b='t';showRec(id);toast('お賽銭を取り消して、金額を戻しました')}
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// Xへのゲット報告。✓ を付けた商品だけから選ぶ。金額・手数・台の設定は記録から入る（メモは入れない）
const xl=t=>{let n=0;for(const p of t.split(/(https?:\/\/\S+)/)){if(/^https?:\/\//.test(p)){n+=23;continue}for(const c of p)n+=/[\u0000-\u10ff\u2000-\u200d\u2010-\u201f\u2032-\u2037]/.test(c)?1:2}return n};
let repSig='';
function repText(id){const o=BYID[id],R=st.rec[id]||{},E=$('rform').elements,s=E.shop.value.trim(),c=E.say.value.trim(),w=workOf(o);
  const info=[R.n>1?R.n+'個':'',R.yen?yen(R.yen):'',R.te?R.te+'手':'',R.kind&&R.kind!=='その他'?R.kind:''].filter(Boolean).join('・');
  const tag='#'+w.normalize('NFKC').replace(/[^\p{L}\p{N}_]/gu,'');
  return ['【ゲット報告🎉】',o.ti,o.nm.replace(/（[^）]*）/g,'').trim(),'',...(info?[info+'でゲット！']:[]),...(s?['📍'+s]:[]),...(c?[c]:[]),'','新作の入荷日はここで管理してます👇','https://clawdrunker.github.io/',['#プライズカレンダー','#クレーンゲーム',...(tag.length>1?[tag]:[]),'#ゲットしました'].join(' ')].join('\n')}
function repLink(){const t=$('rx').value,n=xl(t);$('rl').textContent='文字数（Xの数え方）：'+n+' / 280'+(n>280?'　長すぎます。ひとことを短くしてください':'');$('ra').href='https://x.com/intent/post?text='+encodeURIComponent(t)}
function repList(pick){const f=$('rform');if(!f)return;const E=f.elements,a=gotRows().map(r=>r.o).sort((x,y)=>(+st.got[y.id]||0)-(+st.got[x.id]||0)||(y.slot||0)-(x.slot||0)),cur=pick||E.g.value;
  $('rnone').hidden=!!a.length;f.hidden=!a.length;if(!a.length){repSig='';return}
  E.g.innerHTML=a.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.nm)+'｜'+esc(o.ti)+'</option>').join('');if(a.some(o=>o.id===cur))E.g.value=cur;
  const t=repText(E.g.value);if(t!==repSig){repSig=t;$('rx').value=t;repLink()}}
if($('rform')){$('rform').addEventListener('input',e=>{if(e.target.id==='rx')repLink();else repList()});$('rform').addEventListener('submit',e=>e.preventDefault());
  $('rc').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('rx').value);toast('投稿文をコピーしました')}catch(e){$('rx').select()}})}
// お賽銭（取れずにあきらめた分）の一覧とメモ。マイページだけ
function saiList(){const b=$('slist');if(!b)return;const m=ymd(new Date()).slice(0,7),a=st.sai.map((x,i)=>({x,i})).sort((p,q)=>String(q.x.d).localeCompare(String(p.x.d))||q.i-p.i);
  $('ssum').innerHTML=a.length?`今月 <b>${yen(saiSum(st.sai.filter(x=>String(x.d).startsWith(m))))}</b> ・ 全部で <b>${yen(saiSum(st.sai))}</b>（${a.length}回）`:'まだありません。取れずにあきらめた分を、ここにメモできます。';
  b.innerHTML=a.map(({x,i})=>`<li><span class="d">${esc(String(x.d).slice(5).replace('-','/').replace(/^0/,'').replace('/0','/'))}</span><span class="m">${esc(x.nm||x.memo||'メモなし')}</span><span class="y">${yen(x.y)}${x.t?'<small>'+(+x.t)+'手</small>':''}</span><button type="button" data-sdel="${i}" aria-label="このお賽銭を消す">×</button></li>`).join('');
  $('scsv').hidden=!a.length}
if(window.FAVPAGE&&$('sform')){const F=$('sform'),E=F.elements;E.d.value=ymd(new Date());E.p.value=String(st.p);let last='y';
  const li=()=>{const p=+E.p.value;if(!p)return;if(last==='y')E.t.value=E.y.value?Math.floor(+E.y.value/p)||'':'';else E.y.value=E.t.value?+E.t.value*p:''};
  E.y.addEventListener('input',()=>{last='y';li()});E.t.addEventListener('input',()=>{last='t';li()});E.p.addEventListener('change',li);
  F.addEventListener('submit',e=>{e.preventDefault();const y=Math.round(+E.y.value)||0;if(y<=0){toast('金額を入れてください');return}
    st.sai.push({nm:'',memo:E.memo.value.trim().slice(0,80),d:/^\d{4}-\d\d-\d\d$/.test(E.d.value)?E.d.value:ymd(new Date()),y,t:Math.max(0,Math.round(+E.t.value)||0),p:+E.p.value});if(+E.p.value)st.p=+E.p.value;
    save();render();E.y.value=E.t.value=E.memo.value='';toast(yen(y)+'をお賽銭にメモしました')});
  $('slist').addEventListener('click',e=>{const b=e.target.closest('[data-sdel]');if(!b)return;
    if(!b.dataset.c){b.dataset.c=1;b.textContent='消す';setTimeout(()=>{if(b.isConnected){b.textContent='×';delete b.dataset.c}},3000);return}
    st.sai.splice(+b.dataset.sdel,1);save();render();toast('お賽銭のメモを消しました')});
  $('scsv').addEventListener('click',()=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const T=[['日付','作品','景品・メモ','金額','手数'].map(q).join(',')].concat(st.sai.map(x=>[x.d,x.ti||'',x.nm||x.memo||'',x.y,x.t||''].map(q).join(',')));
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+T.join('\r\n')],{type:'text/csv'}));a.download='osaisen.csv';document.body.append(a);a.click();a.remove()})}
const favs=()=>Object.keys(st.chk).filter(k=>BYID[k]&&!st.got[k]).sort((a,b)=>(BYID[a].slot||9e15)-(BYID[b].slot||9e15));
if($("send"))$("send").addEventListener("click",async()=>{
  const c=Object.keys(st.chk).filter(k=>BYID[k]);if(!c.length){toast("★を付けた商品がまだありません");return}
  const g=c.filter(k=>st.got[k]);
  const url=location.origin+location.pathname.replace(/[^/]*$/,"")+"#import=c."+c.map(hid).join(".")+(g.length?"~g."+g.map(hid).join("."):"");
  const text="プライズカレンダーの★"+c.length+"件を引き継ぐリンクです。移したい端末でこのリンクを開いてください。";
  if(navigator.share){try{await navigator.share({title:"★の引き継ぎ",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(url);toast("リンクをコピーしました。移したい端末で開いてください")}catch(e){prompt("このリンクをコピーして、移したい端末で開いてください",url)}
});
if($('copy'))$('copy').addEventListener('click',async()=>{const ids=favs();if(!ids.length){toast('☆を付けた商品がまだありません');return}
  const txt='【プライズ 入荷メモ】\n'+ids.map(k=>{const o=BYID[k];return `・${o.date}｜${MK[o.mk]}｜${o.ti}｜${o.nm}`}).join('\n');
  try{await navigator.clipboard.writeText(txt);toast(ids.length+'件をコピーしました')}catch(e){toast('コピーできませんでした')}});
if($('ics'))$('ics').addEventListener('click',()=>{const ids=favs().filter(k=>BYID[k].slot);if(!ids.length){toast('日付か週が決まっている★の商品がありません');return}
  const pad=n=>String(n).padStart(2,'0'),f=d=>d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate()),ie=t=>String(t).replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');
  const ev=ids.map(k=>{const o=BYID[k],e=new Date(o.slot);e.setDate(e.getDate()+(o.day?1:7-o.slot.getDay()));
    return ['BEGIN:VEVENT','UID:'+hid(k)+'@prize-calendar','DTSTAMP:'+f(today)+'T000000Z','DTSTART;VALUE=DATE:'+f(o.slot),'DTEND;VALUE=DATE:'+f(e),'SUMMARY:'+ie('入荷 '+o.nm),'DESCRIPTION:'+ie((MK[o.mk]||'')+' / '+o.ti+' / '+o.date+(o.day?'':'（週の目安）')),'END:VEVENT'].join('\r\n')});
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//prize-calendar//JA','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n');
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));a.download='prize-favorites.ics';document.body.appendChild(a);a.click();a.remove();toast(ids.length+'件をカレンダー用ファイルにしました')}catch(e){toast('ファイルを作れませんでした')}});
if($('clear'))$('clear').addEventListener('click',()=>{if(!Object.keys(st.chk).length)return;const b=$('clear');
  if(b.dataset.c){st.chk={};st.got={};save();render();b.textContent='★をすべて外す';delete b.dataset.c;toast('★を外しました')}
  else{b.dataset.c=1;b.textContent='もう一度押すと全解除';setTimeout(()=>{b.textContent='★をすべて外す';delete b.dataset.c},3000)}});
for(const k in st.chk)if(BYID[k])learnTabs(BYID[k]);
window.addEventListener('hashchange',route);
route();
}
