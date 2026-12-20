// 商品写真をタップすると大きく表示する（バンプレストは高画質版に差し替え。2本指で拡大もできる）
(()=>{let box;
const close=()=>{if(box){box.remove();box=null;document.body.style.overflow=''}};
const open=(src,name,href,site)=>{close();box=document.createElement('div');box.className='zoom';box.setAttribute('role','dialog');box.setAttribute('aria-label','商品の写真');
 const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 box.innerHTML=`<button type="button" class="zx" aria-label="閉じる">×</button><figure><img src="${esc(src)}" alt="${esc(name)}" referrerpolicy="no-referrer"><figcaption><b>${esc(name)}</b>${href?`<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">公式の商品ページ ↗</a><small>出典：${esc(site)}</small>`:''}</figcaption></figure>`;
 box.addEventListener('click',e=>{if(e.target===box||e.target.closest('.zx')||e.target.tagName==='IMG')close()});
 document.body.append(box);
 // バンプレストの写真は元の高画質版（2000px）があるので、読み込めたら差し替える
 const hi=/bsp-prize\.jp\/files_thumbnail\//.test(src)?src.replace('/files_thumbnail/','/files/').replace(/\/\d+w_\d+h\.jpg$/,''):'';
 if(hi){const im=box.querySelector('img'),pre=new Image();pre.referrerPolicy='no-referrer';pre.onload=()=>{if(im.isConnected)im.src=hi};pre.src=hi}document.body.style.overflow='hidden';box.querySelector('.zx').focus()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.addEventListener('click',e=>{const a=e.target.closest('[data-zoom]');if(!a)return;e.preventDefault();
 const im=a.querySelector('img');open(a.dataset.zoom||im.src,im.alt,a.dataset.href||a.getAttribute('href'),a.dataset.site||'')});
})();
