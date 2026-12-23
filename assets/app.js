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
    const o={id,m:key,day,wk,mk:x.mk,ti:x.ti,nm:x.nm,dl:x.dl?1:0,ty:x.ty||'フィギュア',re:x.re||'',lm:x.lm||null,pi:x.pi||'',ps:x.ps||'',pn:x.pn||''};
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
let st={ty:'',tab:'',mi:0,sel:null,q:'',only:false,view:'',chk:{},got:{},img:{},rec:{},tabs:[],hide:[],edit:false,gonly:false,sai:[],p:100};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){for(const k of ['chk','got','img','rec'])if(s[k]&&typeof s[k]==='object')st[k]=s[k];for(const k of ['tabs','hide'])if(Array.isArray(s[k]))st[k]=s[k].filter(x=>typeof x==='string');if(Array.isArray(s.sai))st.sai=s.sai.filter(x=>x&&typeof x==='object'&&+x.y>0);if(s.p===200)st.p=200}}catch(e){}
const resolve=k=>{if(BYID[k])return k;const n=String(k).replace(/@\d{4}-\d{2}$/,'');return BYID[n]?n:k};
const fix=o=>{const r={};for(const k in o)r[resolve(k)]=o[k];return r};
st.chk=fix(st.chk);st.got=fix(st.got);st.img=fix(st.img);st.rec=fix(st.rec);for(const x of st.sai)if(x.id)x.id=resolve(x.id);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({chk:st.chk,got:st.got,img:st.img,rec:st.rec,tabs:st.tabs,hide:st.hide,sai:st.sai,p:st.p}))}catch(e){toast('この端末に保存できませんでした')}};
const hid=t=>{let h=2166136261;for(const c of t){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h.toString(36)};
const cur=MONTHS.findIndex(M=>M.y===today.getFullYear()&&M.m===today.getMonth()+1);
st.mi=cur>=0?cur:Math.max(0,MONTHS.findIndex(M=>new Date(M.y,M.m,0)>=today));
const fromHash=()=>{const h=location.hash.slice(1);const i=MONTHS.findIndex(M=>M.id===h);if(i>=0){st.mi=i;st.sel=defSel(MONTHS[i]);st.view='';st.only=false;st.tab=''}};
const defSel=M=>{const up=M.items.filter(o=>o.slot&&o.slot>=today).sort((a,b)=>a.slot-b.slot)[0];if(up)return up.wk;const w=M.items.find(o=>o.wk);return w?w.wk:0};
st.sel=defSel(MONTHS[st.mi]);fromHash();
// ★の引き継ぎ：#import=c.<ID>.<ID>…~g.<ID>… のリンクで開くと、お気に入りを今の★に足し合わせる（データはリンクの中だけ。どこにも送らない）
(()=>{const m=location.hash.match(/^#import=([0-9a-z.~cg]+)$/);if(!m)return;
  const H={};for(const o of ALL)H[hid(o.id)]=o.id;
  const part=p=>((m[1].split("~").find(x=>x.startsWith(p+"."))||"").split(".").slice(1)).map(h=>H[h]).filter(Boolean);
  const c=part("c"),g=part("g");
  if(!c.length)setTimeout(()=>toast("引き継ぎのリンクを読み込めませんでした"),300);
  else if(confirm("お気に入り"+c.length+"件（うちゲット済み"+g.length+"件）を取り込みますか？\n今付いている★は消えずに、足し合わせます。")){
    for(const k of c)st.chk[k]=1;for(const k of g)st.got[k]=1;
    save();st.only=true;setTimeout(()=>toast(c.length+"件のお気に入りを取り込みました"),300)}
  history.replaceState(null,"",location.pathname+location.search)})();

const $=id=>document.getElementById(id);
let tt;function toast(m){$('toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',3500)}
const STAR='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>';
const GOT='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const PIC='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>';
const KINDS=['橋渡し','確率機','三本爪','二本爪','ペラ輪','Dリング','たこ焼き','オンクレ','その他'];
const yen=n=>'¥'+Number(n).toLocaleString('ja-JP');
const recLine=R=>{const a=[R.n>1?R.n+'個':'',R.yen?yen(R.yen):'',R.te?R.te+'手':'',R.kind||''].filter(Boolean);return a.length?a.join('・')+'でゲット':'ゲット記録をつける'};
// 写真の下のカウンター。1回押すと1手ぶん（100円か200円）進み、金額と手数がいつも合う。遊んでいる最中（★だけの商品）でも、ゲット後でも使える
const yenOut=R=>R&&R.yen?yen(R.yen):'¥0';
// 1手の料金。0は「合わせない」（500円で6手などの台）。前からある記録は、金額と手数から読み取る
const priceOf=R=>R&&R.p!==undefined?R.p:R&&R.te&&R.yen?(R.yen===R.te*100?100:R.yen===R.te*200?200:0):st.p;
const saiOf=id=>st.sai.filter(x=>x.id===id);
const saiSum=a=>a.reduce((t,x)=>t+ +x.y,0);
const saiLine=id=>{const a=saiOf(id);return a.length?`<div class="sl">お賽銭 <b>${yen(saiSum(a))}</b>${a.length>1?'（'+a.length+'回）':''}<button type="button" data-saiback="${esc(id)}">取り消す</button></div>`:''};
const stepper=o=>{const id=esc(o.id),R=st.rec[o.id]||{},p=priceOf(R),q=p||100;return `<div class="stp" data-stp="${id}"><output aria-label="使った金額と手数"><b data-o="yen">${yenOut(R)}</b><small data-o="te">${R.te||0}手</small></output><div class="pr" role="group" aria-label="1手の料金"><button type="button" data-price="100" data-sid="${id}" aria-pressed="${p===100}">100円</button><button type="button" data-price="200" data-sid="${id}" aria-pressed="${p===200}">200円</button></div><button type="button" class="pl" data-step="1" data-sid="${id}">＋${q}円</button><button type="button" data-step="-1" data-sid="${id}">−${q}円</button><button type="button" class="sai" data-sai="${id}"${R.yen&&!st.got[o.id]?'':' hidden'}>お賽銭にする</button></div>`};
function recForm(o){const R=st.rec[o.id]||{},id=esc(o.id),has=R.yen||R.te||R.kind;
  return `<details class="rec"${has?'':' open'}><summary data-sum="${id}">${esc(recLine(R))}</summary><div class="recf">
  <label>使った金額<span><input type="number" inputmode="numeric" min="0" step="100" data-rec="${id}" data-f="yen" value="${R.yen??''}" aria-label="使った金額（円）">円</span></label>
  <label>個数<span><input type="number" inputmode="numeric" min="1" data-rec="${id}" data-f="n" value="${R.n??''}" placeholder="1" aria-label="取った個数">個</span></label>
  <label>手数<span><input type="number" inputmode="numeric" min="0" data-rec="${id}" data-f="te" value="${R.te??''}" aria-label="手数（回）">手</span></label>
  <label>1手の料金<select data-rec="${id}" data-f="p">${[[100,'100円'],[200,'200円'],[0,'その他']].map(([v,t])=>`<option value="${v}"${priceOf(R)===v?' selected':''}>${t}</option>`).join('')}</select></label>
  <label>台の設定<select data-rec="${id}" data-f="kind"><option value="">選ぶ</option>${KINDS.map(k=>`<option${R.kind===k?' selected':''}>${k}</option>`).join('')}</select></label>
  <label class="w">メモ<input type="text" maxlength="80" data-rec="${id}" data-f="memo" value="${esc(R.memo||'')}" placeholder="例：初期位置から縦ハメで3手"></label>${window.FAVPAGE?`<button class="btn w" type="button" data-report="${id}">Xでゲット報告する</button>`:''}</div></details>`}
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
function links(o){const k=encodeURIComponent(clean(o));
  return `<a class="lk" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(o.nm.replace(/（[^）]*）/g,'')+' '+o.ti+' プライズ')}" target="_blank" rel="noopener">画像 ↗</a><a class="lk" href="${esc(mer(o,'sold'))}" target="_blank" rel="noopener sponsored">メルカリ相場 ↗</a><a class="lk" href="${esc(mer(o,'low'))}" target="_blank" rel="noopener sponsored">メルカリ最安値 ↗</a><a class="lk" href="https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${k}" target="_blank" rel="noopener">ヤフオク落札 ↗</a><a class="lk" href="https://www.suruga-ya.jp/search?search_word=${k}" target="_blank" rel="noopener">駿河屋 ↗</a><a class="lk" href="https://x.com/search?q=${encodeURIComponent(xq(o))}&f=live" target="_blank" rel="noopener" title="${esc(xq(o))}">Xで重心 ↗</a>`}
function card(o,chg){
  const L=chg||LATEST[o.id],on=!!st.chk[o.id],got=on&&!!st.got[o.id],im=st.img[o.id];
  return `<div class="card${got?' gotc':''}"><div class="lft">${!im&&o.pi?`<div class="imgw"><a class="img off" href="${esc(o.ps)}" target="_blank" rel="noopener" title="タップで大きく見る" data-zoom="${esc(o.pi)}" data-site="${esc(o.pn)}"><img src="${esc(o.pi)}" alt="${esc(o.nm)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.imgw').classList.add('ng')"></a><a class="src" href="${esc(o.ps)}" target="_blank" rel="noopener">出典：${esc(o.pn)}</a></div>`:`<label class="img" title="画像を選ぶ">${im?`<img src="${esc(im)}" alt="">`:PIC+'<span>画像を追加</span>'}<input type="file" accept="image/*" data-img="${esc(o.id)}" aria-label="${esc(o.nm)}の画像を選ぶ"></label>`}${on?stepper(o):''}</div>
  <div class="body"><div class="tags">${got?'<span class="nb gt">ゲット済み</span>':''}${L?`<span class="nb ${CLS[L[0]]||''}">${esc(LBL[L[0]]||L[0])}</span>`:''}<span class="mk">${esc(MK[o.mk]||o.mk)}</span><span class="ty">${esc(o.ty)}</span>${o.re?`<span class="re">${esc(o.re)}</span>`:''}${o.lm?`<span class="lim ${o.lm[1]}">${esc(o.lm[0])}</span>`:''}${o.dl?'<span class="dl">延期の可能性</span>':''}</div>
  <div class="ti">${esc(o.ti)}</div><div class="nm">${esc(o.nm)}</div><div class="dt">入荷 ${esc(o.date)}</div>${chg&&chg[0]!=='追加'?`<div class="chg">${esc(chg[0])}：${esc(chg[5])}</div>`:''}<div data-sl="${esc(o.id)}">${on?saiLine(o.id):''}</div>${got?recForm(o):''}<div class="lks">${links(o)}</div></div>
  <div class="acts"><button class="star" data-star="${esc(o.id)}" aria-pressed="${on}" aria-label="お気に入り">${STAR}</button>${on?`<button class="star gotb" data-got="${esc(o.id)}" aria-pressed="${got}" aria-label="ゲットした">${GOT}</button>`:''}</div></div>`;
}
function render(){
  if(window.FAVPAGE){st.only=true;st.view='';st.q='';st.tab='';st.ty=''}
  const M=MONTHS[st.mi],n=Object.keys(st.chk).filter(k=>BYID[k]).length;
  $('months').innerHTML=MONTHS.map((X,i)=>`<button class="mon" data-mi="${i}" aria-pressed="${i===st.mi}">${X.y===today.getFullYear()?'':X.y+'年'}${X.m}月<span>${X.items.length}件</span></button>`).join('');{const c=$('months'),b=c.querySelector('[aria-pressed=true]');if(b)c.scrollLeft=b.offsetLeft-c.offsetLeft-(c.clientWidth-b.offsetWidth)/2}
  $('ttl').textContent=M.y+'年'+M.m+'月';
  $('total').textContent='新作プライズ 全'+M.items.length+'件';
  $('cnt').textContent=cntText();
  const up=ALL.filter(o=>o.slot&&o.slot>=today).sort((a,b)=>a.slot-b.slot)[0];
  if(up){
    const same=ALL.filter(o=>o.slot&&+o.slot===+up.slot&&(o.day?1:0)===(up.day?1:0));
    const days=Math.round((up.slot-today)/864e5),c=same.filter(o=>st.chk[o.id]&&!st.got[o.id]).length;
    const kick=up.day?(days===0?'今日入荷':days===1?'明日入荷':'次の入荷まであと'+days+'日'):(days<=0?'今週入荷':'次の入荷まであと'+days+'日');
    const t=up.day?fmt(up.slot)+' · '+same.length+'件':up.date+'（第'+up.wk+'週）· '+same.length+'件';
    $('banner').innerHTML=`<div><small>${kick}</small><b>${esc(t)}</b></div><span class="pill">お気に入り ${c}件</span>`;
  }else $('banner').innerHTML=`<div><small>日付が決まっている入荷は終了</small><b>未定の商品を確認</b></div><span class="pill">★ ${n}件</span>`;
  const hi=(!st.q&&!st.only&&!st.tab&&st.view!=='upd'&&st.sel)?st.sel-1:-1,isCur=M.y===today.getFullYear()&&M.m===today.getMonth()+1;
  $('cal').innerHTML='<div class="row h">'+[...WD].map((w,j)=>`<div class="${j===0?'su':j===6?'sa':''}">${w}</div>`).join('')+'</div>'+M.rows.map((r,i)=>`<div class="row${i===hi?' on':''}" data-row="${i+1}">${r.map((x,j)=>{const c=[j===0?'su':j===6?'sa':'',M.days.has(x)?'has':'',isCur&&x===today.getDate()?'td':''].join(' ');return`<div class="${c}">${x}</div>`}).join('')}</div>`).join('');
  const wks=[...new Set(M.items.map(o=>o.wk))].sort((a,b)=>(a||9)-(b||9));
  const nU=CHANGES[0]?CHANGES[0].list.length:0;
  $('chips').innerHTML=`<div class="crow two"><button class="chip" data-upd aria-pressed="${st.view==='upd'}">更新情報<span>${nU}</span></button><button class="chip" data-only aria-pressed="${st.only&&st.view!=='upd'}">★ お気に入りのみ<span>${n}</span></button></div><div class="crow wks">`+wks.map(w=>`<button class="chip wk${w?'':' und'}" data-week="${w}" aria-pressed="${!st.q&&!st.only&&!st.tab&&st.view!=='upd'&&st.sel===w}"><span class="wl">${w?'第'+w+'週':'時期のみ・未定'}</span><span class="wn">${M.items.filter(o=>o.wk===w).length}${(c=>c?` <b class="ck">★${c}</b>`:'')(M.items.filter(o=>o.wk===w&&st.chk[o.id]&&!st.got[o.id]).length)}</span></button>`).join('')+'</div>';
  {const fav=Object.keys(st.chk).map(k=>BYID[k]).filter(Boolean);
  const cnt=t=>fav.filter(o=>titleHit(o.ti,t)).length;
  const tabs=st.tabs.slice().sort((a,b)=>cnt(b)-cnt(a));
  $('tabsBox').innerHTML=tabs.length?`<div class="hd"><span>よく取る作品</span><button class="ed" data-edit>${st.edit?'完了':'編集'}</button></div><div class="chips">${tabs.map(t=>`<button class="tab" data-tab="${esc(t)}" aria-pressed="${!st.edit&&st.tab===t}">${st.edit?'<span class="x" aria-hidden="true">×</span>':''}${esc(t)}<small>${ALL.filter(o=>titleHit(o.ti,t)).length}</small></button>`).join('')}</div>`:'';}
  if(st.view==='upd'){
    let h='<div class="sec">更新情報</div>';
    if(!CHANGES.length)h+='<div class="empty">まだ更新はありません。日曜と水曜の夜に確認して、追加・日付変更・延期をここにまとめます。</div>';
    for(const c of CHANGES){
      const cnt={};c.list.forEach(r=>cnt[r[0]]=(cnt[r[0]]||0)+1);
      h+=`<div class="sec ac">${esc(c.d)} 更新 · ${Object.entries(cnt).map(([k,v])=>esc(k)+v+'件').join('・')}</div>`;
      for(const r of c.list){const o=findItem(r[1],r[2]);
        h+=o?card(o,r):`<div class="urow"><div class="tags"><span class="nb ${CLS[r[0]]||''}">${esc(LBL[r[0]]||r[0])}</span><span class="mk">${esc(MK[r[4]]||r[4])}</span></div><div class="ti">${esc(r[3])}</div><div class="nm">${esc(r[2])}</div><div class="chg">${esc(r[0])}：${esc(r[5])}</div></div>`}
    }
    $('list').innerHTML=h;return;
  }
  {const TY=['フィギュア','ぬいぐるみ','ソフビ','マスコット','雑貨'].filter(t=>ALL.some(o=>o.ty===t));const nRe=ALL.filter(o=>o.re).length;if(nRe)TY.push('再販');const nLm=ALL.filter(o=>o.lm).length;if(nLm)TY.push('限定');if(st.ty&&!TY.includes(st.ty))st.ty='';
  $('tyBox').innerHTML=TY.length>1?`<div class="chips tys" role="group" aria-label="種類で絞り込む"><span class="tyl">種類</span>${['',...TY].map(t=>`<button class="chip" data-ty="${esc(t)}" aria-pressed="${st.ty===t}">${t==='再販'?'再販・再登場（'+nRe+'）':t==='限定'?'オンクレ・店舗限定（'+nLm+'）':t||'すべて'}</button>`).join('')}</div>`:''}
  const nq=norm(st.q);
  const pool=(st.only||nq||st.tab||st.ty==='再販'||st.ty==='限定')?ALL:M.items;
  const list=pool.filter(o=>{if(st.ty==='再販'){if(!o.re)return false}else if(st.ty==='限定'){if(!o.lm)return false}else if(st.ty&&o.ty!==st.ty)return false;if(st.only&&!st.chk[o.id])return false;if(window.FAVPAGE&&st.gonly&&!st.got[o.id])return false;if(st.tab&&!titleHit(o.ti,st.tab))return false;if(st.tab&&!nq)return true;if((st.ty==='再販'||st.ty==='限定')&&!nq)return true;if(nq)return norm((MK[o.mk]||'')+o.ti+o.nm).includes(nq);return st.only||o.wk===st.sel});
  const key=o=>o.slot?+o.slot:9e15;list.sort((a,b)=>key(a)-key(b));
  const ck=list.filter(o=>st.chk[o.id]&&!st.got[o.id]),gt=list.filter(o=>st.chk[o.id]&&st.got[o.id]),ot=list.filter(o=>!st.chk[o.id]);
  const label=st.ty==='再販'&&!st.tab&&!st.only&&!nq?'再販・再登場（全月）':st.ty==='限定'&&!st.tab&&!st.only&&!nq?'オンクレ・店舗限定（全月）':st.tab?'「'+st.tab+'」（全月）':st.only?'★を付けた商品（全月）':nq?'検索結果（全月）':(st.sel?M.m+'月第'+st.sel+'週 '+M.range(st.sel):M.m+'月 時期のみ・未定');
  let h=`<div class="sec">${esc(label)} · ${list.length}件</div>`;
  if(!list.length)h+=`<div class="empty">${window.FAVPAGE&&st.gonly?'ゲット済みの商品はまだありません。':st.only&&!nq?'気になる商品の☆を押すと、ここに並びます。':'「'+esc(st.q)+'」に一致する商品はありません'}</div>`;
  if(ck.length)h+='<div class="sec ac">★ お気に入り（未ゲット）</div>'+ck.map(o=>card(o)).join('');
  if(gt.length)h+='<div class="sec ok">✓ ゲット済み</div>'+gt.map(o=>card(o)).join('');
  if((ck.length||gt.length)&&ot.length)h+='<div class="sec mut">その他</div>';
  h+=ot.map(o=>card(o)).join('');
  $('list').innerHTML=h;
  if(window.FAVPAGE)favBox();
}
function favSum(){const sp=spend();return `取ったプライズ <b>${sp.p}個</b>`+(sp.c?` ・ 使った金額 <b>${yen(sp.t)}</b>（金額を記録した${sp.pc}個で、1個あたり${yen(Math.round(sp.t/sp.pc))}）`:' ・ ✓ のあと金額を入れると合計が出ます')+(st.sai.length?` ・ お賽銭 <b>${yen(saiSum(st.sai))}</b> ・ 合わせて <b>${yen(sp.t+saiSum(st.sai))}</b>`:'')}
function gotRows(){return Object.keys(st.got).filter(k=>st.chk[k]&&BYID[k]).map(k=>{const o=BYID[k],R=st.rec[k]||{};return {o,R,n:Math.max(1,+R.n||1)}}).sort((a,b)=>(a.o.slot||9e15)-(b.o.slot||9e15))}
function gotTable(){const rows=gotRows();if(!rows.length)return '';
  return `<details class="gtab"><summary>取ったプライズの一覧（${rows.length}種類・${rows.reduce((a,r)=>a+r.n,0)}個）</summary><div class="kt"><table><thead><tr><th>入荷</th><th>作品</th><th>商品</th><th>個数</th><th>金額</th><th>手数</th><th>台</th><th>メモ</th></tr></thead><tbody>${rows.map(({o,R,n})=>`<tr><td>${esc(o.date)}</td><td>${esc(o.ti)}</td><td>${esc(o.nm)}</td><td>${n}</td><td>${R.yen?yen(R.yen):''}</td><td>${R.te||''}</td><td>${esc(R.kind||'')}</td><td>${esc(R.memo||'')}</td></tr>`).join('')}</tbody></table></div><button class="btn" type="button" id="csv">表をCSVで保存（Excel・スプレッドシート用）</button></details>`}
function gotCsv(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const L=[['入荷','メーカー','作品','商品','個数','金額','手数','台','メモ'].map(q).join(',')].concat(gotRows().map(({o,R,n})=>[o.date,MK[o.mk]||o.mk,o.ti,o.nm,n,R.yen||'',R.te||'',R.kind||'',R.memo||''].map(q).join(',')));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+L.join('\r\n')],{type:'text/csv'}));a.download='prize-get.csv';document.body.append(a);a.click();a.remove()}
if(window.FAVPAGE)document.addEventListener('click',e=>{if(e.target.id==='csv')gotCsv()});
function favBox(){const ng=Object.keys(st.got).filter(k=>st.chk[k]&&BYID[k]).length;
  $('fbox').innerHTML=`<label class="gonly"><input type="checkbox" id="gonly"${st.gonly?' checked':''}> ゲット済みだけ表示（${ng}件）</label><div class="fsum" id="fsum">${favSum()}</div>${gotTable()}`;saiList();repList()}
if(window.FAVPAGE)document.addEventListener('change',e=>{if(e.target.id==='gonly'){st.gonly=e.target.checked;render()}});
$('months').addEventListener('click',e=>{const b=e.target.closest('[data-mi]');if(!b)return;st.mi=+b.dataset.mi;st.view='';st.tab='';st.sel=defSel(MONTHS[st.mi]);st.only=false;st.q='';$('q').value='';try{history.replaceState(null,'','#'+MONTHS[st.mi].id)}catch(e){}render()});
window.addEventListener('hashchange',()=>{fromHash();render()});
$('cal').addEventListener('click',e=>{const r=e.target.closest('[data-row]');if(!r)return;const w=+r.dataset.row;if(!MONTHS[st.mi].items.some(o=>o.wk===w))return;st.sel=w;st.view='';st.only=false;st.tab='';st.q='';$('q').value='';render()});
$('tabsBox').addEventListener('click',e=>{
  if(e.target.closest('[data-edit]')){st.edit=!st.edit;render();return}
  const b=e.target.closest('[data-tab]');if(!b)return;const t=b.dataset.tab;
  if(st.edit){st.tabs=st.tabs.filter(x=>x!==t);if(!st.hide.includes(t))st.hide.push(t);save();render();return}
  st.view='';st.only=false;st.q='';$('q').value='';st.tab=st.tab===t?'':t;render()});
$('tyBox').addEventListener('click',e=>{const b=e.target.closest('[data-ty]');if(!b)return;st.ty=b.dataset.ty;render()});
$('q').addEventListener('input',e=>{st.q=e.target.value;st.view='';st.tab='';render()});
$('chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.tab='';
  if(b.hasAttribute('data-upd')){st.view=st.view==='upd'?'':'upd';st.only=false;st.q='';$('q').value=''}
  else if(b.hasAttribute('data-only')){st.only=!st.only;st.view=''}else{st.view='';st.sel=+b.dataset.week;st.only=false;if(st.ty==='再販'||st.ty==='限定')st.ty='';st.q='';$('q').value=''}
  render()});
$('list').addEventListener('click',e=>{const s=e.target.closest('[data-step]');if(s){stepRec(s.dataset.sid,+s.dataset.step);return}
  const pr=e.target.closest('[data-price]');if(pr){setRec(pr.dataset.sid,'p',pr.dataset.price);return}
  const sa=e.target.closest('[data-sai]');if(sa){toSai(sa.dataset.sai);return}
  const rp=e.target.closest('[data-report]');if(rp){repList(rp.dataset.report);$('report').open=true;$('report').scrollIntoView({behavior:'smooth',block:'start'});return}
  const sb=e.target.closest('[data-saiback]');if(sb){backSai(sb.dataset.saiback);return}
  const g=e.target.closest('[data-got]');if(g){const i=g.dataset.got;if(st.got[i])delete st.got[i];else st.got[i]=Date.now();save();render();toast(st.got[i]?'ゲットおめでとう！金額や手数も残せます':'ゲット済みを外しました');return}
  const b=e.target.closest('[data-star]');if(!b)return;const i=b.dataset.star;
  if(st.chk[i]){delete st.chk[i];delete st.got[i]}else{st.chk[i]=1;if(BYID[i]&&learnTabs(BYID[i]))toast('「'+workOf(BYID[i])+'」をよく取る作品に追加しました')}save();render()});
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
// 記録を保存して、画面に出ている同じ商品の表示をそろえる
function showRec(id){let R=st.rec[id]||{};if(!Object.keys(R).some(k=>k!=='p'&&k!=='b')&&R.p===undefined){delete st.rec[id];R={}}save();
  const p=priceOf(R),all=(s,k)=>[...document.querySelectorAll(s)].filter(x=>x.dataset[k]===id);
  // 1手の料金を変えると、まだ記録のない商品の初期値も変わるので、カウンターは全部そろえる
  for(const b of document.querySelectorAll('[data-stp]')){const i=b.dataset.stp,R=st.rec[i]||{},p=priceOf(R),q=p||100;b.querySelector('[data-o=yen]').textContent=yenOut(R);b.querySelector('[data-o=te]').textContent=(R.te||0)+'手';
    b.querySelectorAll('[data-price]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.price===p)));b.querySelector('[data-step="1"]').textContent='＋'+q+'円';b.querySelector('[data-step="-1"]').textContent='−'+q+'円';b.querySelector('.sai').hidden=!R.yen||!!st.got[i]}
  for(const i of all('[data-rec]','rec')){const f=i.dataset.f;if(f==='yen'||f==='te')i.value=R[f]??'';else if(f==='p')i.value=String(p)}
  for(const x of all('[data-sl]','sl'))x.innerHTML=saiLine(id);
  for(const x of all('[data-sum]','sum'))x.textContent=recLine(R);
  if(window.FAVPAGE&&$('fbox')){const g=$('fbox').querySelector('.gtab'),op=g&&g.open;favBox();const g2=$('fbox').querySelector('.gtab');if(op&&g2)g2.open=true}
  $('cnt').textContent=cntText()}
function cntText(){const n=Object.keys(st.chk).filter(k=>BYID[k]).length,ng=Object.keys(st.got).filter(k=>st.chk[k]&&BYID[k]).length,sp=spend(),s=saiSum(st.sai);return '★ '+n+'件 · ✓ゲット '+ng+'件'+(sp.c?' · 計'+yen(sp.t)+'（1個あたり'+yen(Math.round(sp.t/sp.pc))+'）':'')+(s?' · お賽銭 '+yen(s):'')}
$('list').addEventListener('change',e=>{const t=e.target;if(t.dataset.rec){setRec(t.dataset.rec,t.dataset.f,t.value);return}
  const f=e.target.files&&e.target.files[0];if(!f)return;const i=e.target.dataset.img;
  const url=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{const S=200,c=document.createElement('canvas'),r=Math.max(S/im.width,S/im.height),w=im.width*r,h=im.height*r;
    c.width=S;c.height=S;c.getContext('2d').drawImage(im,(S-w)/2,(S-h)/2,w,h);URL.revokeObjectURL(url);
    st.img[i]=c.toDataURL('image/jpeg',.75);save();render()};
  im.onerror=()=>toast('この画像は読み込めませんでした');im.src=url});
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
$("send").addEventListener("click",async()=>{
  const c=Object.keys(st.chk).filter(k=>BYID[k]);if(!c.length){toast("★を付けた商品がまだありません");return}
  const g=c.filter(k=>st.got[k]);
  const url=location.origin+location.pathname.replace(/[^/]*$/,"")+"#import=c."+c.map(hid).join(".")+(g.length?"~g."+g.map(hid).join("."):"");
  const text="プライズカレンダーの★"+c.length+"件を引き継ぐリンクです。移したい端末でこのリンクを開いてください。";
  if(navigator.share){try{await navigator.share({title:"★の引き継ぎ",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(url);toast("リンクをコピーしました。移したい端末で開いてください")}catch(e){prompt("このリンクをコピーして、移したい端末で開いてください",url)}
});
$('copy').addEventListener('click',async()=>{const ids=favs();if(!ids.length){toast('☆を付けた商品がまだありません');return}
  const txt='【プライズ 入荷メモ】\n'+ids.map(k=>{const o=BYID[k];return `・${o.date}｜${MK[o.mk]}｜${o.ti}｜${o.nm}`}).join('\n');
  try{await navigator.clipboard.writeText(txt);toast(ids.length+'件をコピーしました')}catch(e){toast('コピーできませんでした')}});
$('ics').addEventListener('click',()=>{const ids=favs().filter(k=>BYID[k].slot);if(!ids.length){toast('日付か週が決まっている★の商品がありません');return}
  const pad=n=>String(n).padStart(2,'0'),f=d=>d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate()),ie=t=>String(t).replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');
  const ev=ids.map(k=>{const o=BYID[k],e=new Date(o.slot);e.setDate(e.getDate()+(o.day?1:7-o.slot.getDay()));
    return ['BEGIN:VEVENT','UID:'+hid(k)+'@prize-calendar','DTSTAMP:'+f(today)+'T000000Z','DTSTART;VALUE=DATE:'+f(o.slot),'DTEND;VALUE=DATE:'+f(e),'SUMMARY:'+ie('入荷 '+o.nm),'DESCRIPTION:'+ie((MK[o.mk]||'')+' / '+o.ti+' / '+o.date+(o.day?'':'（週の目安）')),'END:VEVENT'].join('\r\n')});
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//prize-calendar//JA','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n');
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));a.download='prize-favorites.ics';document.body.appendChild(a);a.click();a.remove();toast(ids.length+'件をカレンダー用ファイルにしました')}catch(e){toast('ファイルを作れませんでした')}});
$('clear').addEventListener('click',()=>{if(!Object.keys(st.chk).length)return;const b=$('clear');
  if(b.dataset.c){st.chk={};st.got={};save();render();b.textContent='★をすべて外す';delete b.dataset.c;toast('★を外しました')}
  else{b.dataset.c=1;b.textContent='もう一度押すと全解除';setTimeout(()=>{b.textContent='★をすべて外す';delete b.dataset.c},3000)}});
for(const k in st.chk)if(BYID[k])learnTabs(BYID[k]);
render();
if(window.FAVPAGE&&location.hash==='#report'&&$('report')){$('report').open=true;setTimeout(()=>$('report').scrollIntoView({block:'start'}),50)}
}
