// 投稿に付ける画像を描く。「今日のX投稿」ページ（make-post-page.js が埋め込む）と x/img.html の両方で使う
// list があれば、文字数を気にせず全部載せる（[{w:見出し, x:[商品名…]}]）。なければ投稿文の「・」の行を載せる
const KC={daily:['#e2561b','今日入荷'],weekly:['#1d6fd8','今週の新作'],pickup:['#7a3fd0','今注目'],hot:['#d8263a','ホット🔥'],save:['#1f7a54','保存版']};
const packList=l=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(l)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unpackList=s=>{try{return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch(e){return null}};
function drawPost(kind,text,list,icon){
 const t=text.split('\n'),[col,badge]=KC[kind]||KC.daily,W=1200,F='"Zen Maru Gothic","Noto Sans JP",sans-serif';
 let head=(t[0]||'').replace(/^【[^】]*】\s*/,'').replace(/🎯|👀|👇/g,'').trim(),c=document.createElement('canvas'),g=c.getContext('2d');
 const ic=icon&&icon.complete&&icon.naturalWidth?icon:null,full=list&&list.length;
 const day=full&&kind==='daily'&&head.match(/今日(\d+\/\d+（.）)入荷/);if(day)head=day[1]+'の新作プライズ'; // 作品名は下に全部あるので、見出しは日付を大きく
 const face=(x,y,r)=>{if(!ic)return;g.save();g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#fff';g.fill();g.beginPath();g.arc(x,y,r-6,0,7);g.clip();g.drawImage(ic,x-r+6,y-r+6,2*r-12,2*r-12);g.restore()};
 // 幅に合わせて折り返す（英単語・「×2」・かっこの直後では切らない）
 const wrap=(s,w)=>{const out=[];let l='';for(const k of s.match(/×\d+|[A-Za-z0-9.'&+\-]+|[（「『]?[\s\S][）」』。、ー！～]*/g)||[]){if(l&&g.measureText(l+k).width>w){out.push(l.trim());l=''}for(const ch of g.measureText(k).width>w?k:[k]){if(l&&g.measureText(l+ch).width>w){out.push(l.trim());l=''}l+=ch}}if(l.trim())out.push(l.trim());return out};
 let H=675,cols=[],z=0;
 if(full){
  // 675 に収まる大きさを先に探し、だめなら縦に伸ばす（1500 まで。Xで切れない縦横比 4:5）
  const plan=(s,n)=>{const cw=(W-112-(n-1)*48)/n,bl=list.map(r=>{g.font=`900 ${s}px ${F}`;const h=wrap(r.w,cw-s*.8);g.font=`500 ${Math.round(s*.76)}px "Noto Sans JP",sans-serif`;const b=(r.x||[]).flatMap(x=>wrap(x,cw-s*.8));return {h,b,H:h.length*s*1.3+b.length*s*1.08+(b.length?s*.5:s*.22)}});
   const tot=bl.reduce((a,b)=>a+b.H,0),pack=lim=>{const cs=[[]];let y=0;for(const b of bl){if(y&&y+b.H>lim){cs.push([]);y=0}cs[cs.length-1].push(b);y+=b.H}return cs};
   let lim=Math.max(tot/n,...bl.map(b=>b.H));while(pack(lim).length>n)lim+=6;return {s,n,cw,lim,cs:pack(lim)}};
  const ns=list.length<4?[1]:list.length>24?[2,3]:[1,2];let best=null;
  for(const max of [675,900,1200,1500]){for(const s of [46,42,38,34,30,27])for(const n of ns){const p=plan(s,n);if(!best&&p.lim+275<=max)best={...p,H:max===675?675:Math.ceil(p.lim+275)}}
   if(best&&best.s>=(max===675?38:max===900?34:max===1200?30:27))break;if(max<1500)best=null}
  if(!best){const p=plan(24,3);best={...p,H:Math.ceil(p.lim+275)}}
  H=best.H;cols=best.cs;z=best}
 c.width=W;c.height=H;
 g.fillStyle='#fff8f2';g.fillRect(0,0,W,H);g.fillStyle=col;g.fillRect(0,0,W,150);
 g.fillStyle='#fff';g.font='900 30px '+F;const bw=g.measureText(badge).width+48;g.beginPath();g.roundRect?g.roundRect(56,43,bw,64,32):g.rect(56,43,bw,64);g.fill();g.fillStyle=col;g.fillText(badge,80,86);
 const room=(full?1040:1144)-56-bw-28;g.fillStyle='#fff';let hs=48;g.font=`900 ${hs}px ${F}`;while(g.measureText(head).width>room&&hs>22){hs-=2;g.font=`900 ${hs}px ${F}`}g.fillText(head,56+bw+28,75+hs*.36);
 if(full){cols.forEach((cl,i)=>{const x=56+i*(z.cw+48),s=z.s;let y=195;for(const b of cl){g.fillStyle=col;g.beginPath();g.arc(x+s*.22,y+s*.62,s*.2,0,7);g.fill();g.fillStyle='#2a1a10';g.font=`900 ${s}px ${F}`;let yy=y;for(const l of b.h){g.fillText(l,x+s*.8,yy+s*.98);yy+=s*1.3}g.fillStyle='#5f4c3d';g.font=`500 ${Math.round(s*.76)}px "Noto Sans JP",sans-serif`;for(const l of b.b){g.fillText(l,x+s*.8,yy+s*.8);yy+=s*1.08}y+=b.H}});face(1106,75,62)}
 else{const items=t.filter(l=>l.startsWith('・')).map(l=>l.slice(1)),more=(t.find(l=>/^…ほか|^ほか/.test(l))||'').replace(/👇/g,'');
  const n=Math.min(items.length,more?5:6),lh=n>4?66:74;g.font=`700 ${n>4?40:46}px ${F}`;
  items.slice(0,n).forEach((l,i)=>{const y=225+i*lh;g.fillStyle=col;g.beginPath();g.arc(76,y-14,10,0,7);g.fill();g.fillStyle='#2a1a10';let s=l;while(g.measureText(s).width>(ic&&i>0?820:1060)&&s.length>2)s=s.slice(0,-2)+'…';g.fillText(s,104,y)});
  if(more){g.fillStyle='#7a6656';g.font='700 30px '+F;g.fillText(more,104,225+n*lh)}}
 g.fillStyle=col;g.fillRect(0,H-75,W,75);if(!full)face(1060,450,122);
 g.fillStyle='#fff';g.font='900 32px '+F;g.fillText('プライズカレンダー',56,H-25);g.font='700 26px "Noto Sans JP",sans-serif';const u='clawdrunker.github.io';g.fillText(u,(full?1144:1020)-g.measureText(u).width,H-27);
 return c}
