// ゲーセン一覧：現在地から近い順に並べる。位置情報はこの端末の中だけで使い、どこにも送らない
(()=>{
const box=document.getElementById('near');if(!box||!window.ARCS)return;
const S=window.ARCS;
const btn=box.querySelector('button.btn'),msg=box.querySelector('.nmsg'),list=box.querySelector('.its'),sel=box.querySelector('select'),more=box.querySelector('.nmore');
let here=null,shown=10;
const dist=(a,b)=>{const R=6371e3,r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lng-a.lng)*r;const x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const fmt=m=>m<1000?`${Math.round(m/10)*10}m`:`${(m/1000).toFixed(m<10000?1:0)}km`;
const walk=m=>m<=2500?`・徒歩${Math.max(1,Math.round(m*1.3/80))}分ほど`:'';
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(){
  const ch=sel.value;const rows=S.filter(s=>!ch||s.ch===ch).map(s=>({...s,d:dist(here,s)})).sort((a,b)=>a.d-b.d);
  list.innerHTML=rows.slice(0,shown).map(s=>`<li class="it gc"><span class="when nd">${fmt(s.d)}</span><div class="what"><div class="tags"><span class="mk">${esc(s.ch)}</span><span class="nw">${esc(s.w)}</span></div><div class="ti gcn">${esc(s.nm)}</div><div class="nm">${esc(s.ad)}${walk(s.d)}</div>
<div class="gcl"><a href="${esc(s.url)}" rel="noopener">${/bsp-prize\.jp/.test(s.url)?'店舗情報（バンプレストナビ）':'公式の店舗ページ'} ↗</a><a href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}" rel="noopener">ここへの道順 ↗</a><a href="${esc(s.ws)}.html?ch=${encodeURIComponent(s.ch)}#${esc(s.id)}">クチコミ</a></div></div></li>`).join('');
  more.hidden=rows.length<=shown;
  if(rows.length&&rows[0].d>30000)msg.textContent='いちばん近いお店でも30km以上はなれています。このページは東京23区のお店だけを載せています。';
}
btn.onclick=()=>{
  if(!navigator.geolocation){msg.textContent='この端末・ブラウザでは現在地が使えません。';return}
  msg.textContent='現在地を調べています…';btn.disabled=true;
  navigator.geolocation.getCurrentPosition(p=>{here={lat:p.coords.latitude,lng:p.coords.longitude};msg.textContent='現在地から近い順です（直線距離）。';btn.textContent='現在地を調べ直す';btn.disabled=false;box.classList.add('on');shown=10;render()},
    e=>{btn.disabled=false;msg.textContent=e.code===1?'位置情報の利用が許可されませんでした。ブラウザの設定で、このサイトの位置情報を「許可」にしてからもう一度押してください。':'現在地を取得できませんでした。電波のよい場所でもう一度お試しください。'},
    {enableHighAccuracy:false,timeout:15000,maximumAge:60000});
};
sel.onchange=()=>{if(here){shown=10;render()}};
more.onclick=()=>{shown+=10;render()};
})();
