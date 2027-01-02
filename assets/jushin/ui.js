// 重心シミュレーターの画面。物理は core.js（Rapier）、見た目は練習台とそろえる
const $ = id => document.getElementById(id);
// 台の画面は、白い画面でも黒い画面でも同じ色にする
const COL = { '--field': '#0a0d14', '--field-ink': '#d5d9e4', '--claw': '#ffffff', '--prize': '#8d7bff', '--good': '#FF9466', '--accent': '#FF9466', '--move': '#6f83b8' };
const css = n => COL[n];

// ---------- 状態 ----------
let C = null, K = null;
const S = {
  cfg: { boxW: 140, boxH: 250, boxD: 140, massG: 420, cogX: 0, cogY: -12, cogZ: -10, moveX: 0, moveY: 8, moveZ: 3, flip: false, gapPlus: 20, tube: 'pink', boxOffZ: 0, pvL: 25, pvR: 25, openDeg: 30, dropLimit: -20 },
  aim: { x: -40, z: 0 }, pose: null, sim: null, playing: false, busy: false, plays: 0,
  runs: null, scan: null, xray: true,
};

// ---------- 設定UI ----------
const sgn = (v, p, n) => (v > 0 ? p : v < 0 ? n : '') + (Math.abs(v) % 1 ? Math.abs(v).toFixed(1) : Math.abs(v));
const fmt = {
  boxW: v => v + 'mm', boxH: v => v + 'mm', boxD: v => v + 'mm', massG: v => v + 'g',
  cogX: v => v ? sgn(v, '右', '左') + 'mm' : '中', cogY: v => v ? sgn(v, '上（奥）', '下（手前）') + 'mm' : '中', cogZ: v => v ? sgn(v, '表', '裏') + 'mm' : '中',
  moveX: v => v ? '±' + v / 2 + 'mm' : '動かない', moveY: v => v ? '±' + v / 2 + 'mm' : '動かない', moveZ: v => v ? '±' + v / 2 + 'mm' : '動かない',
  gapPlus: v => '厚み+' + v + 'mm', boxOffZ: v => v ? sgn(v, '手前', '奥') + 'mm' : '中央', pvL: v => v, pvR: v => v, openDeg: v => v + '°', dropLimit: v => '爪先 ' + (v < 0 ? 'バー下' + -v + 'mm' : v > 0 ? 'バー上' + v + 'mm' : 'バーの高さ'),
};
const keys = Object.keys(fmt);
function syncUI() {
  const lim = { x: S.cfg.boxW / 2 * .8, y: S.cfg.boxH / 2 * .8, z: S.cfg.boxD / 2 * .8 };
  for (const a of ['X', 'Y', 'Z']) {
    const l = lim[a.toLowerCase()], el = $('s-cog' + a);
    el.min = -Math.floor(l); el.max = Math.floor(l);
    S.cfg['cog' + a] = Math.max(-l, Math.min(l, S.cfg['cog' + a]));
  }
  for (const k of keys) { $('s-' + k).value = S.cfg[k]; $('o-' + k).textContent = fmt[k](S.cfg[k]); }
  const lock = S.busy || S.playing;
  document.querySelectorAll('.jset input, .jset select, .jset button').forEach(el => el.disabled = lock);
  document.querySelectorAll('.nb').forEach(el => el.disabled = lock);
  $('s-tube').value = S.cfg.tube;
}
for (const k of keys) $('s-' + k).addEventListener('input', e => {
  S.cfg[k] = +e.target.value;
  if (['boxW', 'boxH', 'boxD', 'massG'].includes(k)) { $('s-preset').value = ''; $('presetNote').textContent = ''; }
  $('o-' + k).textContent = fmt[k](S.cfg[k]);
  S.pose = null; S.plays = 0; S.scan = null; clearResult(); rebuild();
});

// [横, 縦, 厚み, 重さ, 重心X, 重心Y, 重心Z, 動きX, 動きY, 動きZ, 傾向メモ]  ※重心はシリーズごとの目安。景品ごとの実測値ではない
const PRESETS = {
  gg: [140, 250, 140, 420, 0, -12, -10, 0, 8, 3, '裏側が重い箱が多く、少し下寄り。中身が上下に動くものもあります'],
  lumi: [200, 220, 130, 580, -3, 1, -10, 2.5, 2.5, 0, '裏側に1cmほど寄っていて、中身はほぼ動きません'],
  figa: [170, 230, 125, 650, -8, -9, 9, 0, 0, 0, '表側と下側が少し重め。重い箱で、中身はほぼ動きません'],
  dc: [140, 145, 90, 240, -5, -5, -2, 0, 0, 0, '下と裏にわずかに寄り、左右どちらかも少し重め。中身は動きません。軽いので弾かれやすい箱です'],
  amp: [190, 230, 100, 410, 8, 8, -1, 2.5, 2.5, 2.5, 'ほぼ真ん中で、少し右上寄り。中身がわずかに動きます'],
  grand: [150, 250, 180, 1090, 11, 7, -2.5, 2.5, 5, 5, 'とても重い箱。中身が5mmほど動きます'],
  noodle: [140, 200, 140, 340, 0, -10, -15, 15, 20, 9, '裏側がかなり重い箱。中身が上下左右に動き、傾いた側へ寄ります'],
  std: [150, 200, 100, 290, 0, -10, -7, 0, 10, 0, '裏側と下側が重い箱が多めです'],
  long: [110, 310, 80, 330, 0, 0, 0, 0, 0, 0, ''], small: [110, 150, 70, 180, 0, 0, 0, 0, 0, 0, ''], flat: [190, 250, 50, 280, 0, 0, 0, 0, 0, 0, ''],
};
function applySpec(v) {
  const c = S.cfg;
  [c.boxW, c.boxH, c.boxD, c.massG] = v; 
  if (v.length > 4) [c.cogX, c.cogY, c.cogZ, c.moveX, c.moveY, c.moveZ] = v.slice(4, 10);
}
$('s-preset').addEventListener('change', e => {
  const v = PRESETS[e.target.value]; if (!v) return;
  applySpec(v);
  $('presetNote').textContent = v[10] ? 'よくある傾向：' + v[10] + '。' : '';
  S.pose = null; S.plays = 0; S.scan = null; clearResult(); syncUI(); rebuild();
});
$('s-tube').addEventListener('change', e => { S.cfg.tube = e.target.value; S.pose = null; S.scan = null; clearResult(); rebuild(); });
function setFlip(f) { S.cfg.flip = f; $('fl-0').setAttribute('aria-pressed', !f); $('fl-1').setAttribute('aria-pressed', f); S.pose = null; S.plays = 0; S.scan = null; clearResult(); rebuild(); }
$('fl-0').onclick = () => setFlip(false); $('fl-1').onclick = () => setFlip(true);
// 操作ボタンの位置（左右）
function placeCtrl(left) { $('stage').classList.toggle('left', left); try { localStorage.setItem('jushin-left', left ? '1' : '0'); } catch {} }
try { placeCtrl(localStorage.getItem('jushin-left') === '1'); } catch {}
$('btn-swap').onclick = () => placeCtrl(!$('stage').classList.contains('left'));
function nudge(dx, dz) { if (S.busy || S.playing || !S.sim) return; if (S.sim.done) { setTrace(null); rebuild(); } S.aim = { x: S.aim.x + dx, z: S.aim.z + dz }; updateAimChip(); syncScene(); drawPad(); }
$('n-up').onclick = () => nudge(0, -5); $('n-down').onclick = () => nudge(0, 5); $('n-left').onclick = () => nudge(-5, 0); $('n-right').onclick = () => nudge(5, 0);
// ---------- 3D ----------
const cv = $('view3d');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.01, 10);
const controls = new THREE.OrbitControls(camera, cv);
controls.target.set(0, 0.12, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.95; controls.minDistance = 0.25; controls.maxDistance = 2;
function setView(v) {
  const p = { front: [0, 0.66, 1.3], side: [1.3, 0.6, 0.05], top: [0.001, 1.55, 0.05] }[v];
  camera.position.set(...p); controls.target.set(0, v === 'top' ? 0.2 : 0.33, 0); controls.update();
  ['front', 'side', 'top'].forEach(n => $('v-' + n).setAttribute('aria-pressed', n === v));
}
$('v-front').onclick = () => setView('front'); $('v-side').onclick = () => setView('side'); $('v-top').onclick = () => setView('top');
$('v-xray').onclick = () => { S.xray = !S.xray; $('v-xray').setAttribute('aria-pressed', S.xray); applyXray(); };
setView('front');

scene.add(new THREE.HemisphereLight(0xdff3f5, 0x2a2840, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(0.4, 1, 0.8); scene.add(sun);
// 床とガラス枠の雰囲気
const pit = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0x141826, roughness: 1 }));
pit.rotation.x = -Math.PI / 2; pit.position.y = -0.3; scene.add(pit);
const grid = new THREE.GridHelper(1.4, 28, 0x3a4262, 0x242a40); grid.position.y = -0.299; scene.add(grid);

const groups = { bars: new THREE.Group(), box: new THREE.Group(), claw: new THREE.Group(), marks: new THREE.Group() };
Object.values(groups).forEach(g => scene.add(g));
const matBar = new THREE.MeshStandardMaterial({ color: 0xc9d6d9, metalness: 0.85, roughness: 0.25 });
const matClaw = new THREE.MeshStandardMaterial({ color: 0xe8b54a, metalness: 0.6, roughness: 0.35 });
let boxMesh = null, boxMats = [], cogMesh = null, moveLines = null, armMeshes = [], headMesh = null, cableMesh = null, aimMesh = null, traceLine = null, ghost = null;

function clear(g) { while (g.children.length) { const o = g.children.pop(); o.geometry?.dispose?.(); } }
function buildStatic() {
  clear(groups.bars);
  const tubeCol = { pink: 0xd98ca0, clear: 0xd8e6ea, none: 0xc9d6d9 }[S.cfg.tube];
  const matTube = new THREE.MeshStandardMaterial({ color: tubeCol, metalness: S.cfg.tube === 'none' ? .85 : .2, roughness: S.cfg.tube === 'none' ? .25 : .5 });
  for (const b of S.sim.bars) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(K.BAR_R, K.BAR_R, K.BAR_LEN, 20), matTube);
    m.rotation.z = Math.PI / 2; m.position.set(b.x, b.y, b.z); groups.bars.add(m);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.02), new THREE.MeshStandardMaterial({ color: 0x4a5168 }));
      p.position.set(sx * K.BAR_LEN / 2, b.y - 0.15, b.z); groups.bars.add(p);
    }
  }
  for (const y of S.sim.bays) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(K.BAR_LEN, 0.01, Math.abs(y.z1 - y.z0)), new THREE.MeshStandardMaterial({ color: 0x232838, roughness: .9 }));
    m.position.set(0, y.y - 0.005, (y.z0 + y.z1) / 2); groups.bars.add(m);
  }
}
function buildBox() {
  clear(groups.box);
  const W = S.cfg.boxW / 1000, H = S.cfg.boxH / 1000, D = S.cfg.boxD / 1000;
  const base = new THREE.Color(css('--prize') || '#F2A38E');
  boxMats = [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial({ color: i === 2 ? base.clone().offsetHSL(0, 0, .06) : base, roughness: .7, transparent: true }));
  boxMesh = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), boxMats);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxMesh.geometry), new THREE.LineBasicMaterial({ color: 0x2a1f66, transparent: true, opacity: .5 }));
  boxMesh.add(edges);
  // 重心マーク（白黒の球）と、中身が動く範囲
  cogMesh = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), new THREE.MeshBasicMaterial({ color: 0x111111, depthTest: false }));
  const ring = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: .9 }));
  ring.renderOrder = 9; cogMesh.renderOrder = 10; cogMesh.add(ring); ring.scale.setScalar(1);
  boxMesh.add(cogMesh);
  const c = S.cfg, pts = [];
  const cx = c.cogX / 1000, cy = c.cogY / 1000, cz = c.cogZ / 1000;
  if (c.moveX) pts.push(cx - c.moveX / 2000, cy, cz, cx + c.moveX / 2000, cy, cz);
  if (c.moveY) pts.push(cx, cy - c.moveY / 2000, cz, cx, cy + c.moveY / 2000, cz);
  if (c.moveZ) pts.push(cx, cy, cz - c.moveZ / 2000, cx, cy, cz + c.moveZ / 2000);
  if (pts.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    moveLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffd23f, depthTest: false })); moveLines.renderOrder = 8; boxMesh.add(moveLines);
  }
  cogMesh.position.set(cx, cy, cz);
  groups.box.add(boxMesh);
  applyXray();
}
function applyXray() { boxMats.forEach(m => { m.opacity = S.xray ? .55 : 1; m.depthWrite = !S.xray; m.needsUpdate = true; }); if (cogMesh) cogMesh.visible = S.xray; if (moveLines) moveLines.visible = S.xray; }
// アイコンと同じ悪魔のクレーン。部品は練習台（practice/ui.js）と同じ
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
function devilHead() {
const M = { chrome: new THREE.MeshStandardMaterial({ color: 0xaab2c0, metalness: .5, roughness: .35 }) }, headM = new THREE.Group();
M.devil=new THREE.MeshStandardMaterial({color:0xa81f63,metalness:.15,roughness:.28});
M.devilArm=new THREE.MeshStandardMaterial({color:0xa81f63,metalness:.15,roughness:.3});
M.horn=new THREE.MeshStandardMaterial({color:0xe8303c,metalness:.1,roughness:.35});
M.wing=new THREE.MeshStandardMaterial({color:0x8c1850,metalness:.1,roughness:.55,side:THREE.DoubleSide});
{const body=new THREE.Mesh(new THREE.SphereGeometry(1,36,24),M.devil);body.scale.set(.56,.34,.4);body.position.y=.06;headM.add(body);
 const cap=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,.16,24),M.chrome);cap.position.y=.42;headM.add(cap);
 for(const sx of[-1,1]){
   const hr=new THREE.Mesh(new THREE.SphereGeometry(.12,18,14),M.devil);hr.position.set(sx*.46,-.16,0);headM.add(hr); // アームの付け根
   // 角：外へ開いて先が内に曲がる
   const pts=[[.27,.32],[.36,.44],[.39,.56],[.35,.68]];for(let k=0;k<3;k++){const a=new THREE.Vector3(sx*pts[k][0],pts[k][1],.05),b=new THREE.Vector3(sx*pts[k+1][0],pts[k+1][1],.05),d=b.clone().sub(a);
     const m=new THREE.Mesh(new THREE.CylinderGeometry([.07,.045,.004][k],[.095,.07,.045][k],d.length()*1.06,14),M.horn);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());headM.add(m);}
   // 羽
   const w=new THREE.Shape();w.moveTo(0,0);w.quadraticCurveTo(.12,.34,.5,.42);w.quadraticCurveTo(.43,.28,.47,.14);w.quadraticCurveTo(.35,.2,.31,.03);w.quadraticCurveTo(.2,.11,.15,-.08);w.quadraticCurveTo(.08,-.02,0,0);
   const wg=new THREE.Mesh(new THREE.ExtrudeGeometry(w,{depth:.025,bevelEnabled:false}),M.wing);wg.position.set(sx*.48,.12,-.1);wg.scale.x=sx;wg.rotation.y=-sx*.25;headM.add(wg);}
 // 顔（正面と、側面カメラの側）
 const fc=canvasTex(512,320,(x,w,h)=>{x.clearRect(0,0,w,h);const eye=(cx,s)=>{x.save();x.translate(cx,112);x.scale(s,1);
     x.fillStyle='#1c0712';x.beginPath();x.moveTo(-78,-44);x.lineTo(62,4);x.quadraticCurveTo(52,52,0,52);x.quadraticCurveTo(-60,48,-78,-44);x.fill();
     x.fillStyle='#ffd83d';x.beginPath();x.moveTo(-62,-24);x.lineTo(46,13);x.quadraticCurveTo(36,40,0,40);x.quadraticCurveTo(-46,36,-62,-24);x.fill();
     x.fillStyle='#1c0712';x.beginPath();x.ellipse(4,16,8,18,0,0,7);x.fill();x.restore();};
   eye(150,1);eye(362,-1);
   x.strokeStyle='#1c0712';x.lineWidth=12;x.lineCap='round';x.beginPath();x.moveTo(146,206);x.quadraticCurveTo(256,262,366,206);x.stroke();
   x.fillStyle='#fff';for(const cx of[186,326]){x.beginPath();x.moveTo(cx-18,226);x.lineTo(cx+18,226+(cx<256?6:-6)+4);x.lineTo(cx,274);x.fill();}
   x.fillStyle='rgba(255,120,150,.55)';for(const cx of[70,442]){x.beginPath();x.ellipse(cx,196,40,20,0,0,7);x.fill();}});
 const face=new THREE.MeshBasicMaterial({map:fc,transparent:true,depthWrite:false});
 // 丸い本体に沿わせる
 const g=new THREE.SphereGeometry(1,28,18,Math.PI*.5-.85,1.7,Math.PI*.5-.62,1.3),front=new THREE.Mesh(g,face);front.scale.set(-.57,.35,.415);front.rotation.y=0;front.name='face';
 const fh=new THREE.Group();fh.add(front);fh.position.y=.06;fh.userData.face=1;headM.add(fh);M.face=face;}
return headM;
}
function buildClaw() {
  clear(groups.claw);
  headMesh = new THREE.Group();
  const devil = devilHead(); devil.scale.setScalar(K.PIVOT_DX / .46); devil.position.y = -K.HEAD.h / 2 + .16 * K.PIVOT_DX / .46;
  headMesh.add(devil); groups.claw.add(headMesh);
  cableMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 16), new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: .5 })); groups.claw.add(cableMesh);
  const matArm = new THREE.MeshStandardMaterial({ color: 0xb0266c, roughness: .35, metalness: .15 });
  const matTip = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: .5, roughness: .35 });
  armMeshes = [-1, 1].map(s => {
    const g = new THREE.Group();
    for (const seg of K.armSegs(s)) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(seg.len, seg.t, K.ARM_W), seg.tip ? matTip : matArm);
      m.position.set(seg.cx, seg.cy, 0); m.rotation.z = seg.ang; g.add(m);
    }
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, K.ARM_W + 0.006, 12), matArm);
    hinge.rotation.x = Math.PI / 2; g.add(hinge);
    g.userData.side = s; groups.claw.add(g); return g;
  });
  aimMesh = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.012, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(css('--accent')), depthTest: false, side: THREE.DoubleSide }));
  aimMesh.rotation.x = -Math.PI / 2; aimMesh.renderOrder = 11; groups.marks.add(aimMesh);
}
function setTrace(points) {
  if (traceLine) { groups.marks.remove(traceLine); traceLine.geometry.dispose(); traceLine = null; }
  if (!points || points.length < 2) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  traceLine = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xffd23f, dashSize: 0.006, gapSize: 0.004, depthTest: false }));
  traceLine.computeLineDistances(); traceLine.renderOrder = 7; groups.marks.add(traceLine);
}
function setGhost(pose) {
  if (ghost) { groups.marks.remove(ghost); ghost.geometry.dispose(); ghost = null; }
  if (!pose) return;
  ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S.cfg.boxW / 1000, S.cfg.boxH / 1000, S.cfg.boxD / 1000)), new THREE.LineDashedMaterial({ color: 0xcfe6e8, dashSize: .006, gapSize: .005, transparent: true, opacity: .55 }));
  ghost.computeLineDistances();
  ghost.position.set(...pose.p); ghost.quaternion.set(...pose.q); groups.marks.add(ghost);
}
function syncScene() {
  const s = S.sim; if (!s) return;
  const g = s.geomPose(); boxMesh.position.set(...g.p); boxMesh.quaternion.set(...g.q);
  if (cogMesh && s.shiftNow) { const sh = s.shiftNow(); cogMesh.position.set((S.cfg.cogX + sh.x) / 1000, (S.cfg.cogY + sh.y) / 1000, (S.cfg.cogZ + sh.z) / 1000); }
  const playing = S.playing;
  const hx = playing ? s.head.x : S.aim.x / 1000, hz = playing ? s.head.z : S.aim.z / 1000;
  const hy = playing ? s.head.y : K.HEAD_HOME;
  headMesh.position.set(hx, hy + K.HEAD.h / 2, hz);
  const topY = 1.1, rodLen = Math.max(0.01, topY - hy - K.HEAD.h);
  cableMesh.scale.y = rodLen; cableMesh.position.set(hx, hy + K.HEAD.h + rodLen / 2, hz);
  if (playing) {
    const ap = s.armPoses();
    armMeshes.forEach((m, i) => { m.position.set(...ap[i].p); m.quaternion.set(...ap[i].q); });
  } else {
    const oa = S.cfg.openDeg * Math.PI / 180;
    armMeshes.forEach(m => { const sd = m.userData.side; m.position.set(hx + sd * K.PIVOT_DX, hy, hz); m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), sd * oa); });
  }
  aimMesh.visible = !playing;
  const top = Math.max(...s.corners().map(v => v.y));
  aimMesh.position.set(hx, top + 0.002, hz);
}
function resize() {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  renderer.setSize(r.width, r.height, false); camera.fov = r.width / r.height < 1.15 ? 46 : 43; camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(cv);
const landMQ = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
const toStage = () => { if (landMQ.matches ) setTimeout(() => $('stage').scrollIntoView({ block: 'start' }), 250); };
landMQ.addEventListener?.('change', toStage); toStage();
function loop() {
  controls.update();
  if (C) renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- シミュレーション ----------
function cfgFor() { return Object.assign({}, S.cfg); }
function rebuild() {
  if (!C || S.playing) return;
  S.sim?.free?.();
  S.sim = C.createSim(cfgFor(), S.pose);
  buildStatic(); buildBox(); syncScene(); updateAimChip(); drawPad();
}
function updateAimChip() {
  const g = S.sim ? S.sim.geomPose() : { p: [0, 0, 0] };
  const dx = Math.round(S.aim.x - g.p[0] * 1000), dz = Math.round(S.aim.z - g.p[2] * 1000);
  $('chip-aim').textContent = `狙い 横${dx === 0 ? '中央' : (dx > 0 ? '右' : '左') + Math.abs(dx) + 'mm'}・${dz === 0 ? '奥行中央' : (dz > 0 ? '手前' : '奥') + Math.abs(dz) + 'mm'}`;
}
function variants() {
  // 重心の動く範囲の両端と、狙いの誤差（±5mm）を試す
  const c = S.cfg, list = [{ label: '基本', cog: { x: c.cogX, y: c.cogY, z: c.cogZ }, ax: 0, az: 0 }];
  const ax = { X: ['左', '右'], Y: ['下', '上'], Z: ['裏', '表'] };
  for (const a of ['X', 'Y', 'Z']) {
    const mv = c['move' + a]; if (!mv) continue;
    [-1, 1].forEach((s, i) => { const cog = { x: c.cogX, y: c.cogY, z: c.cogZ }; cog[a.toLowerCase()] += s * mv / 2; list.push({ label: '重心' + ax[a][i] + 'へ', cog, ax: 0, az: 0 }); });
  }
  // 「入れ方で個体差あり」：左右・上下の重心が逆になった個体
  if (Math.abs(c.cogX) >= 3) list.push({ label: '左右逆の個体', cog: { x: -c.cogX, y: c.cogY, z: c.cogZ }, ax: 0, az: 0 });
  for (const [dx, dz, l] of [[-5, 0, '狙い左5mm'], [5, 0, '狙い右5mm'], [0, -5, '狙い奥5mm'], [0, 5, '狙い手前5mm']]) list.push({ label: l, cog: { x: c.cogX, y: c.cogY, z: c.cogZ }, ax: dx, az: dz });
  return list;
}
function runOne(v, aim) {
  const s = C.createSim(cfgFor(), S.pose, v.cog);
  s.startPlay(aim.x + v.ax, aim.z + v.az);
  const r = s.runToEnd(); s.free(); return r;
}
function describe(rs) {
  const n = rs.length, wins = rs.filter(r => r.won).length;
  const avg = k => rs.reduce((t, r) => t + r[k], 0) / n;
  const pitch = avg('pitch'), roll = avg('roll'), dz = avg('dz'), dx = avg('dx'), yaw = avg('yaw');
  const parts = [];
  if (Math.abs(pitch) > 8) parts.push(`${pitch > 0 ? '奥側が浮いて手前' : '手前側が浮いて奥'}へ傾く（平均${Math.abs(Math.round(pitch))}°）`);
  if (Math.abs(roll) > 8) parts.push(`${roll > 0 ? '右側が浮いて左' : '左側が浮いて右'}へ傾く（${Math.abs(Math.round(roll))}°）`);
  if (Math.abs(dz) > 8) parts.push(`${dz > 0 ? '手前' : '奥'}へ${Math.abs(Math.round(dz))}mmずれる`);
  if (Math.abs(dx) > 8) parts.push(`${dx > 0 ? '右' : '左'}へ${Math.abs(Math.round(dx))}mmずれる`);
  if (Math.abs(yaw) > 10) parts.push(`${Math.abs(Math.round(yaw))}°ほど回る`);
  const sinkN = rs.filter(r => !r.won && r.sink > 15).length;
  return { n, wins, pitch, roll, dz, dx, text: parts.length ? parts.join('、') : 'ほとんど動かない', sinkN };
}
function showPrediction(rs, vs) {
  const d = describe(rs);
  const v = $('verdict');
  if (d.wins === d.n) { v.className = 'verdict good'; v.textContent = '取れそうです'; }
  else if (d.wins > 0) { v.className = 'verdict good'; v.textContent = `${d.n}通りのうち${d.wins}通りで取れます`; }
  else if (d.text !== 'ほとんど動かない') { v.className = 'verdict'; v.textContent = '動きますが、まだ取れません'; }
  else { v.className = 'verdict'; v.textContent = 'ほとんど動きません'; }
  const carry = rs.filter(r => r.kind === 'carry').length, drop = rs.filter(r => r.kind === 'drop').length;
  let msg = `${d.n}通り試して、獲得は${d.wins}通り` + (d.wins ? `（バーの間に落下${drop}・持ち上げ${carry}）` : '') + `。主な動き：${d.text}。`;
  if (carry) msg += '持ち上げは、取り出し口まで運べれば獲得です。';
  if (!d.wins && d.sinkN) msg += `${d.sinkN}通りでバーの間に沈みます（縦ハメに近い形）。「次の1手へ」で続きを試せます。`;
  if (d.wins && d.wins < d.n) msg += '狙いや中身が少しずれると結果が変わる位置です。';
  if (S.cfg.massG < 270) msg += '軽い箱なので、実際の台では弾かれて飛びやすくなります。';
  if (S.cfg.moveX + S.cfg.moveY + S.cfg.moveZ > 0) msg += '傾いた側へ中身が寄る動きも計算に入れています。';
  $('pred').textContent = msg;
  // 傾向バー
  const bars = $('bars'); bars.hidden = false; bars.textContent = '';
  const row = (label, val, max, unit, good) => {
    const r = document.createElement('div'); r.className = 'barrow';
    const l = document.createElement('span'); l.textContent = label;
    const t = document.createElement('div'); t.className = 'track'; const f = document.createElement('div'); f.className = 'fill' + (good ? ' good' : ''); f.style.width = Math.min(100, Math.abs(val) / max * 100) + '%'; t.append(f);
    const b = document.createElement('b'); b.textContent = unit(val);
    r.append(l, t, b); bars.append(r);
  };
  row('獲得', d.wins / d.n, 1, x => Math.round(x * 100) + '%', true);
  row('前後の傾き', d.pitch, 90, x => (x > 0 ? '手前' : x < 0 ? '奥' : '') + Math.abs(Math.round(x)) + '°');
  row('左右の傾き', d.roll, 90, x => (x > 0 ? '左' : x < 0 ? '右' : '') + Math.abs(Math.round(x)) + '°');
  row('前後のずれ', d.dz, 60, x => (x > 0 ? '手前' : x < 0 ? '奥' : '') + Math.abs(Math.round(x)) + 'mm');
  // 個別パターン
  const runs = $('runs'); runs.hidden = false; runs.textContent = ''; $('runs-hint').hidden = false;
  vs.forEach((vv, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'run' + (rs[i].won ? ' win' : '');
    b.textContent = vv.label + (rs[i].won ? '（獲得）' : ''); b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { runs.querySelectorAll('.run').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); animate(vv); };
    runs.append(b);
  });
}
function clearResult() { $('verdict').className = 'verdict'; $('verdict').textContent = S.plays ? S.plays + '手目のあと' : 'まだ予測していません'; $('bars').hidden = true; $('runs').hidden = true; $('runs-hint').hidden = true; setTrace(null); setGhost(null); }
function setBusy(b) { S.busy = b; ['btn-predict', 'btn-scan', 'btn-reset'].forEach(id => $(id).disabled = b); if (b) $('btn-next').disabled = true; syncUI(); }

async function predict() {
  if (S.busy || S.playing) return;
  setBusy(true); $('chip-phase').textContent = '予測中…';
  await new Promise(r => setTimeout(r, 20));
  const vs = variants(), rs = [];
  for (const v of vs) { rs.push(runOne(v, S.aim)); await new Promise(r => setTimeout(r, 0)); }
  S.runs = { vs, rs, aim: { ...S.aim } };
  showPrediction(rs, vs);
  setBusy(false);
  animate(vs[0], true);
}
function animate(v, first) {
  if (S.playing) return;
  S.sim?.free?.();
  S.sim = C.createSim(cfgFor(), S.pose, v.cog);
  setGhost(S.sim.geomPose());
  const aim = S.runs ? S.runs.aim : S.aim;
  S.sim.startPlay(aim.x + v.ax, aim.z + v.az);
  S.playing = true; setBusy(true);
  const PH = { descend: 'アーム下降', press: '景品に当たる', close: '爪を閉じる', lift: '持ち上げ', hold: '保持', release: '爪を開く', settle: '動きを観察' };
  let last = performance.now(), acc = 0;
  const tick = now => {
    acc += Math.min(60, now - last) / 1000; last = now;
    while (acc >= K.DT && !S.sim.done) { S.sim.step(); acc -= K.DT; }
    $('chip-phase').textContent = (PH[S.sim.phase] || '') + (v.label !== '基本' ? '（' + v.label + '）' : '');
    syncScene(); setTrace(S.sim.trace);
    if (S.sim.done) {
      S.playing = false; setBusy(false);
      $('chip-phase').textContent = S.sim.result.won ? '獲得！' : '結果（' + v.label + '）';
      S.lastEnd = S.sim.result.won ? null : S.sim.result.endPose;
      $('btn-next').disabled = S.sim.result.won;
      syncScene(); return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
$('btn-predict').onclick = predict;
$('btn-next').onclick = () => { if (!S.lastEnd) return; S.pose = S.lastEnd; S.plays += 1; S.scan = null; clearResult(); rebuild(); $('pred').textContent = `${S.plays}手目のあとの箱の位置です。次の狙いを決めて予測してください。`; };
$('btn-reset').onclick = () => { S.pose = null; S.plays = 0; S.scan = null; S.runs = null; clearResult(); rebuild(); $('chip-phase').textContent = '狙いを決めてください'; $('pred').textContent = '最初の置き方に戻しました。'; };

// ---------- スキャン ----------
$('btn-scan').onclick = async () => {
  if (S.busy || S.playing) return;
  setBusy(true);
  const g = S.sim.geomPose(), cx = g.p[0] * 1000, cz = g.p[2] * 1000;
  const hw = S.cfg.boxW / 2 + 45, hd = S.cfg.boxH / 2 + 10; // 箱は寝かせて置くので、奥行は箱の縦
  const sx = Math.max(10, Math.round(hw * 2 / 12)), sz = Math.max(8, Math.round(hd * 2 / 13));
  const cells = [];
  for (let z = cz - hd; z <= cz + hd + .1; z += sz) for (let x = cx - hw; x <= cx + hw + .1; x += sx) cells.push({ x: Math.round(x), z: Math.round(z) });
  S.scan = { cells: [], sx, sz };
  const base = { label: '基本', cog: { x: S.cfg.cogX, y: S.cfg.cogY, z: S.cfg.cogZ }, ax: 0, az: 0 };
  const alt = S.cfg.moveY || S.cfg.moveX || S.cfg.moveZ ? variants()[1] : null;
  for (let i = 0; i < cells.length; i++) {
    const r1 = runOne(base, cells[i]);
    const r2 = alt ? runOne(alt, cells[i]) : null;
    const wins = (r1.won ? 1 : 0) + (r2 && r2.won ? 1 : 0), n = r2 ? 2 : 1;
    S.scan.cells.push({ ...cells[i], win: wins / n, move: Math.max(Math.abs(r1.pitch), Math.abs(r1.roll), r1.sink === 999 ? 90 : r1.sink) });
    $('chip-phase').textContent = '位置を調べています ' + Math.round((i + 1) / cells.length * 100) + '%';
    if (i % 4 === 3) { drawPad(); await new Promise(r => setTimeout(r, 0)); }
  }
  drawPad(); setBusy(false); $('chip-phase').textContent = '狙いを決めてください';
  const best = S.scan.cells.slice().sort((a, b) => b.win - a.win || b.move - a.move)[0];
  const wins = S.scan.cells.filter(c => c.win > 0).length;
  S.aim = { x: best.x, z: best.z }; updateAimChip(); syncScene(); drawPad();
  $('pred').textContent = wins ? '図のオレンジ色が取れる位置です。いちばん確実そうな位置に狙いを合わせました。「この位置で予測する」で動きを確認できます。' : '図の色が濃い位置ほど、箱が大きく動きます。いちばん動く位置に狙いを合わせました。';
  $('verdict').className = wins ? 'verdict good' : 'verdict'; $('verdict').textContent = wins ? `取れる位置は${wins}か所` : 'この1手で取れる位置はありません';
};

// ---------- 狙いパッド ----------
const pad = $('pad'), pctx = pad.getContext('2d');
const PAD = { r: 0.17 }; // 表示範囲 ±170mm
const toPad = (x, z) => [(x / 1000 / (PAD.r * 2) + .5) * pad.width, (z / 1000 / (PAD.r * 2) + .5) * pad.height];
function drawPad() {
  if (!S.sim) return;
  const w = pad.width, h = pad.height, k = w / (PAD.r * 2 * 1000), u = w / (pad.clientWidth || w);
  pctx.fillStyle = css('--field'); pctx.fillRect(0, 0, w, h);
  pctx.strokeStyle = 'rgba(200,210,240,.09)'; pctx.lineWidth = 1;
  for (let m = -170; m <= 170; m += 10) { const [a] = toPad(m, 0); pctx.beginPath(); pctx.moveTo(a, 0); pctx.lineTo(a, h); pctx.stroke(); const [, b] = toPad(0, m); pctx.beginPath(); pctx.moveTo(0, b); pctx.lineTo(w, b); pctx.stroke(); }
  // スキャン結果
  if (S.scan) for (const c of S.scan.cells) {
    const [px, pz] = toPad(c.x, c.z);
    const cw = S.scan.sx * k, ch = S.scan.sz * k;
    if (c.win > 0) { pctx.fillStyle = css('--good'); pctx.globalAlpha = .35 + .55 * c.win; }
    else { pctx.fillStyle = css('--move'); pctx.globalAlpha = Math.min(.8, c.move / 60); }
    pctx.fillRect(px - cw / 2, pz - ch / 2, cw - 1, ch - 1); pctx.globalAlpha = 1;
  }
  // バー
  // 外側の棚と落とし口
  for (const b of S.sim.bays) { const [, y0] = toPad(0, b.z0 * 1000), [, y1] = toPad(0, b.z1 * 1000); pctx.fillStyle = 'rgba(200,210,240,.08)'; pctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }
  pctx.lineWidth = K.BAR_R * 2000 * k;
  for (const b of S.sim.bars) { const [, y] = toPad(0, b.z * 1000); pctx.strokeStyle = S.cfg.tube === 'pink' ? '#d98ca0' : '#b8c9cc'; pctx.globalAlpha = b.outer ? .6 : 1; pctx.beginPath(); pctx.moveTo(0, y); pctx.lineTo(w, y); pctx.stroke(); pctx.globalAlpha = 1; }
  // 箱（上から見た輪郭）
  const cs = S.sim.corners().map(v => ({ x: v.x * 1000, z: v.z * 1000, y: v.y }));
  const top = cs.slice().sort((a, b) => b.y - a.y).slice(0, 4);
  const cx = top.reduce((t, v) => t + v.x, 0) / 4, cz = top.reduce((t, v) => t + v.z, 0) / 4;
  top.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
  pctx.fillStyle = 'rgba(141,123,255,.28)'; pctx.strokeStyle = css('--prize'); pctx.lineWidth = 2;
  pctx.beginPath(); top.forEach((v, i) => { const [a, b] = toPad(v.x, v.z); i ? pctx.lineTo(a, b) : pctx.moveTo(a, b); }); pctx.closePath(); pctx.fill(); pctx.stroke();
  // 重心
  const cw = S.sim.cogWorld(); const [gx, gzp] = toPad(cw[0] * 1000, cw[2] * 1000);
  pctx.fillStyle = '#fff'; pctx.strokeStyle = '#111'; pctx.lineWidth = 1.5;
  pctx.beginPath(); pctx.arc(gx, gzp, 6 * u, 0, Math.PI * 2); pctx.fill(); pctx.stroke();
  pctx.fillStyle = '#111'; for (const a of [0, Math.PI]) { pctx.beginPath(); pctx.moveTo(gx, gzp); pctx.arc(gx, gzp, 6 * u, a, a + Math.PI / 2); pctx.closePath(); pctx.fill(); }
  // 爪の開き幅（狙い位置）
  const [ax, az] = toPad(S.aim.x, S.aim.z);
  const oa = S.cfg.openDeg * Math.PI / 180, tp = K.armPts(1).slice(-3, -2)[0];
  const reach = (K.PIVOT_DX + tp[0] * Math.cos(oa) - tp[1] * Math.sin(oa)) * 1000 * k;
  pctx.strokeStyle = css('--claw'); pctx.lineWidth = 2 * u;
  for (const s of [-1, 1]) { pctx.beginPath(); pctx.moveTo(ax + s * 6, az); pctx.lineTo(ax + s * reach, az); pctx.stroke(); pctx.fillStyle = css('--claw'); pctx.fillRect(ax + s * reach - 3, az - K.ARM_W * 500 * k, 6, K.ARM_W * 1000 * k); }
  pctx.strokeStyle = css('--accent'); pctx.lineWidth = 2 * u;
  pctx.beginPath(); pctx.arc(ax, az, 5 * u, 0, Math.PI * 2); pctx.moveTo(ax - 9 * u, az); pctx.lineTo(ax + 9 * u, az); pctx.moveTo(ax, az - 9 * u); pctx.lineTo(ax, az + 9 * u); pctx.stroke();
  pctx.fillStyle = css('--field-ink'); pctx.font = `700 ${Math.round(13 * u)}px "Zen Kaku Gothic New",sans-serif`; pctx.textAlign = 'center';
  pctx.fillText(S.cfg.flip ? '手前（箱の上側）' : '手前', w / 2, h - 7 * u); pctx.fillText(S.cfg.flip ? '奥' : '奥（箱の上側）', w / 2, 17 * u); pctx.globalAlpha = 1;
}
let padDrag = false;
pad.addEventListener('pointerdown', e => { if (S.busy || S.playing || !S.sim) return; padDrag = true; pad.setPointerCapture(e.pointerId); padSet(e); });
pad.addEventListener('pointermove', e => { if (padDrag) padSet(e); });
pad.addEventListener('pointerup', () => padDrag = false);
pad.addEventListener('pointercancel', () => padDrag = false);
function padSet(e) {
  const r = pad.getBoundingClientRect();
  S.aim = { x: Math.round(((e.clientX - r.left) / r.width - .5) * PAD.r * 2000), z: Math.round(((e.clientY - r.top) / r.height - .5) * PAD.r * 2000) };
  updateAimChip(); syncScene(); drawPad();
}

// ---------- 起動 ----------
scene.background = new THREE.Color(css('--field'));
syncUI(); resize(); loop();
try {
  const RAPIER = await import('https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.11.2/rapier.es.js');
  await RAPIER.init();
  C = window.CraneSim3DFactory(RAPIER); K = C.constants;
  buildClaw(); rebuild();
  $('loading').hidden = true; $('chip-phase').textContent = '狙いを決めてください';
  ['btn-predict', 'btn-scan', 'btn-reset'].forEach(id => $(id).disabled = false);
} catch (e) {
  $('loading').textContent = '読み込めませんでした。通信を確認して、ページを開き直してください。';
  console.error(e);
}