// 掲示板（フリー掲示板・質問箱・店舗クチコミ・作品ごとの情報）
// 保存先は Supabase。設定はページの window.BBS = {url, key, up}
(()=>{
const C=window.BBS||{};const up=C.up||'';
const ready=!!(C.url&&C.key);
const H={apikey:C.key,'Content-Type':'application/json'};
const COLS='id,board,topic,parent_id,title,body,name,tags,helpful,reply_count,solved,last_at,created_at';
const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('bbs.'+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('bbs.'+k,JSON.stringify(v))}catch(e){}}};
const myKey=()=>{let k=LS.get('key','');if(!k){const a=new Uint8Array(18);crypto.getRandomValues(a);k=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');LS.set('key',k)}return k};
const mine=id=>LS.get('mine',[]).includes(id);
const addMine=id=>{const m=LS.get('mine',[]);m.push(id);LS.set('mine',m.slice(-500))};
const voted=id=>LS.get('voted',[]).includes(id);
const addVoted=id=>{const m=LS.get('voted',[]);m.push(id);LS.set('voted',m.slice(-1000))};

async function get(q){const r=await fetch(C.url+'/rest/v1/'+q,{headers:H});if(!r.ok)throw new Error('読み込めませんでした');return r.json()}
async function rpc(fn,args){const r=await fetch(C.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:H,body:JSON.stringify(args)});const t=await r.text();let j=null;try{j=JSON.parse(t)}catch(e){}
  if(!r.ok)throw new Error((j&&j.message)||'送れませんでした。時間をおいてもう一度お試しください');return j}

// ---- 小さな部品
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v==null||v===false)continue;if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?'':v)}
  for(const c of kids.flat())if(c!=null&&c!==false)e.append(c instanceof Node?c:String(c));return e};
const when=s=>{const d=new Date(s),n=(Date.now()-d)/1000;if(n<60)return 'たった今';if(n<3600)return Math.floor(n/60)+'分前';if(n<86400)return Math.floor(n/3600)+'時間前';if(n<86400*7)return Math.floor(n/86400)+'日前';
  return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`};
const BOARD={free:'フリー掲示板',qa:'質問箱',store:'店舗クチコミ',prize:'作品の情報'};
let toastT;const toast=m=>{let t=document.getElementById('bbsToast');if(!t){t=el('div',{id:'bbsToast',class:'toast',role:'status'});document.body.append(t)}t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)};
const notReady=box=>box.append(el('p',{class:'note'},'掲示板は準備中です。もうしばらくお待ちください。'));

// 1件の書き込み
function postView(p,{qa=false,showTitle=false,link=false,onChanged}={}){
  const meta=el('div',{class:'bm'},el('b',{},p.name),' · ',el('time',{datetime:p.created_at,title:new Date(p.created_at).toLocaleString('ja-JP')},when(p.created_at)),` · No.${p.id}`);
  const tags=p.tags&&p.tags.length?el('div',{class:'btg'},p.tags.map(t=>el('span',{},t))):null;
  const body=el('div',{class:'bb'},p.body);
  const acts=el('div',{class:'ba'});
  const help=el('button',{class:'bl'+(voted(p.id)?' on':''),type:'button',onclick:async()=>{if(voted(p.id))return;try{const n=await rpc('vote_helpful',{p_id:p.id});addVoted(p.id);help.classList.add('on');help.lastChild.textContent=' '+n}catch(e){toast(e.message)}}},'👍 役に立った',el('span',{},' '+(p.helpful||0)));
  acts.append(help);
  if(mine(p.id))acts.append(el('button',{class:'bl',type:'button',onclick:async()=>{if(!confirm('この書き込みを消しますか？'))return;try{await rpc('delete_own',{p_id:p.id,p_key:myKey()});toast('消しました');onChanged&&onChanged()}catch(e){toast(e.message)}}},'消す'));
  else acts.append(el('button',{class:'bl',type:'button',onclick:async()=>{const r=prompt('通報の理由（荒らし・個人情報・宣伝など）');if(r==null)return;try{await rpc('report_post',{p_id:p.id,p_reason:r});toast('通報しました。ありがとうございます')}catch(e){toast(e.message)}}},'通報'));
  const head=showTitle?el(link?'a':'h1',{class:link?'bt':'pt bt1',href:link?`${up}board/thread.html?id=${p.id}`:null},qa?el('span',{class:'qs'+(p.solved?' ok':'')},p.solved?'解決済み':'回答受付中'):null,p.title):null;
  return el('article',{class:'bp',id:'p'+p.id},head,meta,tags,body,acts);
}

// 書き込みフォーム
function form({board,topic='',parent=null,title=false,tagChoices=null,tagSelect=null,placeholder='',button='書き込む',onDone}){
  const nameI=el('input',{type:'text',maxlength:20,placeholder:'名無しさん',value:LS.get('name','')});
  const titleI=title?el('input',{type:'text',maxlength:80,required:true,placeholder:board==='qa'?'例：新宿で○○のフィギュアが置いてあるお店ありますか？':'タイトル'}):null;
  const bodyI=el('textarea',{rows:5,maxlength:2000,required:true,placeholder});
  const chosen=new Set();
  const chips=tagChoices?el('div',{class:'bch'},tagChoices.map(t=>{const b=el('button',{type:'button',class:'chip','aria-pressed':'false',onclick:()=>{chosen.has(t)?chosen.delete(t):chosen.add(t);b.setAttribute('aria-pressed',chosen.has(t))}},t);return b})):null;
  const sel=tagSelect?el('select',{},el('option',{value:''},'（景品を選ぶ・任意）'),tagSelect.map(t=>el('option',{value:t},t))):null;
  const agree=el('input',{type:'checkbox',required:true,checked:LS.get('agreed',false)});
  const btn=el('button',{class:'btn pri',type:'submit'},button);
  const f=el('form',{class:'bf',onsubmit:async e=>{e.preventDefault();btn.disabled=true;
    try{const tags=[...(sel&&sel.value?[sel.value]:[]),...chosen];
      LS.set('name',nameI.value.trim());LS.set('agreed',true);
      const id=await rpc('create_post',{p_board:board,p_topic:topic,p_parent:parent,p_title:titleI?titleI.value:'',p_body:bodyI.value,p_name:nameI.value,p_tags:tags,p_key:myKey()});
      addMine(id);bodyI.value='';if(titleI)titleI.value='';chosen.clear();chips&&chips.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));if(sel)sel.value='';
      toast('書き込みました');onDone&&onDone(id)}
    catch(err){toast(err.message)}finally{btn.disabled=false}}},
    titleI&&el('label',{},el('span',{},board==='qa'?'質問':'タイトル'),titleI),
    sel&&el('label',{},el('span',{},'どの景品の話？'),sel),
    chips&&el('div',{},el('span',{class:'bfl'},'あてはまるもの（任意）'),chips),
    el('label',{},el('span',{},parent?(board==='qa'?'回答':'返信'):'本文'),bodyI),
    el('label',{},el('span',{},'名前（任意）'),nameI),
    el('label',{class:'bag'},agree,' ',el('a',{href:`${up}board/rules.html`,target:'_blank'},'書き込みのルール'),'を守ります'),
    btn);
  return f;
}

// ---- フリー掲示板・質問箱の一覧
async function threadList(box){
  const board=box.dataset.board,qa=board==='qa';
  if(!ready)return notReady(box);
  let filter=qa?'all':'',offset=0;const N=30;
  const list=el('div',{class:'bls'}),more=el('button',{class:'btn',type:'button',hidden:true,onclick:()=>load(false)},'もっと見る');
  const tabs=qa?el('div',{class:'chips'},[['all','新着'],['open','回答受付中'],['solved','解決済み']].map(([k,t])=>{const b=el('button',{class:'chip',type:'button','aria-pressed':k===filter,onclick:()=>{filter=k;tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));load(true)}},t);return b})):null;
  async function load(reset){if(reset){offset=0;list.replaceChildren(el('p',{class:'note'},'読み込み中…'))}
    let q=`posts?select=${COLS}&board=eq.${board}&parent_id=is.null&order=last_at.desc&limit=${N}&offset=${offset}`;
    if(filter==='open')q+='&solved=is.false';if(filter==='solved')q+='&solved=is.true';
    try{const rows=await get(q);if(reset)list.replaceChildren();offset+=rows.length;
      if(!rows.length&&reset)list.append(el('p',{class:'note'},qa?'まだ質問はありません。最初の質問をどうぞ。':'まだ書き込みはありません。最初のスレッドを立ててみてください。'));
      for(const p of rows)list.append(el('a',{class:'bli',href:`${up}board/thread.html?id=${p.id}`},
        el('div',{class:'blt'},qa?el('span',{class:'qs'+(p.solved?' ok':'')},p.solved?'解決済み':'受付中'):null,p.title),
        el('div',{class:'bm'},`${p.name} · ${when(p.last_at)} · ${qa?'回答':'返信'}${p.reply_count}件`),
        el('div',{class:'blb'},p.body.slice(0,90))));
      more.hidden=rows.length<N}
    catch(e){list.replaceChildren(el('p',{class:'note'},e.message))}}
  const open=el('details',{class:'bnew'},el('summary',{class:'btn pri'},qa?'質問する':'スレッドを立てる'),
    form({board,title:true,placeholder:qa?'くわしく書くと答えてもらいやすくなります（場所・作品名・予算など）':'自由にどうぞ',button:qa?'質問を送る':'スレッドを立てる',onDone:id=>location.href=`${up}board/thread.html?id=${id}`}));
  box.append(open,tabs||'',list,more);load(true);
}

// ---- スレッド（返信つき）
async function thread(box){
  if(!ready)return notReady(box);
  const id=+new URLSearchParams(location.search).get('id');
  if(!id){box.append(el('p',{class:'note'},'スレッドが見つかりません。'));return}
  async function load(){box.replaceChildren(el('p',{class:'note'},'読み込み中…'));
    try{const [t]=await get(`posts?select=${COLS}&id=eq.${id}&parent_id=is.null`);
      if(!t){box.replaceChildren(el('p',{class:'note'},'このスレッドは見つかりません（消された可能性があります）。'));return}
      const qa=t.board==='qa';document.title=`${t.title} | ${BOARD[t.board]}`;
      const back=t.board==='qa'?'qa.html':t.board==='free'?'index.html':null;
      const rows=await get(`posts?select=${COLS}&parent_id=eq.${id}&order=id.asc&limit=1000`);
      if(qa)rows.sort((a,b)=>b.helpful-a.helpful||a.id-b.id);
      const crumb=el('p',{class:'crumb'},back?el('a',{href:back},BOARD[t.board]):BOARD[t.board],' ›');
      const head=postView(t,{qa,showTitle:true,onChanged:load});
      const solveBtn=qa&&mine(t.id)?el('button',{class:'btn',type:'button',onclick:async()=>{try{await rpc('set_solved',{p_id:t.id,p_key:myKey(),p_solved:!t.solved});load()}catch(e){toast(e.message)}}},t.solved?'受付中に戻す':'解決済みにする'):null;
      box.replaceChildren(crumb,head,solveBtn||'',el('h2',{},`${qa?'回答':'返信'} ${rows.length}件`),
        el('div',{class:'brs'},rows.length?rows.map(p=>postView(p,{onChanged:load})):el('p',{class:'note'},qa?'まだ回答はありません。知っていることがあれば教えてください。':'まだ返信はありません。')),
        el('h2',{},qa?'回答する':'返信する'),
        form({board:t.board,parent:t.id,placeholder:qa?'知っていることを教えてください':'',button:qa?'回答を送る':'返信する',onDone:load}));}
    catch(e){box.replaceChildren(el('p',{class:'note'},e.message))}}
  load();
}

// ---- 店舗クチコミ・作品の情報（1つのページに複数ある）
const STORE_TAGS=['取れやすい','設定がやさしい','台が多い','新作が早い','店員さんが親切','ホームにしてる'];
function topicBox(box,count){
  const board=box.dataset.board,topic=box.dataset.topic,store=board==='store';
  const items=box.dataset.items?JSON.parse(box.dataset.items):null;
  const list=el('div',{class:'brs'});let loaded=false;
  async function load(){list.replaceChildren(el('p',{class:'note'},'読み込み中…'));
    try{const rows=await get(`posts?select=${COLS}&board=eq.${board}&topic=eq.${topic}&parent_id=is.null&order=created_at.desc&limit=100`);loaded=true;
      sum.querySelector('span').textContent=rows.length;
      list.replaceChildren(...(rows.length?rows.map(p=>postView(p,{onChanged:load})):[el('p',{class:'note'},store?'まだクチコミはありません。通っている人はぜひ教えてください。':'まだ書き込みはありません。どこで見た・取れたなど教えてください。')]))}
    catch(e){list.replaceChildren(el('p',{class:'note'},e.message))}}
  const sum=el('summary',{},store?'クチコミ ':'みんなの情報 ',el('span',{},count==null?'':count),'件');
  const d=el('details',{class:'btp',ontoggle:()=>{if(d.open&&!loaded)load()}},sum,list,
    form({board,topic,tagChoices:store?STORE_TAGS:null,tagSelect:items,placeholder:store?'例：○○の台は橋渡しの設定がやさしめ。平日の夜は空いてる。':'例：○○店に入荷してた／3000円で取れた／アームが弱めだった',button:store?'クチコミを書く':'書き込む',onDone:load}));
  if(box.dataset.open!=null){d.open=true}
  box.replaceChildren(d);
}
async function topics(boxes){
  if(!ready){boxes.forEach(b=>b.replaceChildren());return}
  const by={};boxes.forEach(b=>(by[b.dataset.board]=by[b.dataset.board]||[]).push(b));
  const counts={};
  for(const [board,bs] of Object.entries(by)){
    try{const rows=await get(`posts?select=topic&board=eq.${board}&parent_id=is.null&topic=in.(${bs.map(b=>b.dataset.topic).join(',')})&limit=5000`);for(const r of rows)counts[board+r.topic]=(counts[board+r.topic]||0)+1}catch(e){}}
  boxes.forEach(b=>topicBox(b,counts[b.dataset.board+b.dataset.topic]||0));
}

// ---- 最近の書き込み（トップなど）
async function recent(box){
  if(!ready)return box.remove();
  try{const rows=await get(`posts?select=${COLS}&parent_id=is.null&order=last_at.desc&limit=${+box.dataset.n||5}`);
    if(!rows.length)return box.remove();
    box.append(el('ul',{class:'brc'},rows.map(p=>el('li',{},el('span',{class:'mk'},BOARD[p.board]),' ',
      p.board==='free'||p.board==='qa'?el('a',{href:`${up}board/thread.html?id=${p.id}`},p.title):el('span',{},p.body.slice(0,40)),' ',el('small',{},when(p.last_at))))))}
  catch(e){box.remove()}
}

document.querySelectorAll('[data-bbs=list]').forEach(threadList);
document.querySelectorAll('[data-bbs=thread]').forEach(thread);
const tb=[...document.querySelectorAll('[data-bbs=topic]')];if(tb.length)topics(tb);
document.querySelectorAll('[data-bbs=recent]').forEach(recent);
})();
