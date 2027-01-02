(function(){
if(!window.THREE||!window.CANNON){document.getElementById('feed').innerHTML='<div class="err">3D表示の読み込みに失敗しました。ページを再読み込みしてください。</div>';return;}
const $=id=>document.getElementById(id);
const G=createCore(CANNON);

// ---------- renderer ----------
const cv=$('cv'),feed=$('feed');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true});
R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x0a0d14);
// simple studio reflection so chrome reads as chrome
(function(){const pm=new THREE.PMREMGenerator(R);const es=new THREE.Scene();
  const room=new THREE.Mesh(new THREE.BoxGeometry(20,20,20),new THREE.MeshBasicMaterial({color:0x223044,side:THREE.BackSide}));es.add(room);
  const lamp=(c,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)};
  lamp(0xffffff,0,9.5,0,14,4);lamp(0xff7fb0,-9,3,0,4,10);lamp(0x7fd8ff,9,3,0,4,10);lamp(0xfff2d0,0,2,9,10,3);
  scene.environment=pm.fromScene(es,0.04).texture;})();
scene.add(new THREE.HemisphereLight(0xdfe8ff,0x1a2230,0.8));
const sun=new THREE.DirectionalLight(0xffffff,1.15);sun.position.set(1.5,9,4);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:20});sun.shadow.bias=-0.0008;scene.add(sun);
const pinkL=new THREE.PointLight(0xff5fa0,0.6,9);pinkL.position.set(-2.6,5.5,-2);scene.add(pinkL);
const cyanL=new THREE.PointLight(0x5fd0ff,0.6,9);cyanL.position.set(2.6,5.5,-2);scene.add(cyanL);

const camF=new THREE.PerspectiveCamera(42,0.75,0.1,60);camF.position.set(0,7.0,11.6);camF.lookAt(0,1.9,0);
const camS=new THREE.PerspectiveCamera(46,4/3,0.1,60);camS.position.set(10.2,6.0,0.4);camS.lookAt(0,2.0,0.75);camS.layers.enable(1);
let mainCam='front',autoCam=true,practice=true;

// ---------- textures ----------
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
const texBack=canvasTex(512,512,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#24124a');g.addColorStop(1,'#0b2a4a');x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let i=0;i<140;i++){x.fillStyle=['#ff5fa0','#5fd0ff','#ffcf3f'][i%3];x.globalAlpha=.25+Math.random()*.4;x.beginPath();x.arc(Math.random()*w,Math.random()*h,2+Math.random()*5,0,7);x.fill()}
  x.globalAlpha=1;x.fillStyle='#ffcf3f';x.font='bold 54px sans-serif';x.textAlign='center';x.fillText('PRIZE ZONE',w/2,120);x.fillStyle='#fff';x.font='28px monospace';x.fillText('No.07',w/2,165)});
const texFelt=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#1e3f6b';x.fillRect(0,0,w,h);for(let i=0;i<4000;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.06})`;x.fillRect(Math.random()*w,Math.random()*h,1,1)}});
texFelt.wrapS=texFelt.wrapT=THREE.RepeatWrapping;texFelt.repeat.set(3,3);
const texShelf=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#14161c';x.fillRect(0,0,w,h);x.strokeStyle='#2b2f3a';x.lineWidth=10;for(let i=-w;i<w*2;i+=40){x.beginPath();x.moveTo(i,0);x.lineTo(i+h,h);x.stroke()}});
texShelf.wrapS=texShelf.wrapT=THREE.RepeatWrapping;
const boxFaces=(()=>{
  const front=canvasTex(512,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ff7aa8');g.addColorStop(1,'#7a5cff');x.fillStyle=g;x.fillRect(0,0,w,h);
    x.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<8;i++){x.beginPath();x.arc(60+i*60,200-(i%2)*40,26,0,7);x.fill()}
    x.fillStyle='#fff';x.font='bold 64px sans-serif';x.textAlign='center';x.fillText('限定フィギュア',w/2,110);
    x.font='bold 30px monospace';x.fillStyle='#ffe66b';x.fillText('PRIZE  ver.2',w/2,160);
    x.strokeStyle='#fff';x.lineWidth=8;x.strokeRect(6,6,w-12,h-12)});
  const top=canvasTex(512,256,(x,w,h)=>{x.fillStyle='#f6f1ff';x.fillRect(0,0,w,h);x.fillStyle='#7a5cff';x.fillRect(0,0,w,46);x.fillRect(0,h-46,w,46);
    x.fillStyle='#ff7aa8';x.font='bold 54px sans-serif';x.textAlign='center';x.fillText('★ PRIZE ★',w/2,h/2+18)});
  const side=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#7a5cff';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='bold 40px sans-serif';x.textAlign='center';x.fillText('非売品',w/2,h/2+14)});
  const m=t=>new THREE.MeshStandardMaterial({map:t,roughness:.45,metalness:0});
  const art=canvasTex(320,448,(x,w,h)=>{x.fillStyle='#ffcfc9';x.fillRect(0,0,w,h);x.strokeStyle='#245a55';x.lineWidth=10;x.strokeRect(5,5,w-10,h-10);
    const cx=w/2;x.fillStyle='#fff';x.beginPath();x.ellipse(cx,h*.8,70,16,0,0,7);x.fill();
    x.fillStyle='#245a55';x.fillRect(cx-22,h*.55,16,h*.25);x.fillRect(cx+6,h*.55,16,h*.16);
    x.fillStyle='#ee9a8c';x.beginPath();x.moveTo(cx-20,h*.3);x.lineTo(cx+20,h*.3);x.lineTo(cx+55,h*.58);x.lineTo(cx-55,h*.58);x.closePath();x.fill();
    x.fillStyle='#fff';x.beginPath();x.arc(cx,h*.24,30,0,7);x.fill();x.fillStyle='#245a55';x.beginPath();x.arc(cx,h*.21,33,Math.PI,0);x.fill();
    x.strokeStyle='#fff';x.lineWidth=7;x.beginPath();x.moveTo(cx-24,h*.34);x.lineTo(cx-80,h*.44);x.moveTo(cx+24,h*.34);x.lineTo(cx+80,h*.44);x.stroke();
    x.fillStyle='#245a55';x.font='bold 22px sans-serif';x.textAlign='center';x.fillText('PRIZE FIGURE',cx,h-26)});
  // box lies flat with the figure art facing up; its long side runs across the bars
  return [m(side),m(side),m(art),m(top),m(top),m(top)];
})();

// ---------- materials ----------
const M={
  chrome:new THREE.MeshStandardMaterial({color:0xe7ebf0,metalness:1,roughness:.18}),
  steel:new THREE.MeshStandardMaterial({color:0xb7bec8,metalness:.9,roughness:.32}),
  rubber:new THREE.MeshStandardMaterial({color:0x2b2430,roughness:.75}),
  gold:new THREE.MeshStandardMaterial({color:0xffcf3f,metalness:.6,roughness:.3}),
  felt:new THREE.MeshStandardMaterial({map:texFelt,roughness:1}),
  shelf:new THREE.MeshStandardMaterial({map:texShelf,roughness:.8}),
  guard:new THREE.MeshStandardMaterial({color:0xbfe9ff,transparent:true,opacity:.35,roughness:.1}),
  back:new THREE.MeshStandardMaterial({map:texBack,roughness:.9,emissive:0xffffff,emissiveMap:texBack,emissiveIntensity:.35}),
  wall:new THREE.MeshStandardMaterial({color:0x1b2230,roughness:.8}),
  pit:new THREE.MeshBasicMaterial({color:0x020304}),
  well:new THREE.MeshStandardMaterial({color:0x3a2f5c,roughness:.9}),
  tubePink:new THREE.MeshStandardMaterial({color:0xff8fb8,roughness:.55}),
  tubeClear:new THREE.MeshStandardMaterial({color:0xe8f6ff,roughness:.05,metalness:.1,transparent:true,opacity:.45}),
  eye:new THREE.MeshStandardMaterial({color:0x1b1410,roughness:.3}),
};

// ---------- scene objects ----------
let stage=new THREE.Group();scene.add(stage);
const prizeMeshes=new Map();
function shadowy(o){o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});return o}
function buildStage(){
  scene.remove(stage);stage=new THREE.Group();scene.add(stage);
  for(const m of prizeMeshes.values())scene.remove(m);prizeMeshes.clear();
  const F=G.floorY,bridge=G.mode==='bridge';
  // pit / chute darkness
  const pit=new THREE.Mesh(new THREE.PlaneGeometry(5.6,4.8),M.pit);pit.rotation.x=-Math.PI/2;pit.position.y=-2.1;stage.add(pit);
  for(const s of G.statics){
    if(s.kind==='bar'){const g=new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(s.r*.7,s.r*.7,s.len,20),M.chrome));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(s.r,s.r,s.len*.96,24),s.tube==='clear'?M.tubeClear:M.tubePink));
      if(s.alongX)g.rotation.z=Math.PI/2;else g.rotation.x=Math.PI/2;g.position.set(s.cx,s.cy,s.cz);stage.add(g);
      if(s.tube==='none')g.children[1].visible=false;
      continue;}
    if(s.tag==='glass'||(s.tag==='wall'&&s.cx>0))continue; // right side is glass for the side camera
    const mat=s.tag==='floor'?(bridge?M.shelf:M.felt):s.tag==='pitfloor'?M.well:s.tag==='bay'?M.shelf:(s.tag==='guard'||s.tag==='stopper')?M.guard:s.tag==='back'?M.back:M.wall;
    const m=new THREE.Mesh(new THREE.BoxGeometry(s.hx*2,s.hy*2,s.hz*2),mat);m.position.set(s.cx,s.cy,s.cz);stage.add(m);
  }
  // exit marker
  const ring=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.6),new THREE.MeshBasicMaterial({color:0xffcf3f,transparent:true,opacity:.12}));
  ring.rotation.x=-Math.PI/2;ring.position.set(-1.95,F-0.4,1.6);if(!bridge)stage.add(ring);
  // gantry rails
  for(const x of[-2.75,2.75]){const r=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,4.8),M.steel);r.position.set(x,6.45,0);stage.add(r)}
  shadowy(stage);
  for(const p of G.prizes)addPrizeMesh(p);
}
function addPrizeMesh(p){
  let g=new THREE.Group();
  if(p.type==='box'){const m=new THREE.Mesh(new THREE.BoxGeometry(p.he.x*2,p.he.y*2,p.he.z*2),boxFaces);m.position.set(-p.com.x,-p.com.y,-p.com.z);g.add(m);
    // practice aid: centre of gravity drawn on the outer box — red cross lines across the top face, a pin
    // standing out of the box so it reads from the front camera, and an x-ray dot at the true point inside
    const red=new THREE.MeshBasicMaterial({color:0xff2d55}),redX=new THREE.MeshBasicMaterial({color:0xff2d55,depthTest:false,transparent:true,opacity:.8});
    const mk=new THREE.Group();mk.name='com';const top=new THREE.Group();top.name='top';mk.add(top);
    const lx=new THREE.Mesh(new THREE.BoxGeometry(p.he.x*2,.008,.025),red);lx.name='lx';
    const lz=new THREE.Mesh(new THREE.BoxGeometry(.025,.008,p.he.z*2),red);lz.name='lz';
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.012,28),red);
    const pin=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.6,10),red);pin.position.y=.3;
    const head=new THREE.Mesh(new THREE.SphereGeometry(.1,16,12),red);head.position.y=.62;
    // range bands: inner = balance-catch sweet spot (about ±2.5cm), outer = still tilts toward the heavy side (about ±5cm)
    const zone=(r,op)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({color:0xff2d55,transparent:true,opacity:op,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;return m;};
    const z2=zone(.5,.32);z2.material.color.set(0xffb020);z2.position.y=-.002;const z1=zone(.25,.6);z1.position.y=-.001;
    const edge=new THREE.Mesh(new THREE.RingGeometry(.235,.25,40),new THREE.MeshBasicMaterial({color:0xff2d55,side:THREE.DoubleSide}));edge.rotation.x=-Math.PI/2;
    top.add(z2,z1,edge,lx,lz,disc,pin,head);
    const xr=new THREE.Mesh(new THREE.SphereGeometry(.07,16,12),redX);xr.renderOrder=10;mk.add(xr);
    g.add(mk);}
  else{
    const mat=new THREE.MeshStandardMaterial({color:p.col,roughness:.95});
    const body=new THREE.Mesh(new THREE.SphereGeometry(.55,28,20),mat);g.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.42,28,20),mat);head.position.set(0,0,-.78);g.add(head);
    const ry=p.name==='うさぎ'?.34:.14;
    for(const sx of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat);e.scale.set(.12,ry,.09);
      e.position.set(sx*.2,.3+ry*.7,-.82);e.rotation.z=-sx*.15;g.add(e);
      const eye=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),M.eye);eye.position.set(sx*.15,.1,-1.15);g.add(eye)}
    const nose=new THREE.Mesh(new THREE.SphereGeometry(.065,10,8),M.eye);nose.position.set(0,-.02,-1.2);g.add(nose);
  }
  if(p.type==='plush'){const w=new THREE.Group();w.add(g);w.scale.setScalar(p.k);g=w}
  shadowy(g);scene.add(g);prizeMeshes.set(p,g);
}
// claw
const clawG=new THREE.Group();scene.add(clawG);
const headM=new THREE.Group();
// アイコンと同じ悪魔のクレーン：赤紫の丸い本体に、角・コウモリの羽・つり目と牙
M.devil=new THREE.MeshStandardMaterial({color:0x5e0c36,metalness:.35,roughness:.28});
M.devilArm=new THREE.MeshStandardMaterial({color:0x74123f,metalness:.55,roughness:.3});
M.horn=new THREE.MeshStandardMaterial({color:0xc81824,metalness:.1,roughness:.35});
M.wing=new THREE.MeshStandardMaterial({color:0x4d0a28,metalness:.1,roughness:.55,side:THREE.DoubleSide});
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
clawG.add(headM);
const cable=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1,8),M.steel);clawG.add(cable);
const railX=new THREE.Mesh(new THREE.BoxGeometry(5.6,.12,.14),M.steel);clawG.add(railX);
const carriage=new THREE.Mesh(new THREE.BoxGeometry(.6,.24,.5),M.wall);clawG.add(carriage);
function armMesh(body){const g=new THREE.Group();
  body.shapes.forEach((s,i)=>{const he=s.halfExtents;const m=new THREE.Mesh(new THREE.BoxGeometry(he.x*2,he.y*2,he.z*2),i===2&&G.cfg.rubber?M.rubber:M.devilArm);
    m.position.copy(body.shapeOffsets[i]);m.quaternion.copy(body.shapeOrientations[i]);g.add(m)});
  return shadowy(g)}
let armLM=null,armRM=null;
function buildClaw(){if(armLM)clawG.remove(armLM,armRM);armLM=armMesh(G.armL);armRM=armMesh(G.armR);clawG.add(armLM,armRM);shadowy(headM)}

function syncMeshes(){
  for(const [p,m] of prizeMeshes){m.position.copy(p.body.position);m.quaternion.copy(p.body.quaternion);
    if(p.type==='box'){m.children[0].position.set(-p.com.x,-p.com.y,-p.com.z);const mk=m.getObjectByName('com');mk.visible=practice;
      const t=mk.getObjectByName('top');t.position.set(0,p.he.y-p.com.y+0.006,0);t.getObjectByName('lx').position.x=-p.com.x;t.getObjectByName('lz').position.z=-p.com.z;}
  }
  const h=G.head.position,as=G.armScale;headM.position.copy(h);headM.quaternion.copy(G.head.quaternion);headM.scale.setScalar(as);
  armLM.position.copy(G.armL.position);armLM.quaternion.copy(G.armL.quaternion);
  armRM.position.copy(G.armR.position);armRM.quaternion.copy(G.armR.quaternion);
  const top=6.4,len=top-(h.y+.42*as);cable.scale.y=len;cable.position.set(h.x,h.y+.42*as+len/2,h.z);
  railX.position.set(0,6.45,h.z);carriage.position.set(h.x,6.32,h.z);
}

// ---------- player standing at the glass (only the side camera sees them) ----------
const faceCv=document.createElement('canvas');faceCv.width=faceCv.height=256;const faceTex=new THREE.CanvasTexture(faceCv);faceTex.encoding=THREE.sRGBEncoding;
let faceNow='';
function drawFace(ex){if(ex===faceNow)return;faceNow=ex;const x=faceCv.getContext('2d');x.clearRect(0,0,256,256);
  x.fillStyle=ex==='despair'?'#e9d9cf':'#ffd9bf';x.beginPath();x.arc(128,128,124,0,7);x.fill();
  x.save();x.beginPath();x.arc(128,128,124,0,7);x.clip();x.fillStyle='#3a2a22';x.fillRect(0,0,256,62);x.beginPath();x.ellipse(60,70,40,22,0.4,0,7);x.ellipse(196,70,40,22,-0.4,0,7);x.fill();x.restore();  // fringe
  const ink='#2b1d18';x.strokeStyle=ink;x.fillStyle=ink;x.lineCap='round';x.lineWidth=8;
  const brow=(dl,dr)=>{x.beginPath();x.moveTo(70,92+dl);x.lineTo(106,92-dl);x.moveTo(150,92-dr);x.lineTo(186,92+dr);x.stroke();};
  const dots=()=>{x.beginPath();x.arc(88,128,10,0,7);x.arc(168,128,10,0,7);x.fill();};
  const sweat=(n)=>{x.fillStyle='#7cc7ff';for(let i=0;i<n;i++){x.beginPath();x.ellipse(206-i*20,96+i*26,9,14,0,0,7);x.fill();}x.fillStyle=ink;};
  if(ex==='happy'){x.lineWidth=9;x.beginPath();x.arc(88,132,16,Math.PI*1.1,Math.PI*1.9);x.arc(168,132,16,Math.PI*1.1,Math.PI*1.9);x.stroke();
    x.fillStyle='#c2413a';x.beginPath();x.arc(128,168,40,0,Math.PI);x.fill();x.fillStyle='#ff9aa2';x.beginPath();x.ellipse(62,160,20,11,0,0,7);x.ellipse(194,160,20,11,0,0,7);x.fill();
    x.fillStyle='#ffd23f';for(const[sx,sy]of[[36,50],[226,60],[214,206]]){x.beginPath();for(let k=0;k<8;k++){const r=k%2?6:16,a=k*Math.PI/4;x.lineTo(sx+r*Math.cos(a),sy+r*Math.sin(a));}x.fill();}}
  else if(ex==='focus'){brow(-4,-4);x.beginPath();x.moveTo(74,130);x.lineTo(102,130);x.moveTo(154,130);x.lineTo(182,130);x.stroke();x.beginPath();x.moveTo(110,182);x.lineTo(146,182);x.stroke();}
  else if(ex==='worry'){brow(10,10);dots();x.beginPath();x.arc(128,200,22,Math.PI*1.15,Math.PI*1.85);x.stroke();sweat(1);}
  else if(ex==='grim'){brow(-14,-14);x.beginPath();x.moveTo(74,132);x.lineTo(102,128);x.moveTo(154,128);x.lineTo(182,132);x.stroke();
    x.fillStyle='#fff';x.fillRect(100,172,56,22);x.strokeRect(100,172,56,22);x.beginPath();for(let i=1;i<4;i++){x.moveTo(100+i*14,172);x.lineTo(100+i*14,194);}x.moveTo(100,183);x.lineTo(156,183);x.lineWidth=4;x.stroke();sweat(2);}
  else if(ex==='despair'){brow(16,16);x.lineWidth=7;x.beginPath();x.moveTo(76,124);x.lineTo(100,136);x.moveTo(100,124);x.lineTo(76,136);x.moveTo(156,124);x.lineTo(180,136);x.moveTo(180,124);x.lineTo(156,136);x.stroke();
    x.beginPath();x.moveTo(98,196);for(let i=0;i<=6;i++)x.lineTo(98+i*10,i%2?186:198);x.stroke();x.fillStyle='#7cc7ff';x.fillRect(80,140,12,56);x.fillRect(164,140,12,56);sweat(3);}
  else{dots();x.beginPath();x.arc(128,170,26,Math.PI*0.15,Math.PI*0.85);x.stroke();}
  faceTex.needsUpdate=true;}
const player=new THREE.Group();
{const B=c=>new THREE.MeshBasicMaterial({color:c});
 const torso=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,2.1,20),B(0x2f6fb3));torso.position.y=2.7;player.add(torso);
 const hood=new THREE.Mesh(new THREE.TorusGeometry(.42,.12,10,24),B(0x285e98));hood.rotation.x=Math.PI/2;hood.position.y=3.75;player.add(hood);
 const head=new THREE.Group();head.position.y=4.35;head.name='head';
 const skull=new THREE.Mesh(new THREE.SphereGeometry(.55,28,20),B(0x3a2a22));head.add(skull);
 const face=new THREE.Mesh(new THREE.CircleGeometry(.5,32),new THREE.MeshBasicMaterial({map:faceTex,transparent:true}));face.position.z=.57;head.add(face);
 player.add(head);
 for(const s of[-1,1]){const arm=new THREE.Group();arm.name=s<0?'armL':'armR';arm.position.set(s*.62,3.55,0);
   const a=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,1.3,10),B(0x2f6fb3));a.position.y=-.65;arm.add(a);
   const hnd=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),B(0xffd9bf));hnd.position.y=-1.35;arm.add(hnd);arm.rotation.x=-0.6;player.add(arm);}
 player.position.set(2.2,-1.9,3.05);player.rotation.y=2.4;player.scale.setScalar(0.8);   // faces the machine but turned toward the side camera
 player.traverse(o=>o.layers.set(1));scene.add(player);}
let cheer=0;
function playerMood(dt){let ex;const spent=G.since*100;
  if(cheer>0){cheer-=dt;ex='happy';}
  else if(['movingX','movingZ','waitZ','descend','closing','lift'].includes(G.phase)&&spent<900)ex='focus';
  else ex=spent<=300?'normal':spent<=800?'worry':spent<=1500?'grim':'despair';
  drawFace(ex);const t=performance.now()/1000,head=player.getObjectByName('head');
  player.position.y=-1.9+(cheer>0?Math.abs(Math.sin(t*9))*.35:0);
  // the face turns to the side camera so the player's expression reads on the live feed
  head.lookAt(camS.position);head.rotateX(ex==='despair'?0.35:ex==='grim'?0.12:0);
  for(const n of['armL','armR'])player.getObjectByName(n).rotation.x=cheer>0?-2.8+Math.sin(t*12)*.2:-0.6;}
const target=new THREE.Group();target.visible=false;scene.add(target);
{const col=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,4,16),new THREE.MeshBasicMaterial({color:0xffcf3f,transparent:true,opacity:.6,depthWrite:false}));col.position.y=2;target.add(col);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.16,.26,32),new THREE.MeshBasicMaterial({color:0xffcf3f,side:THREE.DoubleSide,transparent:true,opacity:.9,depthTest:false}));ring.rotation.x=-Math.PI/2;ring.renderOrder=11;target.add(ring);
 target.userData.ring=ring;}

// ---------- sizing & render ----------
function resize(){const r=feed.getBoundingClientRect();R.setSize(r.width,r.height,false)}
new ResizeObserver(resize).observe(feed);resize();
function render(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  const main=mainCam==='front'?camF:camS,pip=mainCam==='front'?camS:camF;
  R.setScissorTest(true);
  main.aspect=w/h;if(main===camF)camF.fov=w/h<.9?49:42;main.updateProjectionMatrix();R.setViewport(0,0,w,h);R.setScissor(0,0,w,h);R.render(scene,main);
  const pw=Math.round(w*.38),ph=Math.round(pw*.75),px=w-pw-10,py=h-ph-10;
  pip.aspect=pw/ph;if(pip===camF)camF.fov=42;pip.updateProjectionMatrix();R.setViewport(px,py,pw,ph);R.setScissor(px,py,pw,ph);R.render(scene,pip);
  R.setScissorTest(false);
}
function setCam(c){mainCam=c;$('camF').setAttribute('aria-pressed',c==='front');$('camS').setAttribute('aria-pressed',c==='side');
  $('camname').textContent=c==='front'?'正面カメラ':'側面カメラ';$('pipname').textContent=c==='front'?'側面':'正面';}

// ---------- UI ----------
const stats={plays:0,wins:0};
function ui(){
  const ph=G.phase;
  $('bx').disabled=!(ph==='ready'||ph==='movingX');$('bz').disabled=!(ph==='waitZ'||ph==='movingZ'||G.canStop());
  const sw=G.swayCm(),sn=$('swayNow'),act=ph!=='idle'&&+G.cfg.sway>0;sn.hidden=!act;if(act)sn.textContent='ヘッドの揺れ '+sw.toFixed(1)+'cm';
  $('bx').classList.toggle('on',ph==='movingX');$('bz').classList.toggle('on',ph==='movingZ');
  $('play').disabled=ph!=='idle';$('recenter').disabled=ph!=='idle'||G.mode!=='bridge';for(const id of['reset','mode','armSize','boxType','drillGo','gap','claw','armLen','start','tube0','tube1','tube2','tube3','boxW','boxT','boxL','boxScale','teachGo','comX','comY','comZ'])$(id).disabled=ph!=='idle';
  customUI();$('lamp').hidden=!G.power().hot;
  const ct=$('comtag'),show=practice&&G.mode==='bridge';ct.hidden=!show;if(show){const w=comWords();if(ct.textContent!==w)ct.textContent=w;}
}
function status(s){$('status').textContent=s}
function renderStats(){$('wallet').textContent=(stats.plays*100).toLocaleString()+'円';$('sWin').textContent=stats.wins+'個';
  $('sCost').textContent=stats.wins?Math.round(stats.plays*100/stats.wins).toLocaleString()+'円':'—';$('sSince').textContent=G.since+'回';}
function bindHold(el,down,up){
  el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){};down();ui()});
  const u=()=>{up();ui()};el.addEventListener('pointerup',u);el.addEventListener('pointercancel',u);el.addEventListener('lostpointercapture',u);
}
bindHold($('bx'),()=>{G.pressX();if(G.phase==='movingX')status('離すと止まります')},G.releaseX);
bindHold($('bz'),()=>{const d=G.phase==='descend';G.pressZ();if(G.phase==='movingZ')status('離すとアームが下ります');else if(d&&G.stopReq)status('この高さで閉じます')},G.releaseZ);
$('play').addEventListener('click',()=>{if(G.play()){$('won').hidden=true;stats.plays++;{const t=feed.getBoundingClientRect();if(t.top<0||$('play').getBoundingClientRect().bottom>innerHeight-($('play').closest('body').querySelector('.tabbar')?.offsetHeight||0))scrollTo({top:scrollY+t.top-8,behavior:'instant'});}renderStats();setCam('front');status('①を押している間、アームが横へ動きます');ui()}});
// キー操作：①＝→ D 1、②＝↑ W 2 スペース、C＝カメラ。入力欄にいるときは何もしない
const KEY=e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.closest?.('input:not([type=checkbox]),select,textarea'))return '';
  const k=e.key.length===1?e.key.toLowerCase():e.key;return ['ArrowRight','ArrowLeft','d','1'].includes(k)?'x':['ArrowUp','w','2',' '].includes(k)?'z':k==='c'?'c':'';};
addEventListener('keydown',e=>{const k=KEY(e);if(!k||(G.phase==='idle'&&k!=='c'))return;if(k!=='c')e.preventDefault();if(e.repeat)return;
  if(k==='x'){G.pressX();if(G.phase==='movingX')status('離すと止まります')}else if(k==='z'){G.pressZ();if(G.phase==='movingZ')status('離すとアームが下ります')}else setCam(mainCam==='front'?'side':'front');ui()});
addEventListener('keyup',e=>{const k=KEY(e);if(!k)return;if(G.phase!=='idle'&&k!=='c')e.preventDefault();if(k==='x')G.releaseX();if(k==='z')G.releaseZ();ui()});
addEventListener('blur',()=>{G.releaseX();G.releaseZ();});
$('camF').onclick=()=>setCam('front');$('camS').onclick=()=>setCam('side');$('pip').onclick=()=>setCam(mainCam==='front'?'side':'front');
$('camAuto').onclick=()=>{autoCam=!autoCam;$('camAuto').setAttribute('aria-pressed',autoCam)};
const cfgSet=(k,v,rebuild)=>{G.cfg[k]=v;if(rebuild&&G.phase==='idle')G.build();machineLabel()};
for(const s of['L','R'])$('pv'+s).oninput=e=>{$('pv'+s+'v').textContent=e.target.value;cfgSet('pv'+s,+e.target.value)};
$('lift').oninput=e=>{$('liftv').textContent=e.target.value;cfgSet('lift',+e.target.value)};
$('armLen').onchange=e=>cfgSet('armLen',+e.target.value,true);
$('rubber').onchange=e=>{cfgSet('rubber',e.target.value==='1');buildClaw()};
$('claw').onchange=e=>cfgSet('claw',+e.target.value,true);
$('open').onchange=e=>cfgSet('open',e.target.value);
$('gap').onchange=e=>{const old=G.cfg.gap;cfgSet('gap',+e.target.value);if(G.cfg.boxType!=='custom')G.build();else if(!customBox()){e.target.value=old;cfgSet('gap',old);}};
for(const k of['sway','swayDamp'])$(k).oninput=e=>{$(k+'v').textContent=e.target.value;cfgSet(k,+e.target.value)};
// 自分で入れるサイズ。橋の隙間より短い箱は置いた時点で落ちるので、置かずに知らせる
function customBox(){const c=G.cfg,el=['boxW','boxT','boxL','boxScale'];if(G.phase!=='idle')return false;
  const n={...c};for(const k of el){const i=$(k),v=parseFloat(i.value);if(!(v>0)){$('boxMsg').textContent='数字を入れてください';return false}n[k]=Math.max(+i.min,Math.min(+i.max,v));i.value=n[k];}
  const d=G.boxDim(n),need=G.minLen(n);
  if(d.l<need){$('boxMsg').textContent='奥行き'+d.l.toFixed(1)+'cmでは橋の隙間に落ちます。'+need.toFixed(1)+'cm以上にしてください（前の箱のままです）';return false}
  Object.assign(c,{boxW:n.boxW,boxT:n.boxT,boxL:n.boxL,boxScale:n.boxScale});G.build();target.visible=false;
  $('boxMsg').textContent=d.w.toFixed(1)+'×'+d.t.toFixed(1)+'×'+d.l.toFixed(1)+'cm、重さは通常箱の約'+d.m.toFixed(1)+'倍';return true}
for(const k of['boxW','boxT','boxL','boxScale'])$(k).onchange=customBox;
function customUI(){const on=G.cfg.boxType==='custom';$('customBox').hidden=!on;$('prizeSize').disabled=on||G.phase!=='idle';}
document.querySelectorAll('.tubeSel').forEach(el=>{el.value=G.cfg.tubes[+el.dataset.i];el.onchange=e=>{G.cfg.tubes[+el.dataset.i]=e.target.value;if(G.phase==='idle')G.build()}});
$('depth').onchange=e=>cfgSet('depth',e.target.value);
$('boxType').onchange=e=>{const v=e.target.value;target.visible=false;cfgSet('boxType',v);if(v==='custom'){if(!customBox())G.build()}else G.build();customUI()};
$('hit').onchange=e=>cfgSet('hit',e.target.value);
$('twist0').onchange=e=>{cfgSet('twist0',+e.target.value);G.toHome()};
$('twistDrop').onchange=e=>cfgSet('twistDrop',e.target.value==='rand'?'rand':+e.target.value);
for(const k of['comX','comZ','comY'])$(k).onchange=e=>cfgSet(k,e.target.value,true);
$('shift').onchange=e=>cfgSet('shift',e.target.value==='1');
$('practice').onchange=e=>{practice=e.target.checked;saveLast()};

// ---- saved settings (kept in this browser only)
const CTRL={mode:'mode',armSize:'armSize',prizeSize:'prizeSize',pvL:'pvL',pvR:'pvR',lift:'lift',armLen:'armLen',claw:'claw',rubber:'rubber',open:'open',boxType:'boxType',depth:'depth',hit:'hit',twist0:'twist0',twistDrop:'twistDrop',start:'start',gap:'gap',comX:'comX',comZ:'comZ',comY:'comY',shift:'shift',sway:'sway',swayDamp:'swayDamp',boxW:'boxW',boxT:'boxT',boxL:'boxL',boxScale:'boxScale'};
function snapshot(){return {mode:G.mode,armScale:G.armScale,prizeScale:G.prizeScale,practice,cfg:JSON.parse(JSON.stringify(G.cfg))}}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v))}catch(_){return null}}
function applySnap(sn){if(!sn||G.phase!=='idle')return;
  Object.assign(G.cfg,{boxType:'normal'},sn.cfg||{});const c0=G.cfg;
  // settings saved before the descent/hit rework
  if(!['skim','below','button'].includes(c0.depth))c0.depth=c0.depth==='skim'?'skim':'below';
  if(sn.cfg&&!sn.cfg.hit)c0.hit=c0.contactStop===false?'hard':({weak:'light',mid:'mid',strong:'hard'})[c0.push]||'light';G.mode=sn.mode||G.mode;G.armScale=sn.armScale||1;G.prizeScale=sn.prizeScale||1;practice=sn.practice!==false;
  const c=G.cfg,v={mode:G.mode,armSize:G.armScale,prizeSize:G.prizeScale,pvL:c.pvL,pvR:c.pvR,lift:c.lift,armLen:c.armLen,claw:c.claw,rubber:c.rubber?'1':'0',open:c.open,depth:c.depth,
    boxType:c.boxType||'normal',hit:c.hit,twist0:c.twist0??0,twistDrop:c.twistDrop??0,start:c.start,gap:c.gap,comX:c.comX,comZ:c.comZ,comY:c.comY,shift:c.shift?'1':'0',sway:c.sway,swayDamp:c.swayDamp,boxW:c.boxW,boxT:c.boxT,boxL:c.boxL,boxScale:c.boxScale};
  for(const k in CTRL)$(CTRL[k]).value=String(v[k]);
  for(const k of['pvL','pvR','lift','sway','swayDamp'])$(k+'v').textContent=c[k];
  if(c.boxType==='custom'&&G.boxDim().l<G.minLen())c.boxType='normal',$('boxType').value='normal';
  document.querySelectorAll('.tubeSel').forEach(el=>el.value=c.tubes[+el.dataset.i]);
  $('prob').checked=!!c.prob;$('pvL').disabled=$('pvR').disabled=$('lift').disabled=!!c.prob;$('practice').checked=practice;
  G.build(G.mode);}
function saveLast(){store('crane-last',snapshot())}
function listPresets(){const all=store('crane-presets')||{};const sel=$('presetList');sel.innerHTML='<option value="">保存した設定を選ぶ</option>';
  for(const n of Object.keys(all))sel.insertAdjacentHTML('beforeend','<option></option>'),sel.lastChild.value=n,sel.lastChild.textContent=n;return all}
function msg(t){$('presetMsg').textContent=t}
$('presetSave').onclick=()=>{const n=$('presetName').value.trim()||('設定 '+new Date().toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
  const all=store('crane-presets')||{};all[n]=snapshot();store('crane-presets',all);listPresets();$('presetList').value=n;$('presetName').value='';msg('「'+n+'」を保存しました')};
$('presetLoad').onclick=()=>{const n=$('presetList').value;if(!n){msg('読み込む設定を選んでください');return}
  if(G.phase!=='idle'){msg('プレイが終わってから読み込めます');return}applySnap((store('crane-presets')||{})[n]);saveLast();msg('「'+n+'」を読み込みました')};
$('presetDel').onclick=()=>{const n=$('presetList').value;if(!n){msg('削除する設定を選んでください');return}
  const all=store('crane-presets')||{};delete all[n];store('crane-presets',all);listPresets();msg('「'+n+'」を削除しました')};
$('settings').addEventListener('change',()=>setTimeout(saveLast,0));
function arrow(){const r=G.mode==='bridge'&&G.cfg.start==='right';$('bx').innerHTML='<span class="an">①</span>'+(r?'←':'→')+'<small>横</small>';}
$('start').onchange=e=>{cfgSet('start',e.target.value);G.toHome();arrow()};
$('prob').onchange=e=>{cfgSet('prob',e.target.checked);G.since=0;G.ceiling=8+Math.floor(Math.random()*8);$('pvL').disabled=$('pvR').disabled=$('lift').disabled=e.target.checked;renderStats()};
function comWords(){const p=G.prizes.find(q=>q.type==='box');if(!p)return'';const h=p.he,c=p.com;
  const f=(v,lim,a,b)=>v<-lim?a:v>lim?b:'';const w=[f(c.z,0.12*h.z,'奥（頭側）','手前（台座側）'),f(c.x,0.12*h.x,'左','右'),f(c.y,0.2*h.y,'下面','上面')].filter(Boolean);
  const d=(v,a,b)=>Math.abs(v)<0.05?'':(v<0?a:b)+Math.abs(v*10).toFixed(1);const n=[d(c.x,'左','右'),d(c.z,'奥','手前')].filter(Boolean).join(' ');
  return '重心：'+(w.length?w.join('・')+'寄り':'ほぼ中央')+(n?'（'+n+'cm）':'')+'';}
function machineLabel(){const c=G.cfg;$('machine').textContent=(G.mode==='bridge'?'橋渡し 橋幅＋'+c.gap+'cm':'ぬいぐるみ')+(c.prob?' 確率機':' 締め'+c.pvL+'/'+c.pvR+' 引き上げ'+c.lift);
  $('bridgeGroup').hidden=$('comGroup').hidden=$('recenter').hidden=G.mode!=='bridge';}
$('mode').onchange=e=>{if(G.phase==='idle'){G.build(e.target.value);}};
$('reset').onclick=()=>{if(teach)endTeach();G.reset();G.technique=null;target.visible=false;};
$('recenter').onclick=()=>{if(G.recenter())status('箱を真ん中へ寄せました（傾きや向きはそのまま）')};
$('armSize').onchange=e=>{G.armScale=+e.target.value;if(G.phase==='idle')G.build()};
$('prizeSize').onchange=e=>{G.prizeScale=+e.target.value;if(G.phase==='idle')G.build()};

const cm=v=>Math.abs(v).toFixed(1)+'cm';
const DRILLS={
  bc:{how:'重心の真上を<b>両アーム</b>で挟み、箱を水平のまま持ち上げます。下まで下ろすと本体が箱に乗ってしまうので、爪が箱の底に届いたところで<b>②をもう一度押して止めます</b>（「いま！」と出ます）。締め付けと引き上げが強い台で狙う技です。',rec:{pvL:80,pvR:80,lift:80,hit:'stop',depth:'button'},recTxt:'締め付け80・引き上げ80・②で止める',
    judge:r=>r.win&&r.rise>8?'成功：水平のまま持ち上がりました':r.rise>3?'もう一歩：持ち上がったが傾いた（重心からずれ）':'失敗：持ち上がらず'},
  tate:{how:'箱の奥の端（バーの外にはみ出た所）に<b>左アームを乗せ</b>、右アームは箱の外へ。押し込みで奥を沈め、縦にして隙間へ落とします（橋渡しの基本の手順）。',rec:{hit:'mid'},recTxt:'当たったら：まあまあ押して止まる',
    judge:r=>r.win?'成功：そのまま落ちました':r.pitch-r.pitch0>=10?'成功：奥が'+Math.round(r.pitch-r.pitch0)+'°沈みました':'もう一歩：沈みが足りません'},
  spin:{how:'手前の角を<b>片方の爪</b>で押し、箱を回しながら隙間へ（イリュージョンスピン）。重心が偏った箱ほど一気に回ります。',rec:{comX:'left'},recTxt:'重心を左寄りに（回りやすい）',
    judge:r=>r.win?'成功：落ちました':Math.abs(r.yaw-r.yaw0)>=15?'成功：'+Math.round(Math.abs(r.yaw-r.yaw0))+'°回りました':'もう一歩：回転が小さい'},
  yose:{how:'右に寄りすぎた箱を戻します。<b>右アームの爪先を箱の右端ぎりぎり外側</b>に下ろすと、閉じる動きで箱を左へ大きく寄せられます。',rec:{},recTxt:'',
    judge:r=>Math.abs(r.gx)<Math.abs(r.gx0)-3?'成功：中心へ'+cm(Math.abs(r.gx0)-Math.abs(r.gx))+'寄りました':'もう一歩：寄りが足りません'},
  bar:{how:'<b>左アームの爪を手前の内側バーに乗せて</b>止め（バー停止）、閉じる動きで箱の手前の下角に爪を差し込みます。上昇で手前が浮きます。',rec:{depth:'below'},recTxt:'下降制限：本体が箱より下まで',
    judge:r=>r.win?'成功：落ちました':(r.rise>2||r.pitch-r.pitch0>=8)?'成功：手前が浮きました':'もう一歩：爪が差し込めていません'},
  zuri:{how:'斜めにハマった箱の、<b>下がっている角の少し奥</b>に両アームを下ろします。上昇で下角を持ち上げ、箱を滑らせてリーチへ。2点以上の下角より奥は狙わないこと。',rec:{},recTxt:'',
    judge:r=>r.win?'成功：落ちました':(Math.abs(r.bz-r.bz0)>=3||Math.abs(r.pitch-r.pitch0)>=10)?'成功：箱がずり上がりました':'もう一歩：動きが小さい'},
  katazuri:{how:'<b>片アームだけ</b>で下がっている角を持ち上げます。奥へ行き過ぎるのを防ぎ、縦向き寄りに動かしたいときに。',rec:{},recTxt:'',
    judge:r=>r.win?'成功：落ちました':(Math.abs(r.bz-r.bz0)>=3||Math.abs(r.pitch-r.pitch0)>=10)?'成功：箱がずり上がりました':'もう一歩：動きが小さい'},
  tsuki:{how:'立ち気味にハマった箱の<b>浮いている角を上から突いて</b>、隙間へ押し込みます。押し込みは強めに。',rec:{hit:'hard'},recTxt:'当たったら：かなり押して止まる',
    judge:r=>r.win?'成功：突き落としました':'もう一歩：角に当てて押し込みましょう'},
  osae:{how:'斜めに引っ掛かった箱の、<b>浮いた角を片方の爪で押さえ</b>、もう片方の爪で引っ掛かっている角を橋から引き出します。',rec:{},recTxt:'',
    judge:r=>r.win?'成功：落ちました':(Math.abs(r.pitch-r.pitch0)>=6||Math.abs(r.yaw-r.yaw0)>=8)?'成功：引っ掛かりが外れて動きました':'もう一歩：押さえる角と引く角を確認'},
  tome:{how:'<b>左アームを箱の左側ぎりぎり</b>に下ろして横滑りを止め（止め掛け）、右アームで手前の端を持ち上げます。箱が滑らずにその場で傾きます。',rec:{},recTxt:'',
    judge:r=>r.win?'成功：落ちました':(r.pitch-r.pitch0>=6&&Math.abs(r.gx-r.gx0)<3)?'成功：滑らずに'+Math.round(r.pitch-r.pitch0)+'°傾きました':Math.abs(r.gx-r.gx0)>=3?'もう一歩：箱が横に滑りました（止めの爪が離れている）':'もう一歩：傾きが足りません'},
  chabu:{how:'片側が浮いた箱の<b>中心よりわずかに奥</b>を両アームで掴みます。持ち上げで反対側を跳ね上げ、ひっくり返して落とします。',rec:{},recTxt:'',
    judge:r=>r.win?'成功：ひっくり返して落としました':r.pitch-r.pitch0>=10?'もう一歩：浮きました。もう一度':'もう一歩：中心よりわずかに奥を'}};
let drillT=null;
function showTarget(t){if(!t){target.visible=false;return}target.position.set(t.x,G.barTop||1.47,t.z);target.userData.ring.position.y=0.02;target.visible=true;}
$('drillGo').onclick=()=>{const n=$('drill').value;if(G.phase!=='idle')return;$('won').hidden=true;if(teach)endTeach();if(G.mode!=='bridge'){$('mode').value='bridge';G.build('bridge');}
  const t=G.drill(n);if(!t)return;drillT=t;const d=DRILLS[n],p=G.prizes[0],gc=p.body.position.vsub(p.body.quaternion.vmult(p.com));
  const dx=(t.x-gc.x)*10,dz=(t.z-gc.z)*10;
  $('drillInfo').innerHTML=d.how+'<br>目印：箱の中心から'+(Math.abs(dx)<1?'左右そのまま':(dx>0?'右へ':'左へ')+cm(dx))+'・'+(Math.abs(dz)<1?'奥行そのまま':(dz<0?'奥へ':'手前へ')+cm(dz))+'（'+t.arms+'）';
  $('drillRec').hidden=!d.recTxt;$('drillRec').textContent='おすすめ設定にする（'+d.recTxt+'）';
  showTarget(t);setCam('front');status('黄色い柱の真上にアームの中心を合わせましょう');};
let teach=null;
const DNAME=n=>$('drill').querySelector('option[value="'+n+'"]').textContent;
function nextTeach(){const c=G.coach();if(!c){endTeach();return}teach.t=c.t;teach.name=c.name;G.technique=c.name;showTarget(c.t);
  const p=G.prizes[0],gc=p.body.position.vsub(p.body.quaternion.vmult(p.com)),dx=(c.t.x-gc.x)*10,dz=(c.t.z-gc.z)*10;
  $('drillInfo').innerHTML='<b>'+(teach.plays+1)+'手目：'+DNAME(c.name)+'</b><br>'+DRILLS[c.name].how+'<br>目印：箱の中心から'+(Math.abs(dx)<1?'左右そのまま':(dx>0?'右へ':'左へ')+cm(dx))+'・'+(Math.abs(dz)<1?'奥行そのまま':(dz<0?'奥へ':'手前へ')+cm(dz))+'（'+c.t.arms+'）';
  status('黄色い柱の真上にアームの中心を合わせましょう');}
function endTeach(msg){teach=null;$('teachGo').classList.remove('on');$('teachGo').textContent='取れるまで1手ずつ教えてもらう';if(msg)$('drillInfo').innerHTML=msg;target.visible=false;G.technique=null;}
$('teachGo').onclick=()=>{if(G.phase!=='idle')return;if(teach){endTeach('1手ずつの案内を終わりました。');return}
  if(G.mode!=='bridge')$('mode').value='bridge';G.build('bridge');G.since=0;$('won').hidden=true;teach={plays:0,hits:0};$('teachGo').classList.add('on');$('teachGo').textContent='教えてもらうのをやめる';
  $('drillRec').hidden=true;setCam('front');nextTeach();};
function teachResult(r){if(!teach)return;teach.plays++;const dx=(r.cx-teach.t.x)*10,dz=(r.cz-teach.t.z)*10,ok=Math.abs(dx)<=2.5&&Math.abs(dz)<=2.5;if(ok)teach.hits++;
  const acc=ok?'指示通り ◎':'指示から'+[Math.abs(dx)>2.5?(dx>0?'右に':'左に')+cm(dx):'',Math.abs(dz)>2.5?(dz<0?'奥に':'手前に')+cm(dz):''].filter(Boolean).join('・')+'ずれ';
  $('judgeRow').hidden=false;$('judge').textContent=acc+'／'+DRILLS[teach.name].judge(r);
  if(r.win){const m='<b>獲得！ '+teach.plays+'手（'+(teach.plays*100)+'円）で取れました。</b><br>指示通りに下ろせたのは '+teach.hits+' / '+teach.plays+' 回。';endTeach(m);}
  else nextTeach();}
$('drillRec').onclick=()=>{const d=DRILLS[$('drill').value];const sn=snapshot();Object.assign(sn.cfg,d.rec);
  const keep=G.technique;applySnap(sn);G.technique=keep;$('drillGo').click();};
function feedback(r){
  const v=$('verdict');
  let txt,cls='bad';
  if(r.win){txt='ゲット！';cls='good'}
  else if(r.mode==='bridge'){txt=!r.touched?'アームが箱に届かなかった':(r.rot>=8||Math.hypot(r.mx||0,r.mz||0)>=3)?'箱が動いた':'箱はほとんど動かず'}
  else{txt=!r.touched?'アームが景品に届かなかった':'取れなかった';
    if(r.exitAfter!=null&&r.exitAfter<r.exitBefore-5){txt+=' → 出口に'+cm((r.exitBefore-r.exitAfter))+'近づいた';cls='good'}}
  v.textContent=txt;v.className='verdict '+cls;
  if(r.dx==null){$('fx').textContent=$('fz').textContent=$('fm').textContent=$('fn').textContent='—';return}
  const what=r.mode==='bridge'?'重心':r.name+'の中心';
  $('fx').textContent=Math.abs(r.dx)<1.5?what+'の真上（'+cm(r.dx)+'）':what+'から'+(r.dx>0?'右':'左')+'に'+cm(r.dx);
  $('fz').textContent=Math.abs(r.dz)<1.5?what+'の真上（'+cm(r.dz)+'）':what+'から'+(r.dz>0?'手前':'奥')+'に'+cm(r.dz)+(r.dz>0?'（②をもう少し長く）':'（②を少し早く離す）');
  $('fm').textContent=r.gone?'落とし口へ':('横に'+cm(r.mx)+'・奥行'+cm(r.mz)+' 動いて、'+Math.round(r.rot)+'°回転');
  let tip;
  let next='—';
  if(r.mode==='bridge'){
    const centred=Math.abs(r.dz)<6&&Math.abs(r.dx)<4;
    const offCom=Math.hypot(r.dx,r.dz);
    if(r.win&&r.rise>8&&offCom<3){tip='バランスキャッチ成功。重心の真上（'+cm(offCom)+'ずれ）を両アームで挟めたので、箱が水平のまま持ち上がりました。';next='—';}
    else if(r.win){tip='落とせました。どの位置を押したかを覚えておくと、本番の台でも再現できます。';next='—';}
    else if(r.drag&&Math.abs(r.mx)>=3){next=Math.abs(r.gx)>8?'爪寄せ（続ける）':'縦ハメの準備';
      tip='爪寄せ：爪先が箱の上面を捕まえて、閉じる動きで箱を'+(r.mx>0?'右':'左')+'へ'+cm(r.mx)+'滑らせました。'+(G.cfg.rubber?'':'ラバーなしの爪は滑りやすく、寄せが弱くなります。')+(Math.abs(r.gx)>8?'まだ中心から'+(r.gx>0?'右':'左')+'に'+cm(r.gx)+'ずれているので、同じ要領でもう一度寄せましょう。':'');}
    else if(r.gx!=null&&Math.abs(r.gx)>8&&r.pitch<8){next='爪寄せ';const side=r.gx>0?'右':'左',to=r.gx>0?'左':'右';
      tip='箱が中心から'+side+'に'+cm(r.gx)+'ずれています。爪寄せ：アームの中心を箱より'+to+'に置き、'+side+'側の爪先だけを箱の上面（'+to+'寄りの端の近く）に乗せると、閉じるときに爪が上面を滑らせて'+to+'へ寄せられます。ラバー付き・角度の深い爪ほどよく効きます。';}
    else if(r.rise>3&&offCom>=3){next='重心を狙う';tip='箱が'+cm(r.rise)+'持ち上がりましたが、重心から'+cm(offCom)+'ずれていたため重い側に傾いて抜けました。'+(Math.abs(r.dx)>=Math.abs(r.dz)?'①':'②')+'で重心の真上に合わせるとBCの可能性があります。';}
    else if(!r.touched){tip='アームが箱に当たっていません。側面カメラで、爪の先が箱の上に来ているか確認してから②を離しましょう。';next='位置合わせ';}
    else if(r.pitch>=45){next='突き';tip='箱が'+Math.round(r.pitch)+'°まで立っています。'+r.lowEnd+'側が沈んでいるので、浮いている角を片方の爪で軽く突くと隙間に落ちます。強く押しすぎると戻るので、押し込みは浅めに。';}
    else if(r.yaw>=35){next='横ハメ';tip='箱がバーに対して'+Math.round(r.yaw)+'°回って横向きになりました。横ハメ狙い：片側の角を押して、もう片側を隙間に沈めます。角を交互に押していきましょう。';}
    else if(r.pitch>=8){next='縦ハメ';tip=r.lowEnd+'側が'+Math.round(r.pitch)+'°沈んでいます。同じ'+r.lowEnd+'側の端に片方のアームを乗せ、もう片方は箱の外に出して押し込むと、さらに沈みます（縦ハメ）。';}
    else if(Math.abs(r.bz)>=3){next='ちゃぶ台返し';tip='箱が'+(r.bz<0?'奥':'手前')+'に'+cm(r.bz)+'寄って平らに乗っています（'+(r.bz<0?'奥':'手前')+'乗せ）。中心からわずかに'+(r.bz<0?'奥':'手前')+'を両アームで掴む「ちゃぶ台返し」で、反対側を跳ね上げて落とす手があります。';}
    else if(centred){next='縦ハメの準備';
      const lr=r.mx>1?'箱が右に'+cm(r.mx)+'動いた＝左アームが強い台です。':r.mx<-1?'箱が左に'+cm(r.mx)+'動いた＝右アームが強い台です。':'左右の強さはほぼ同じです。';
      tip='真ん中を掴むと両方のバーに支えられて落ちません。'+lr+'次は片方のアームを箱の奥の端（バーの外側）に乗せ、もう片方は箱の外に出して押し込みましょう。';}
    else{next='縦ハメの準備';tip='箱がまだ水平です。両方の爪が箱の横に外れていると押せません。片方の爪が箱の上に来るよう、①を長めか短めにして左右をずらしましょう。';}
    if(r.hot&&!r.win)tip='（今回は天井到達でアームが強い回でした）'+tip;
    if(r.shifted>1.5)tip+=' 箱の中でフィギュアが約'+cm(r.shifted)+'動き、重心が変わりました。';
  }else{
    if(r.win)tip='きれいに運べました。重い頭側を避けて胴体の中心を挟むと安定します。';
    else if(!r.touched)tip='景品に届いていません。側面カメラで奥行を合わせてから②を離しましょう。';
    else if(Math.hypot(r.dx,r.dz)>5)tip='中心から'+cm(Math.hypot(r.dx,r.dz))+'ずれています。ぬいぐるみは頭が重いので、胴体の真ん中より少し頭寄りを挟むと持ち上がりやすいです。';
    else if(G.power().L<0.7)tip='位置は合っています。アームが弱い台は持ち上げても落ちやすいので、出口近くの景品を狙うか、少しずつ出口側へ転がしましょう。';
    else tip='位置はほぼ正確。運ぶ途中で揺れて落ちることもあるので、取り出し口に近い景品から狙うのが効率的です。';
  }
  $('tip').textContent=tip;
  const jr=$('judgeRow');if(G.technique&&r.mode==='bridge'&&r.pitch0!=null||G.technique&&r.win){jr.hidden=false;$('judge').textContent=DRILLS[G.technique].judge(r);}else jr.hidden=true;
  $('fn').innerHTML=next==='—'?'—':'<span class="next">'+next+'</span>';
}
const SHARE='https://clawdrunker.github.io/practice/';
function showWon(r,tech){const yen=(r.plays*100).toLocaleString();
  $('wonTxt').textContent=r.plays+'回（'+yen+'円ぶん）で獲得'+(tech?'。決め技は「'+tech+'」':'')+'。';
  const t='クレゲ練習台で、'+r.plays+'回（'+yen+'円ぶん）で取れた🎯'+(tech?'\n決め技：'+tech:'')+'\n\n#クレゲ練習台 #クレーンゲーム\n';
  $('wonX').href='https://x.com/intent/post?'+new URLSearchParams({text:t,url:SHARE}).toString().replace(/\+/g,'%20');
  $('won').hidden=false;$('wonNext').focus({preventScroll:true});}
$('wonNext').onclick=()=>{$('won').hidden=true;status('「プレイする」を押してスタート');$('play').focus({preventScroll:true});};
$('wonSet').onclick=()=>{$('won').hidden=true;$('settings').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});$('mode').focus({preventScroll:true});};
function showGet(){const g=$('get');g.hidden=false;g.style.animation='none';void g.offsetWidth;g.style.animation='';setTimeout(()=>g.hidden=true,1600)}
function handleEvents(){
  for(const e of G.events.splice(0)){
    if(e.type==='built'){buildStage();buildClaw();machineLabel();arrow()}
    else if(e.type==='respawn'){buildStage()}
    else if(e.type==='xdone'){status('次は②。奥へ動きます');if(autoCam)setCam('side')}
    else if(e.type==='timeout'){status('時間切れ。今の位置でアームが下ります')}
    else if(e.type==='drop'){status(G.cfg.depth==='button'?'止めたい高さで②を押してください':'');if(autoCam)setCam('front')}
    else if(e.type==='removed'){const m=prizeMeshes.get(e.prize);if(m){scene.remove(m);prizeMeshes.delete(e.prize)}}
    else if(e.type==='win'){stats.wins++;renderStats();showGet();cheer=5}
    else if(e.type==='result'){const tech=e.r.win?(G.technique?DNAME(G.technique).replace(/（.*/,''):e.r.mode==='bridge'&&e.r.rise>8&&Math.hypot(e.r.dx,e.r.dz)<3?'バランスキャッチ':''):'';feedback(e.r);if(e.r.win)showWon(e.r,tech);renderStats();teachResult(e.r);setCam('front');status(e.r.win?'取れました':'もう1回やるなら「プレイする」');}
  }
}

// ---------- loop ----------
listPresets();const lastSnap=store('crane-last');if(lastSnap)applySnap(lastSnap);else G.build('bridge');{const q=new URLSearchParams(location.search),v=k=>parseFloat(q.get(k));if(v('w')>0&&v('t')>0&&v('l')>0){$('boxW').value=v('w');$('boxT').value=v('t');$('boxL').value=v('l');$('boxScale').value=1;
  if(G.mode!=='bridge'){$('mode').value='bridge';G.mode='bridge';}$('boxType').value='custom';G.cfg.boxType='custom';$('bridgeGroup').open=true;if(!customBox())G.build();}}
handleEvents();
let last=performance.now();
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  G.step(dt);handleEvents();ui();
  if(G.canStop()&&G.technique==='bc'){const y=G.catchY();status(G.claw.y<=y+.35&&G.claw.y>=y-.45?'いま！ ②を押す':'爪が箱の底に届いたら②を押してください');}syncMeshes();playerMood(dt);
  const t=$('timer'),active=['ready','movingX','waitZ','movingZ'].includes(G.phase);
  t.hidden=!active;if(active)t.textContent=Math.ceil(G.timer);
  render();requestAnimationFrame(loop);
}
renderStats();ui();requestAnimationFrame(loop);
})();
