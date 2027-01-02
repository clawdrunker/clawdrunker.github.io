/*CORE-START*/
// Units: 1 = 10cm. x right, y up, z toward the player.
function createCore(CANNON){
  const DT=1/120, TOP=5.4, REST=0.08, MIN=-0.02, ARM_L=1.72, HINGE_X=0.25, HINGE_Y=-0.22;
  const HOME={x:-1.95,z:1.6}; // start/return corner: front-left or front-right on the bridge machine; the plush machine returns to its exit hole
  const home=()=>G.mode==='bridge'?{x:G.cfg.start==='right'?2.3:-2.3,z:2.0}:HOME; const XMAX=2.45, ZMIN=-2.0, SPD=1.6;
  const G={mode:'bridge',strength:0.75,
    // machine settings modelled on real arcade setups (PV = arm power 0-99, gap = bridge width over the box's short side in cm)
    cfg:{pvL:25,pvR:25,lift:25,armLen:1,rubber:true,gap:2,tubes:['pink','pink','pink','pink'],boxType:'normal',depth:'below',hit:'light',twist0:0,twistDrop:0,comX:'mid',comZ:'mid',comY:'mid',shift:false,start:'left',claw:30,open:'full',prob:false,sway:2,swayDamp:5,boxW:15,boxT:9,boxL:21,boxScale:1},since:0,ceiling:12,
   armScale:1,prizeScale:1,barZ:[-0.8,0.8],world:null,prizes:[],statics:[],claw:null,head:null,armL:null,armR:null,
    phase:'idle',pt:0,timer:0,events:[],tryInfo:null,floorY:1.2,winY:0.5,mats:{}};

  function mats(){
    const m={arm:new CANNON.Material('arm'),prize:new CANNON.Material('prize'),hard:new CANNON.Material('hard'),box:new CANNON.Material('box'),bar:new CANNON.Material('bar')};
    // each bar can wear its own grip sleeve: pink grips hard, clear a little, bare metal slides
    m.tube={};for(const [k,f] of[['pink',0.55],['clear',0.3],['none',0.1]]){m.tube[k]=new CANNON.Material('tube-'+k);G.world.addContactMaterial(new CANNON.ContactMaterial(m.box,m.tube[k],{friction:f,restitution:0}));}
    G.cmArmBox=new CANNON.ContactMaterial(m.arm,m.box,{friction:0.35,restitution:0});G.world.addContactMaterial(G.cmArmBox);
    G.world.addContactMaterial(new CANNON.ContactMaterial(m.box,m.hard,{friction:0.3,restitution:0}));
    G.world.addContactMaterial(new CANNON.ContactMaterial(m.arm,m.prize,{friction:0.9,restitution:0}));
    G.world.addContactMaterial(new CANNON.ContactMaterial(m.prize,m.hard,{friction:0.32,restitution:0}));
    G.world.addContactMaterial(new CANNON.ContactMaterial(m.prize,m.prize,{friction:0.5,restitution:0}));
    G.mats=m;
  }
  // box types, in cm: w = along the bars, t = thickness (lying flat, art face up), l = across the bars; m = weight vs the normal box
  const BOXES={normal:{w:15,t:9,l:21,m:1,name:'通常箱'},grandista:{w:19,t:13,l:30,m:1.9,name:'大箱'},
    long:{w:11,t:8,l:31,m:0.95,name:'長箱'},small:{w:11,t:7,l:15,m:0.5,name:'小箱'},cube:{w:16,t:15,l:20,m:1.3,name:'キューブ箱（特殊）'},
    flat:{w:19,t:5,l:25,m:0.8,name:'薄箱（特殊）'}};
  G.BOXES=BOXES;
  // カスタム箱：寸法(cm)×倍率。重さは通常箱(15×9×21)との体積比
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function boxDim(c=G.cfg){if(c.boxType!=='custom')return BOXES[c.boxType]||BOXES.normal;const s=+c.boxScale||1;
    const w=clamp((+c.boxW||15)*s,5,40),t=clamp((+c.boxT||9)*s,4,18),l=clamp((+c.boxL||21)*s,8,40);return {w,t,l,m:clamp(w*t*l/2835,0.15,6),name:'カスタム箱'};}
  G.boxDim=boxDim;
  // 奥行きが橋幅より短いと置いた時点で落ちるので、必要な奥行き(cm)を返す
  G.minLen=(c=G.cfg)=>{const b=boxDim(c);return Math.min(b.w,b.t)+ +c.gap+2;};
  function boxHe(){const B=boxDim(),k=G.cfg.boxType==='custom'?1:G.prizeScale;return {x:B.w/20*k,y:B.t/20*k,z:B.l/20*k};}
  function sBox(cx,cy,cz,hx,hy,hz,tag){
    const b=new CANNON.Body({mass:0,material:G.mats.hard});
    b.addShape(new CANNON.Box(new CANNON.Vec3(hx,hy,hz)));b.position.set(cx,cy,cz);
    G.world.addBody(b);G.statics.push({kind:'box',tag,cx,cy,cz,hx,hy,hz});return b;
  }
  function build(mode){
    G.mode=mode||G.mode;
    const w=new CANNON.World();w.gravity.set(0,-98,0);w.broadphase=new CANNON.NaiveBroadphase();
    w.solver.iterations=25;w.defaultContactMaterial.friction=0.35;w.defaultContactMaterial.restitution=0;
    G.world=w;G.statics=[];G.prizes=[];mats();
    const bridge=G.mode==='bridge';
    const F=bridge?1.2:0;G.floorY=F;G.winY=bridge?0.6:-0.6;
    const slabB=bridge?1.0:-0.3, cy=(F+slabB)/2, hy=(F-slabB)/2;
    if(bridge){
      // bars run left-right, parallel to the direction the arms open
      // bridge width = the box's short side (its 11cm height) + the chosen gap, as real setups are judged
      // 4 bars running wall to wall: the inner pair holds the box, the gap between them is the drop opening,
      // the outer pair sits just past the box ends and catches it when it tips; beyond them is solid shelf.
      const k=G.prizeScale,BR=0.12,HE=boxHe(),inner=Math.min(HE.x,HE.y,HE.z)*2+G.cfg.gap/10,bz=inner/2+BR,oz=Math.max(HE.z,bz+0.3)+0.3;
      G.barZ=[-oz,-bz,bz,oz];G.innerZ=bz;G.barTop=1.35+BR;G.bars=[];
      sBox(0,-1.8,0,2.8,0.2,2.4,'pitfloor');   // deep well, so a fallen box never leans back up onto the bars
      const bar=(x,z,len,alongX,y=1.35,tube='pink')=>{const b=new CANNON.Body({mass:0,material:G.mats.tube[tube]});
        const q=new CANNON.Quaternion();if(alongX)q.setFromAxisAngle(new CANNON.Vec3(0,1,0),Math.PI/2); // cannon cylinders lie along z
        b.addShape(new CANNON.Cylinder(BR,BR,len,16),new CANNON.Vec3(0,0,0),q);b.position.set(x,y,z);
        w.addBody(b);G.statics.push({kind:'bar',cx:x,cy:y,cz:z,r:BR,len,alongX,outer:y>1.35,tube});G.bars.push({z,top:y+BR});};
      G.barZ.forEach((z,i)=>bar(0,z,5.6,true,Math.abs(z)>bz+0.01?1.55:1.35,G.cfg.tubes[i])); // outer pair sits 2cm higher
      // closed floor under the outer bays: only the middle gap is open
      const bayTop=G.barTop-0.35;G.bayTop=bayTop;
      for(const sgn of[-1,1]){const z0=bz+BR,z1=2.4;sBox(0,bayTop-0.1,sgn*(z0+z1)/2,2.8,0.1,(z1-z0)/2,'bay');}
    }else{
      sBox(-1.95,-1.7,1.6,0.9,0.2,0.85,'pitfloor');
      sBox(0,cy,-0.8,2.8,hy,1.6,'floor');
      sBox(0.85,cy,1.6,1.95,hy,0.8,'floor');
    }
    // acrylic guard around the exit hole
    if(!bridge){sBox(-1.1,F+0.25,1.6,0.03,0.25,0.8,'guard');
    sBox(-1.95,F+0.25,0.8,0.85,0.25,0.03,'guard');}
    // cabinet walls
    sBox(-2.85,3,0,0.05,4,2.5,'wall');sBox(2.85,3,0,0.05,4,2.5,'wall');
    sBox(0,3,-2.45,2.9,4,0.05,'back');sBox(0,3,2.45,2.9,4,0.05,'glass');
    spawn();
    makeClaw();
    G.phase='idle';G.events.push({type:'built'});
  }
  function spawn(){
    const r=(a,b)=>a+Math.random()*(b-a);
    if(G.mode==='bridge'){
      const B=boxDim();
      const b=new CANNON.Body({mass:2.5*B.m,material:G.mats.box,linearDamping:0.05,angularDamping:0.15});
      const k=G.prizeScale,he=boxHe(); // lying flat with the art face up
      // centre of gravity inside the box: left/right, figure's head end (back) or base end (front), near the top or bottom face
      const pick=(v,opts)=>v==='rand'?opts[Math.floor(Math.random()*opts.length)]:v;
      const cx={left:-0.35,mid:0,right:0.35}[pick(G.cfg.comX,['left','mid','right'])]*he.x;
      const cz={top:-0.4,mid:0,bottom:0.4}[pick(G.cfg.comZ,['top','mid','bottom'])]*he.z;
      const cy={up:0.5,mid:0,down:-0.5}[pick(G.cfg.comY,['up','mid','down'])]*he.y;
      const com=new CANNON.Vec3(cx,cy,cz);
      b.addShape(new CANNON.Box(new CANNON.Vec3(he.x,he.y,he.z)),com.negate(new CANNON.Vec3()));  // body origin = centre of gravity
      b.quaternion.setFromAxisAngle(new CANNON.Vec3(0,1,0),r(-0.03,0.03));
      const gc=new CANNON.Vec3(r(-0.05,0.05),G.barTop+he.y+0.01,r(-0.03,0.03));  // starts in the middle of the bridge
      b.position.copy(gc.vadd(b.quaternion.vmult(com)));
      b.isPrize=true;G.world.addBody(b);
      G.prizes.push({body:b,type:'box',he,name:B.name,k,com,com0:com.clone()});
    }else{
      const kinds=[{name:'くま',col:0xc98a5a},{name:'ねこ',col:0xf1efe8},{name:'うさぎ',col:0xf3b4c6}];
      const placed=[];
      for(const k of kinds){
        let x,z;let best=-1;for(let t=0;t<120;t++){const X=r(-0.5,2.0),Z=r(-1.5,0.9),d=Math.min(9,...placed.map(p=>Math.hypot(p.x-X,p.z-Z)));if(d>best){best=d;x=X;z=Z;}}
        placed.push({x,z});
        const b=new CANNON.Body({mass:0.6,material:G.mats.prize,linearDamping:0.3,angularDamping:0.97});
        const k2=G.prizeScale*0.85;b.addShape(new CANNON.Sphere(0.55*k2),new CANNON.Vec3(0,0,0));
        b.addShape(new CANNON.Sphere(0.42*k2),new CANNON.Vec3(0,0,-0.78*k2));
        b.position.set(x,G.floorY+0.56*k2,z);b.mass=0.6*k2*k2*k2;b.updateMassProperties();
        b.quaternion.setFromAxisAngle(new CANNON.Vec3(0,1,0),r(-1.2,1.2));
        b.isPrize=true;G.world.addBody(b);
        G.prizes.push({body:b,type:'plush',name:k.name,col:k.col,k:k2});
      }
    }
  }
  function kin(){return new CANNON.Body({mass:0,type:CANNON.Body.KINEMATIC,material:G.mats.arm})}
  function makeClaw(){
    const H=home(),c=G.claw||{x:H.x,y:TOP,z:H.z,tL:REST,tR:REST};
    c.y=TOP;c.x=H.x;c.z=H.z;c.tL=c.tR=REST;c.phiL=-REST;c.phiR=REST;c.sx=c.sz=c.vx=c.vz=0;
    G.claw=c;
    const a=G.armScale;G.head=kin();G.head.addShape(new CANNON.Box(new CANNON.Vec3(0.3*a,0.22*a,0.3*a)));G.world.addBody(G.head);
    // bent claw arm: upper link swings out, lower link curls back in, rubber hook at the tip
    const arm=(s)=>{const b=kin();const z=new CANNON.Vec3(0,0,1);
      const q=(a)=>{const r=new CANNON.Quaternion();r.setFromAxisAngle(z,a);return r;};
      const L=G.cfg.armLen; // arm length stretches both links; thickness stays the same
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.035*a,0.503*a*L,0.11*a)),new CANNON.Vec3(0.225*s*a*L,-0.45*a*L,0),q(0.4636*s));
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.035*a,0.481*a*L,0.11*a)),new CANNON.Vec3(0.225*s*a*L,-1.325*a*L,0),q(-0.487*s));
      // claw angle: 0° = flat stub that barely hooks, 45° = long hook tipped up toward the prize
      const ang=G.cfg.claw,hw=0.04+0.13*ang/30,tilt=-s*ang*Math.PI/180*0.6;
      b.addShape(new CANNON.Box(new CANNON.Vec3(hw*a,0.035*a,0.11*a)),new CANNON.Vec3((0.07-hw*Math.cos(tilt))*s*a,-1.77*a*L+Math.abs(Math.sin(tilt))*hw*a,0),q(tilt));
      b.side=s;G.world.addBody(b);return b;};
    G.armL=arm(-1);G.armR=arm(1);
    place(1);
  }
  const SW=2*Math.PI*1.3; // 揺れの速さ（1秒に約1.3往復）
  function kick(ax,dir){const A=(+G.cfg.sway||0)*0.025;G.claw[ax]+=dir*A*SW;}
  function swing(dt){const c=G.claw,z=0.04+0.035*(+G.cfg.swayDamp||5),held=(touch.L||touch.R||touch.H)?6:1;
    for(const k of['x','z']){const p='s'+k,v='v'+k;c[v]+=(-SW*SW*c[p]-2*z*held*SW*c[v])*dt;c[p]+=c[v]*dt;}}
  G.swayCm=()=>{const c=G.claw;return Math.hypot(c.sx,c.sz,c.vx/SW,c.vz/SW)*10;};
  function place(snap,dt){
    const c=G.claw;
    // the whole claw can be twisted about the cable (yaw): hinge offsets and arm swing planes turn with it
    const yw=c.yaw||0,cy=Math.cos(yw),sy=Math.sin(yw),Y=new CANNON.Vec3(0,1,0),Z=new CANNON.Vec3(0,0,1);
    const set=(b,ox,oy,phi)=>{const x=c.x+c.sx+ox*cy,y=c.y+oy,z=c.z+c.sz-ox*sy;
      const qy=new CANNON.Quaternion();qy.setFromAxisAngle(Y,yw);const qz=new CANNON.Quaternion();qz.setFromAxisAngle(Z,phi);
      if(snap){b.position.set(x,y,z);b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);b.quaternion.copy(qy.mult(qz));}
      else{b.velocity.set((x-b.position.x)/dt,(y-b.position.y)/dt,(z-b.position.z)/dt);
        const pr=(phi-(b.phi||0))/dt;b.angularVelocity.set(pr*sy,(yw-(b.yw||0))/dt,pr*cy);}
      b.phi=phi;b.yw=yw;
    };
    const a=G.armScale;set(G.head,0,0,0);
    set(G.armL,-HINGE_X*a,HINGE_Y*a,-c.tL);
    set(G.armR,HINGE_X*a,HINGE_Y*a,c.tR);
  }
  function tip(s){const c=G.claw,phi=s<0?-c.tL:c.tR,a=G.armScale,lx=0.05*s*a,ly=-1.81*a*G.cfg.armLen,co=Math.cos(phi),si=Math.sin(phi);
    const xl=s*HINGE_X*a+lx*co-ly*si,yw=c.yaw||0;
    return {x:c.x+c.sx+xl*Math.cos(yw),y:c.y+HINGE_Y*a+lx*si+ly*co,z:c.z+c.sz-xl*Math.sin(yw)};}

  // input
  G.play=()=>{if(G.phase!=='idle')return false;G.since++;
    // luck: each play gets a slightly different grip, arm balance and landing spot
    const rn=(a,b)=>a+Math.random()*(b-a);G.twd=G.cfg.twistDrop==='rand'?rn(-8,8):(+G.cfg.twistDrop||0);G.luck={fr:rn(0.25,0.75),pL:rn(-0.06,0.06),pR:rn(-0.06,0.06),jx:rn(-0.05,0.05),jz:rn(-0.05,0.05)};
    if(G.cmArmBox)G.cmArmBox.friction=G.luck.fr*(G.cfg.rubber?1.2:0.35); /* rubber tips grip, bare metal slides */G.phase='ready';G.timer=20;G.tryInfo=null;
    G.shiftAcc=0;for(const p of G.prizes)p.maxY=p.body.position.y;G.pre=G.prizes.map(p=>({p,x:p.body.position.x,y:p.body.position.y,z:p.body.position.z,q:new CANNON.Quaternion().copy(p.body.quaternion)}));return true;};
  G.pressX=()=>{if(G.phase==='ready')G.phase='movingX'};
  G.releaseX=()=>{if(G.phase==='movingX'){kick('vx',home().x>0?-1:1);G.phase='waitZ';G.events.push({type:'xdone'})}};
  G.pressZ=()=>{if(G.phase==='waitZ')G.phase='movingZ';else if(G.canStop())G.stopReq=true;};
  G.canStop=()=>G.phase==='descend'&&G.cfg.depth==='button'&&!G.stopReq;
  G.releaseZ=()=>{if(G.phase==='movingZ'){kick('vz',-1);startDrop();}};
  function startDrop(){const L=G.luck;if(L){G.claw.x+=L.jx;G.claw.z+=L.jz;}G.stopReq=false;G.phase='opening';G.pt=0;G.events.push({type:'drop'})}

  function contacts(){
    // sL/sR: the arm is pressing on the prize from the side (a real pinch), not just resting on its top
    const t={L:false,R:false,H:false,sL:false,sR:false,press:[],side:{L:[],R:[]},top:{L:[],R:[]},both:new Set()},seenL=new Set(),seenR=new Set();
    for(const e of G.world.contacts){
      const a=e.bi,b=e.bj,other=(x)=>x===a?b:a;
      for(const [k,body] of [['L',G.armL],['R',G.armR],['H',G.head]])
        if((a===body||b===body)&&other(body).isPrize){t[k]=true;if(k==='L')seenL.add(other(body));if(k==='R')seenR.add(other(body));
          const n=a===body?e.ni:e.ni.negate(new CANNON.Vec3()),prize=other(body),r=(prize===b?e.rj:e.ri).clone();
          // an arm touching at the box's top face or top edge rides on it (and can drag it); lower down it presses on the side
          const onTop=k!=='H'&&n.y<-0.6;
          if(k!=='H'&&Math.abs(n.x)>0.45){t['s'+k]=true;t.side[k].push({prize,r});}
          // pressing down on the prize from above: remember where, so the claw's weight can be applied there
          if(n.y<-0.6)t.press.push({prize,r});
          if(onTop)t.top[k].push({prize,r});}
    }
    for(const b of seenL)if(seenR.has(b))t.both.add(b);
    return t;
  }
  // top of a box whose footprint lies under the claw body (null when the body isn't above a box)
  function boxUnder(x,z){let top=null;const r=0.3*G.armScale;
    for(const p of G.prizes){if(p.type!=='box'||p.won)continue;const b=p.body,h=p.he;
      const l=b.quaternion.inverse().vmult(new CANNON.Vec3(x,b.position.y,z).vsub(b.position)).vadd(p.com);
      if(Math.abs(l.x)<h.x+r&&Math.abs(l.z)<h.z+r){let t=-9;for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){
        const v=b.quaternion.vmult(new CANNON.Vec3(sx*h.x-p.com.x,sy*h.y-p.com.y,sz*h.z-p.com.z));t=Math.max(t,b.position.y+v.y);}top=Math.max(top??-9,t);}}
    return top;}
  function barHit(){for(const s of[-1,1]){const p=tip(s);for(const b of G.bars)if(Math.abs(p.z-b.z)<0.25&&p.y<=b.top+0.06)return true;}return false;}
  function prizeTop(x,z){let top=G.mode==='bridge'?G.barTop:G.floorY;
    for(const p of G.prizes){const b=p.body;if(Math.hypot(b.position.x-x,b.position.z-z)>2.2*G.prizeScale)continue;
      if(p.type==='box'){const h=p.he;for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){
          const v=b.quaternion.vmult(new CANNON.Vec3(sx*h.x-p.com.x,sy*h.y-p.com.y,sz*h.z-p.com.z));top=Math.max(top,b.position.y+v.y);}}
      else top=Math.max(top,b.position.y+0.55*p.k);}
    return top;}
  function tipLimit(z){
    if(G.mode!=='bridge')return G.floorY+0.02;
    const AZ=0.11*G.armScale;let lim=-1.58;
    if(Math.abs(z)>G.innerZ+0.12)lim=G.bayTop+0.02;
    for(const b of G.bars)if(Math.abs(z-b.z)<0.12+AZ)lim=Math.max(lim,b.top+0.02);
    return lim;}
  function blockedTip(){
    for(const s of[-1,1]){const p=tip(s);
      if(p.y<=tipLimit(p.z)+0.03)return true;
      if(G.mode==='bridge'&&p.y<=G.barTop-0.9)return true;   // cable length limit over the drop gap
    }
    return false;
  }
  // PV 0-99 -> 0.5..1.0. Probability mode: weak until the play count reaches the ceiling, then full power.
  function power(){const f=v=>0.5+Math.max(0,Math.min(99,v))/198;
    if(G.cfg.prob)return G.since>=G.ceiling?{L:1.02,R:1.02,up:1.02,hot:true}:{L:f(5),R:f(5),up:f(5),hot:false};
    const L=G.luck||{pL:0,pR:0};return {L:f(G.cfg.pvL)+L.pL,R:f(G.cfg.pvR)+L.pR,up:f(G.cfg.lift),hot:false};}
  G.power=power;
  let touch={L:false,R:false,H:false,sL:false,sR:false,press:[],side:{L:[],R:[]},top:{L:[],R:[]}};
  // 橋渡しで箱が宙に浮いている間、締め付けと引き上げが足りないほうのアームから重さに負けて開く
  function sag(dt,P){const c=G.claw;
    if(G.mode==='plush'){if(!touch.both||!touch.both.size)return;const d=0.72-Math.min(P.L,P.R,P.up);if(d>0)for(const k of['L','R'])c['sag'+k]=Math.min(0.6,c['sag'+k]+d*2.2*dt);return;}
    if(G.mode!=='bridge'||!(touch.L||touch.R))return;const p=G.prizes.find(q=>q.type==='box'&&!q.won);if(!p)return;
    const h=p.he,rest=(G.pre&&G.pre[0]?G.pre[0].y:0);if(p.body.position.y<rest+0.25)return;const need=0.72+0.06*(p.body.mass/2.5-1);
    for(const k of['L','R']){const d=need-Math.min(P[k],P.up);if(d>0)c['sag'+k]=Math.min(0.6,c['sag'+k]+(0.3+d*8)*dt);}}
  function control(dt){
    const c=G.claw;{const prog=Math.max(0,Math.min(1,(TOP-c.y)/2.6));c.yaw=-((+G.cfg.twist0||0)+(G.twd||0)*prog)*Math.PI/180;  /* positive degrees = clockwise seen from above */}
    const P=power(),OPEN=G.mode==='plush'?(G.cfg.open==='half'?0.42:0.55):G.cfg.open==='half'?0.6:0.95;
    if(G.phase==='ready'||G.phase==='waitZ'||G.phase==='movingX'||G.phase==='movingZ'){
      G.timer-=dt;if(G.timer<=0){G.timer=0;if(G.phase==='movingX')kick('vx',home().x>0?-1:1);if(G.phase==='movingZ')kick('vz',-1);G.events.push({type:'timeout'});startDrop();}
    }
    switch(G.phase){
      case 'movingX':{const dir=home().x>0?-1:1;c.x=Math.max(-XMAX,Math.min(XMAX,c.x+dir*SPD*dt));break;}
      case 'movingZ':c.z=Math.max(c.z-SPD*dt,ZMIN);break;
      case 'opening':G.pt+=dt;c.tL=c.tR=REST+(OPEN-REST)*Math.min(1,G.pt/0.45);
        if(G.pt>0.6){c.stallL=c.stallR=0;G.impact=0;G.phase='descend';G.pt=0;G.pressT=0;G.stall=0;G.touchedAny=false;}break;
      case 'descend':{
        // The claw hangs on a cable: once the body or a claw rests on the prize, only the claw's weight presses down.
        // A box sitting firmly on the bars doesn't give, so the claw just stops there; a box that's already
        // hanging over the gap gives way, and the claw follows it down.
        // On hitting the prize: 'stop' halts at once; light/mid/hard keep pressing with the claw's weight for a
        // short, medium or long time before closing. A box that sits firmly on the bars doesn't give, so the
        // press just loads the bars; a box already hanging over the gap sinks and the claw follows it down.
        let vy=G.cfg.depth==='button'?-1.3:-2.2,stop=false; // ②で止めるときは、ねらって押せるようにゆっくり下りる
        const hit=HIT[G.cfg.hit]||HIT.light;
        const soft=G.mode==='plush'; // ぬいぐるみは柔らかいので、隣に爪が触れても押しのけて下りる。本体が当たったら止まる
        if(touch.L||touch.R||touch.H){G.touchedAny=true;if(soft?touch.H:!hit.t)stop=true;}
        if(!soft&&touch.press.length&&hit.t){G.pressT+=dt;
          let give=0;for(const q of touch.press){const b=q.prize;const v=b.velocity.y+(b.angularVelocity.z*q.r.x-b.angularVelocity.x*q.r.z);give=Math.min(give,v);}
          vy=Math.max(vy,give);
          if(G.pressT>hit.t)stop=true;
        }
        c.y+=vy*dt;stop=stop||G.stopReq||blockedTip()||c.y<0.4;
        if(G.cfg.depth==='skim'){ // descent limit: the claw body stops just above the box top, but only when it is over the box
          const t=boxUnder(c.x+c.sx,c.z+c.sz);if(t!==null&&c.y-0.22*G.armScale<=t+0.03)stop=true;}
        if(stop&&!G.touchedAny&&G.mode==='bridge'&&barHit())G.impact=0.25;  // an arm landed on a bar: the jolt carries into the close
        if(stop){G.phase='closing';G.pt=0;c.stL=c.stR=false;c.gL=c.gR=MIN;
          G.tryInfo={x:c.x+c.sx,z:c.z+c.sz,touched:G.touchedAny};}
        break;}
      case 'closing':{G.pt+=dt;if(G.impact>0)G.impact-=dt;
        // a single arm touching just pushes the prize along; the grip sets once both arms press on it
        const pinch=touch.sL&&touch.sR;if(G.tryInfo&&(touch.L||touch.R))G.tryInfo.touched=true;
        G.sweep={L:false,R:false};
        for(const s of['L','R']){const k='t'+s,st='st'+s,g='g'+s;
          if(!c[st]){
            if(touch['s'+s]&&!pinch){
              // one arm against the prize on its own: it can only push as hard as the motor allows, so it closes
              // only as fast as the prize gives way (a box with an off-centre weight may suddenly swing round)
              G.sweep[s]=true;let give=0;const yw=c.yaw||0,inX=(s==='L'?1:-1)*Math.cos(yw),inZ=-(s==='L'?1:-1)*Math.sin(yw);
              for(const q of touch.side[s]){const b=q.prize,w=b.angularVelocity,r=q.r;
                const vx=b.velocity.x+w.y*r.z-w.z*r.y,vz=b.velocity.z+w.x*r.y-w.y*r.x;give=Math.max(give,vx*inX+vz*inZ);}
              const rate=G.impact>0?1.5:Math.min(1.5,give/1.6);c[k]-=rate*dt;
              c['stall'+s]=(rate<0.05)?(c['stall'+s]||0)+dt:0;
              if(c['stall'+s]>0.3){c[st]=true;c[g]=c[k];}
            }else c[k]-=1.5*dt;
            if(pinch){c[st]=true;c[g]=Math.max(MIN,c[k]-(0.02+0.28*Math.max(0,P[s]-0.5)));}if(c[k]<=MIN){c[k]=MIN;c[st]=true;c[g]=MIN;}}
          else c[k]=Math.max(c[g],c[k]-0.5*dt);}
        if((c.stL&&c.stR&&c.tL<=c.gL+1e-3&&c.tR<=c.gR+1e-3)||G.pt>1.1){G.phase='hold';G.pt=0;}
        break;}
      case 'hold':G.pt+=dt;if(G.pt>0.3){G.phase='lift';G.pt=0;G.y0=c.y;G.bL=c.tL;G.bR=c.tR;c.sagL=c.sagR=0;}break;
      case 'lift':{c.y=Math.min(TOP,c.y+2.0*dt);const pr=(c.y-G.y0)/Math.max(0.01,TOP-G.y0);
        // bridge machines: arms go slack as the claw rises, so the hooks only nudge unless the arm is strong
        // lift power sets how far the arms go slack while rising; a weaker grip on one side loosens that side a bit more
        const br=G.mode==='bridge',pe=br?Math.min(1,pr/0.35):pr,
          lo=S=>Math.max(0,br?(1.02-P.up)*0.9+(0.75-S)*0.2:(1-P.up)*0.3+(0.75-S)*0.05);
        // arms that closed on nothing stay shut; arms holding a prize only loosen a little (weaker grip, not a visible reopen)
        const held=k=>c['g'+k]>MIN+0.01,cap=0.16;
        c.tL=G.bL+(held('L')?Math.min(cap,lo(P.L)):0)*pe;c.tR=G.bR+(held('R')?Math.min(cap,lo(P.R)):0)*pe;
        sag(dt,P);c.tL+=c.sagL;c.tR+=c.sagR;
        if(c.y>=TOP){G.pt+=dt;if(G.pt>0.4){G.phase='return';G.pt=0;}}break;}
      case 'return':{{const a=c.sagL,b=c.sagR;sag(dt,P);c.tL+=c.sagL-a;c.tR+=c.sagR-b;}const H=home(),dx=H.x-c.x,dz=H.z-c.z,d=Math.hypot(dx,dz),s=2.4*dt;
        if(d<=s){c.x=H.x;c.z=H.z;G.phase='release';G.pt=0;
        if(G.mode==='bridge')for(const p of G.prizes)if(!p.won&&p.body.position.y>G.barTop+1){p.won=true;if(G.tryInfo)G.tryInfo.win=true;G.events.push({type:'win',prize:p});}}else{c.x+=dx/d*s;c.z+=dz/d*s;}break;}
      case 'release':G.pt+=dt;c.tL+=(OPEN-c.tL)*Math.min(1,dt*7);c.tR+=(OPEN-c.tR)*Math.min(1,dt*7);
        if(G.pt>1.3){G.phase='rest';G.pt=0;}break;
      case 'rest':G.pt+=dt;c.tL+=(REST-c.tL)*Math.min(1,dt*7);c.tR+=(REST-c.tR)*Math.min(1,dt*7);
        if(G.pt>0.9)evaluate();break;
    }
  }
  function checkWins(){
    for(const p of[...G.prizes]){
      const y=p.body.position.y;
      // won prizes stay in the world so you can watch them land in the well
      // a box counts once its highest corner has dropped below the bars
      let below=y<G.winY||(G.mode==='plush'&&G.phase!=='idle'&&p.body.position.x<-1.15&&p.body.position.z>0.85&&y<G.floorY+0.6);
      if(p.type==='box'){let top=-9;const h=p.he;for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){
          const v=p.body.quaternion.vmult(new CANNON.Vec3(sx*h.x-p.com.x,sy*h.y-p.com.y,sz*h.z-p.com.z));top=Math.max(top,v.y+y);}
        below=top<G.barTop-0.05;}
      if(!p.won&&below){p.won=true;if(G.tryInfo)G.tryInfo.win=true;G.events.push({type:'win',prize:p});}
    }
  }
  function evaluate(){
    const ti=G.tryInfo||{x:G.claw.x,z:G.claw.z,touched:false};
    let best=null,bd=1e9;
    for(const s of G.pre||[]){const d=Math.hypot(s.x-ti.x,s.z-ti.z);if(d<bd){bd=d;best=s;}}
    const r={win:!!ti.win,plays:G.since,touched:ti.touched,cx:ti.x,cz:ti.z,drag:(ti.drag||0)>12,mode:G.mode,hot:power().hot,shifted:((ti.shifted||0)+(G.shiftAcc||0))*10};
    if(best){
      r.name=best.p.name;r.rise=((best.p.maxY??best.y)-best.y)*10;r.dx=(ti.x-best.x)*10;r.dz=(ti.z-best.z)*10;
      const alive=G.prizes.includes(best.p)&&!best.p.won;r.gone=!alive;
      if(alive){const b=best.p.body;r.mx=(b.position.x-best.x)*10;r.mz=(b.position.z-best.z)*10;r.my=(b.position.y-best.y)*10;
        const q=best.q.inverse().mult(b.quaternion);r.rot=Math.abs(2*Math.acos(Math.min(1,Math.abs(q.w))))*180/Math.PI;
        // box posture after the try, used to suggest the next technique
        const L=b.quaternion.vmult(new CANNON.Vec3(0,0,1));r.pitch=Math.asin(Math.min(1,Math.abs(L.y)))*180/Math.PI;
        r.yaw=Math.atan2(Math.abs(L.x),Math.abs(L.z))*180/Math.PI;r.lowEnd=(L.y>0)===(true)?'奥':'手前';r.bz=(best.p.com?b.position.vsub(b.quaternion.vmult(best.p.com)).z:b.position.z)*10;r.gx=(best.p.com?b.position.vsub(b.quaternion.vmult(best.p.com)).x:b.position.x)*10;
        const L0=best.q.vmult(new CANNON.Vec3(0,0,1)),g0=new CANNON.Vec3(best.x,best.y,best.z).vsub(best.q.vmult(best.p.com||new CANNON.Vec3()));
        r.pitch0=Math.asin(Math.min(1,Math.abs(L0.y)))*180/Math.PI;r.yaw0=Math.atan2(Math.abs(L0.x),Math.abs(L0.z))*180/Math.PI;r.gx0=g0.x*10;r.bz0=g0.z*10;
        const H=home();r.exitBefore=Math.hypot(best.x-H.x,best.z-H.z)*10;r.exitAfter=Math.hypot(b.position.x-H.x,b.position.z-H.z)*10;}
    }
    if(ti.win){G.since=0;G.ceiling=8+Math.floor(Math.random()*8);}
    for(const p of[...G.prizes])if(p.won){G.world.removeBody(p.body);G.prizes.splice(G.prizes.indexOf(p),1);G.events.push({type:'removed',prize:p});}
    G.phase='idle';G.events.push({type:'result',r});
    if(!G.prizes.length){spawn();G.events.push({type:'respawn'});}
  }
  // the claw hangs on a cable: when an arm meets a bar or shelf it rides up instead of sinking in
  function ride(){const c=G.claw;if(c.y>=TOP)return;
    let m=0;for(const s of[-1,1]){const p=tip(s);m=Math.min(m,p.y-tipLimit(p.z));}if(m<0)c.y=Math.min(TOP,c.y-m);}
  // claw weight (relative to the standard box's own weight), set by the push strength
  function shiftContents(dt){if(!G.cfg.shift)return;
    for(const p of G.prizes){if(p.type!=='box')continue;const b=p.body,h=p.he;
      const g=b.quaternion.inverse().vmult(new CANNON.Vec3(0,-1,0));  // gravity in the box's own frame
      const tx=Math.max(-0.4*h.x,Math.min(0.4*h.x,p.com0.x+g.x*1.6*h.x)),tz=Math.max(-0.45*h.z,Math.min(0.45*h.z,p.com0.z+g.z*1.6*h.z));
      const step=0.5*dt,d=new CANNON.Vec3(Math.max(-step,Math.min(step,tx-p.com.x)),0,Math.max(-step,Math.min(step,tz-p.com.z)));
      if(Math.abs(d.x)+Math.abs(d.z)<1e-5)continue;
      p.com.vadd(d,p.com);b.shapeOffsets[0].copy(p.com.negate(new CANNON.Vec3()));b.position.vadd(b.quaternion.vmult(d),b.position);
      b.aabbNeedsUpdate=true;if(G.tryInfo)G.tryInfo.shifted=(G.tryInfo.shifted||0)+Math.hypot(d.x,d.z);else G.shiftAcc=(G.shiftAcc||0)+Math.hypot(d.x,d.z);}}
  const HIT={stop:{t:0,w:0},light:{t:0.15,w:0.9},mid:{t:0.32,w:1.3},hard:{t:0.6,w:1.9}};
  function tipDrag(){if(G.phase!=='closing')return;const c=G.claw,yw=c.yaw||0,pinch=touch.sL&&touch.sR;if(pinch)return;
    const mu=G.cfg.rubber?0.9:0.4,hook=0.6+G.cfg.claw/45;   // rubber tips and steeper claws bite harder
    for(const s of['L','R']){const list=touch.top[s];if(!list.length)continue;const dir=s==='L'?1:-1;
      const N=0.6*2.5*98/list.length,F=mu*hook*N;
      for(const q of list){const b=q.prize,pt=b.position.vadd(q.r);
        b.applyForce(new CANNON.Vec3(dir*F*Math.cos(yw),-N,-dir*F*Math.sin(yw)),pt);}
      if(G.tryInfo)G.tryInfo.drag=(G.tryInfo.drag||0)+1;}}
  function armPush(){if(G.phase!=='closing'||!G.sweep)return;const P=power(),c=G.claw,yw=c.yaw||0;
    for(const s of['L','R']){if(!G.sweep[s]||!touch.side[s].length)continue;
      const F=Math.max(0,0.15+1.8*(P[s]-0.5))*2.5*98*(G.impact>0?3:1)/touch.side[s].length,dir=s==='L'?1:-1;
      for(const q of touch.side[s]){const b=q.prize;b.applyForce(new CANNON.Vec3(dir*F*Math.cos(yw),0,-dir*F*Math.sin(yw)),b.position.vadd(q.r));}}}
  // ぬいぐるみは爪が食い込むので、両方の爪で挟むと中心へ保持される。力は締め付けと引き上げの弱いほうで決まる
  const GRIP=1.1;function plushGrip(){if(G.mode!=='plush'||!['closing','hold','lift','return'].includes(G.phase))return;const c=G.claw,P=power(),g=Math.max(0,Math.min(P.L,P.R,P.up)-0.5)*2;
    for(const p of G.prizes){const b=p.body;if(p.won||!touch.both||!touch.both.has(b))continue;const dx=c.x+c.sx-b.position.x,dz=c.z+c.sz-b.position.z;if(Math.hypot(dx,dz)>0.75*p.k)continue;
      const mv=G.phase==='return',H=home(),dd=Math.hypot(H.x-c.x,H.z-c.z)||1,ux=mv?2.4*(H.x-c.x)/dd:0,uz=mv?2.4*(H.z-c.z)/dd:0;
      let ax=dx*220+(ux-b.velocity.x)*18,az=dz*220+(uz-b.velocity.z)*18;const m=98*GRIP*g,l=Math.hypot(ax,az);if(l>m){ax*=m/l;az*=m/l;}
      b.applyForce(new CANNON.Vec3(ax*b.mass,0,az*b.mass),b.position);}}
  function pressDown(){if(G.mode==='plush'||G.phase!=='descend'||!touch.press.length)return;
    const W=(HIT[G.cfg.hit]||HIT.light).w*2.5*98/touch.press.length;
    for(const q of touch.press){const b=q.prize;b.applyForce(new CANNON.Vec3(0,-W,0),b.position.vadd(q.r));}}
  function tops(){for(const p of G.prizes){if(p.type!=='box')continue;const b=p.body,h=p.he;let t=-9;
    for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])t=Math.max(t,b.position.y+b.quaternion.vmult(new CANNON.Vec3(sx*h.x-p.com.x,sy*h.y-p.com.y,sz*h.z-p.com.z)).y);b.topY=t;}}
  G.step=(dt)=>{
    G.acc=(G.acc||0)+Math.min(dt,0.05);
    while(G.acc>=DT){G.acc-=DT;
      control(DT);swing(DT);ride();place(false,DT);pressDown();plushGrip();armPush();tipDrag();shiftContents(DT);G.world.step(DT);place(true);tops();touch=contacts();checkWins();for(const p of G.prizes)p.maxY=Math.max(p.maxY??-9,p.body.position.y);}
  };
  G.reset=()=>{if(G.phase==='idle'){G.since=0;build(G.mode)}};
  // staff assist: slide the box back to the middle left-right, keeping its exact pose (tilt, depth, rotation)
  G.recenter=()=>{if(G.phase!=='idle')return false;let moved=false;
    for(const p of G.prizes){if(p.type!=='box'||p.won)continue;const b=p.body;
      const gx=b.position.x-b.quaternion.vmult(p.com).x;b.position.x-=gx;b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);moved=true;}
    return moved;};
  // ---- technique drills: put the box in the pose the technique needs and return where to drop the claw
  function setPose({x=0,z=0,yaw=0,pitch=0,dy=0}){const p=G.prizes.find(q=>q.type==='box');if(!p)return null;const b=p.body,h=p.he;
    const qy=new CANNON.Quaternion(),qx=new CANNON.Quaternion();qy.setFromAxisAngle(new CANNON.Vec3(0,1,0),yaw*Math.PI/180);qx.setFromAxisAngle(new CANNON.Vec3(1,0,0),pitch*Math.PI/180);
    const q=qy.mult(qx);b.quaternion.copy(q);let lo=0;
    for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])lo=Math.min(lo,q.vmult(new CANNON.Vec3(sx*h.x,sy*h.y,sz*h.z)).y);
    b.position.copy(new CANNON.Vec3(x,G.barTop-lo+0.02+dy,z).vadd(q.vmult(p.com)));b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);
    const ph=G.phase;G.phase='settle';for(let i=0;i<300;i++){G.world.step(DT);}G.phase=ph;return p;}
  function boxInfo(p){const b=p.body,h=p.he,L=b.quaternion.vmult(new CANNON.Vec3(0,0,1)),X=b.quaternion.vmult(new CANNON.Vec3(1,0,0));
    const gc=b.position.vsub(b.quaternion.vmult(p.com));const endB=gc.vsub(L.scale(h.z)),endF=gc.vadd(L.scale(h.z));
    return {gc,L,X,h,low:L.y>0?endB:endF,high:L.y>0?endF:endB,com:b.position};}
  const OPENX=()=>0.25*G.armScale+1.81*G.armScale*G.cfg.armLen*Math.sin(G.cfg.open==='half'?0.6:0.95);   // tip reach from the claw centre when open
  // where to drop the claw for each technique, from the box's current pose
  function targetFor(name,p){const i=boxInfo(p),R=OPENX();
    switch(name){
      case 'bc':return {x:i.com.x,z:i.com.z,arms:'両アーム'};
      case 'tate':{const end=i.L.y>0.05?i.low:i.L.y<-0.05?i.low:i.gc.vsub(i.L.scale(i.h.z));const into=end.z<i.gc.z?0.2:-0.2;
        return {x:end.x+R-0.35,z:end.z+into,arms:'左アームを'+(end.z<i.gc.z?'奥':'手前')+'の端の上・右アームは箱の外'};}
      case 'spin':return {x:i.gc.x+R-0.3,z:i.gc.z+i.h.z-0.15,arms:'左アームで手前の右角'};
      case 'yose':{const right=i.gc.x>0;return right?{x:i.gc.x+i.h.x+0.1-R,z:i.gc.z,arms:'右アームの爪先を箱の右端ぎりぎり（外側）に'}
                                                :{x:i.gc.x-i.h.x-0.1+R,z:i.gc.z,arms:'左アームの爪先を箱の左端ぎりぎり（外側）に'};}
      case 'bar':return {x:i.gc.x+R-0.2,z:G.innerZ,arms:'左アームを手前の内側バーに乗せる'};
      case 'zuri':return {x:i.gc.x,z:i.low.z+(i.low.z<i.gc.z?-0.12:0.12),arms:'両アームで下がっている角の少し外側'};
      case 'katazuri':return {x:i.gc.x+R-0.45,z:i.low.z+(i.low.z<i.gc.z?-0.12:0.12),arms:'左アームだけで下がっている角'};
      case 'tsuki':return {x:i.gc.x+R-0.35,z:i.high.z+(i.high.z<i.gc.z?0.15:-0.15),arms:'左アームで浮いている角を上から'};
      case 'chabu':return {x:i.gc.x,z:i.gc.z+(i.high.z<i.gc.z?0.15:-0.15),arms:'両アームで中心よりわずかに沈んだ側'};
      case 'osae':return {x:i.gc.x,z:i.high.z+(i.high.z<i.gc.z?0.25:-0.25),arms:'片爪で浮いた角を押さえ、もう片爪で引っ掛かった角を引く'};
      case 'tome':{const f=i.gc.vadd(i.L.scale(i.h.z));return {x:i.gc.x-i.h.x-0.05+R,z:f.z-0.15,arms:'左アームを箱の左側ぎりぎりに立てて止め、右アームで手前を持ち上げる'};}
    }return null;}
  G.drill=(name)=>{if(G.phase!=='idle'||G.mode!=='bridge')return null;build('bridge');G.since=0;let p=G.prizes[0];
    if(name==='yose')p=setPose({x:1.4});
    if(name==='zuri'||name==='katazuri'||name==='tsuki')p=setPose({pitch:-40,z:0.5,dy:-0.4});
    if(name==='chabu')p=setPose({pitch:-30,z:0.7,dy:-0.4});
    if(name==='osae')p=setPose({yaw:40,pitch:-35,z:0.5,dy:-0.4});
    const t=targetFor(name,p);if(!t)return null;G.events.push({type:'respawn'});G.technique=name;return t;};
  // teaching mode: pick the next move from how the box sits now
  G.coach=()=>{const p=G.prizes.find(q=>q.type==='box'&&!q.won);if(!p)return null;const i=boxInfo(p);
    const pitch=Math.asin(Math.min(1,Math.abs(i.L.y)))*180/Math.PI,yaw=Math.atan2(Math.abs(i.L.x),Math.abs(i.L.z))*180/Math.PI;
    let name;if(Math.abs(i.gc.x)>0.8&&pitch<8)name='yose';else if(pitch>=40)name='tsuki';else if(yaw>=35&&pitch<8)name='spin';else if(pitch>=8)name='tate';else name='tate';
    return {name,t:targetFor(name,p)};};
  G.catchY=()=>{const p=G.prizes.find(q=>q.type==='box');if(!p)return 0;return p.body.position.y-p.he.y+1.95*G.armScale*G.cfg.armLen+0.05;};
  G.tip=tip;G.toHome=()=>{if(G.phase!=='idle')return;const H=home();G.claw.x=H.x;G.claw.z=H.z;place(true);};G.home=home;G.TOP=TOP;G.build=build;
  return G;
}

