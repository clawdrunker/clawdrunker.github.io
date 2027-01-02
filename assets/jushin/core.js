// 3D UFOキャッチャー物理コア（Rapier 3D）
// 座標: x=右+, y=上+, z=手前+（プレイヤー側）。内部は m/kg/s、UIは mm/g。
(function (root) {
  function factory(R) {
    const DT = 1 / 200;
    const BAR_R = 0.011, BAR_LEN = 0.7;
    const HEAD_HOME = 0.62;
    const CLAW_WEIGHT_N = 6.0; // クレーン（本体＋爪）の自重 約0.6kg
    // 丸い本体と、菱形に折れた2本のアーム
    const HEAD = { w: 0.25, h: 0.11, d: 0.12 };
    const PIVOT_DX = 0.094, ARM_W = 0.022, ARM_MASS = 0.25;
    // アームの折れ点（ピボット原点、閉じた状態、s=-1 左 / +1 右）：肩→肘（外下）→爪先（内下）→金具
    const armPts = s => [[0, 0], [s * 0.085, -0.085], [-s * 0.040, -0.280], [-s * 0.072, -0.292], [-s * 0.080, -0.282]];
    const armSegs = s => { const P = armPts(s), out = []; for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1]; out.push({ cx: (ax + bx) / 2, cy: (ay + by) / 2, len: Math.hypot(bx - ax, by - ay), ang: Math.atan2(by - ay, bx - ax), t: i < 2 ? 0.012 : 0.008, tip: i >= 2 }); } return out; };
    const ARM_REACH = 0.292; // ピボットから爪先までの高さ
    const G_WORLD = 0x0001FFFF, G_ARM = 0x00020001, G_HEAD = 0x00040001;

    function defaults() {
      return {
        // 景品（mm, g）: W=横（バーと平行） H=縦（バーをまたぐ） D=厚み。表を上にして寝かせる
        boxW: 150, boxH: 210, boxD: 90, massG: 350,
        // 重心（箱中心からのずれ mm）: x右+ / y=縦の上（奥側）+ / z=表（上面）+
        cogX: 0, cogY: 0, cogZ: 0,
        moveX: 0, moveY: 0, moveZ: 0,
        gapPlus: 20,    // 橋幅＝箱の厚み＋この値（mm）。実機は＋1〜3cm
        tube: 'pink',   // バーの滑り止め：pink 強 / clear 弱 / none 金属
        boxOffZ: 0,     // 箱の前後位置（mm, 手前+）
        pvL: 25, pvR: 25, // アームパワー（実機と同じ 0〜99、左右別）
        openDeg: 30,
        dropLimit: -20, // 爪先が下がる下限（バー上面から mm、マイナスはバーより下）
        flip: false,    // 箱の向き：false=箱の上側が奥 / true=上側が手前（180°回して置いた）
      };
    }
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function cogLimit(cfg) { return { x: cfg.boxW / 2 * 0.8, y: cfg.boxH / 2 * 0.8, z: cfg.boxD / 2 * 0.8 }; }
    function qMul(a, b) { return { w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w }; }
    function qRot(q, v) { const p = qMul(qMul(q, { w: 0, x: v.x, y: v.y, z: v.z }), { w: q.w, x: -q.x, y: -q.y, z: -q.z }); return { x: p.x, y: p.y, z: p.z }; }
    function qAxis(ax, ang) { const s = Math.sin(ang / 2); return { x: ax.x * s, y: ax.y * s, z: ax.z * s, w: Math.cos(ang / 2) }; }

    function eulerDeg(q) {
      const up = qRot(q, { x: 0, y: 1, z: 0 }), fw = qRot(q, { x: 0, y: 0, z: 1 });
      return {
        pitch: Math.atan2(up.z, up.y) * 180 / Math.PI,  // +: 上端が手前へ
        roll: Math.atan2(-up.x, up.y) * 180 / Math.PI,  // +: 上端が左へ
        yaw: Math.atan2(fw.x, fw.z) * 180 / Math.PI,
        tilt: Math.acos(clamp(up.y, -1, 1)) * 180 / Math.PI,
      };
    }

    function createSim(cfgIn, pose, cogOverride) {
      const cfg = Object.assign(defaults(), cfgIn || {});
      const world = new R.World({ x: 0, y: -9.81, z: 0 });
      world.timestep = DT;
      // 4本バー：内側2本が箱を支え、その間が落とし口。外側2本は箱の端の少し外で2cm高く、傾いた箱を受け止める
      const TUBE = { pink: 0.55, clear: 0.3, none: 0.1 };
      const gz = (cfg.boxD + cfg.gapPlus) / 2000 + BAR_R;
      const oz = Math.max(cfg.boxH / 2000, gz + 0.03) + 0.03;
      const qBar = qAxis({ x: 0, y: 0, z: 1 }, Math.PI / 2);
      const bars = [];
      for (const [z, y] of [[-oz, 0.02], [-gz, 0], [gz, 0], [oz, 0.02]]) {
        const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, y, z));
        world.createCollider(R.ColliderDesc.cylinder(BAR_LEN / 2, BAR_R).setRotation(qBar).setFriction(TUBE[cfg.tube] ?? 0.55).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0).setCollisionGroups(G_WORLD), b);
        bars.push({ x: 0, y, z, outer: y > 0 });
      }
      // 外側の棚（内側バーより外は床がある）
      const bayTop = BAR_R - 0.035, bays = [];
      for (const sg of [-1, 1]) {
        const z0 = gz + BAR_R, z1 = 0.26;
        const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, bayTop - 0.01, sg * (z0 + z1) / 2));
        world.createCollider(R.ColliderDesc.cuboid(BAR_LEN / 2, 0.01, (z1 - z0) / 2).setFriction(0.4).setCollisionGroups(G_WORLD), b);
        bays.push({ y: bayTop, z0: sg * z0, z1: sg * z1 });
      }
      // 筐体の壁とガラス（景品が台の外へ飛び出さないように）
      for (const [x, z, hx, hz] of [[-0.36, 0, 0.01, 0.4], [0.36, 0, 0.01, 0.4], [0, -0.3, 0.4, 0.01], [0, 0.3, 0.4, 0.01]]) {
        const w = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, 0, z));
        world.createCollider(R.ColliderDesc.cuboid(hx, 0.8, hz).setFriction(0.2).setCollisionGroups(G_WORLD), w);
      }
      const floor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.62, 0));
      world.createCollider(R.ColliderDesc.cuboid(1, 0.02, 1).setCollisionGroups(G_WORLD), floor);

      // 景品：コライダーは幾何中心、質量は重心位置に
      const cog = cogOverride || { x: cfg.cogX, y: cfg.cogY, z: cfg.cogZ };
      const lim = cogLimit(cfg);
      const c = { x: clamp(cog.x, -lim.x, lim.x) / 1000, y: clamp(cog.y, -lim.y, lim.y) / 1000, z: clamp(cog.z, -lim.z, lim.z) / 1000 };
      const W = cfg.boxW / 1000, H = cfg.boxH / 1000, D = cfg.boxD / 1000, m = Math.max(0.05, cfg.massG / 1000);
      const I = { x: m * (H * H + D * D) / 12 + m * (c.y * c.y + c.z * c.z), y: m * (W * W + D * D) / 12 + m * (c.x * c.x + c.z * c.z), z: m * (W * W + H * H) / 12 + m * (c.x * c.x + c.y * c.y) };
      let bd = R.RigidBodyDesc.dynamic().setAdditionalMassProperties(m, c, I, { x: 0, y: 0, z: 0, w: 1 }).setCcdEnabled(true).setLinearDamping(0.02).setAngularDamping(0.05);
      if (pose) bd = bd.setTranslation(pose.p[0], pose.p[1], pose.p[2]).setRotation({ x: pose.q[0], y: pose.q[1], z: pose.q[2], w: pose.q[3] });
      else {
        let q0 = qAxis({ x: 1, y: 0, z: 0 }, -Math.PI / 2); // 縦の上側→奥、表→上
        if (cfg.flip) q0 = qMul(qAxis({ x: 0, y: 1, z: 0 }, Math.PI), q0);
        bd = bd.setTranslation(0, BAR_R + D / 2 + 0.0005, cfg.boxOffZ / 1000).setRotation(q0);
      }
      const box = world.createRigidBody(bd);
      const boxCol = world.createCollider(R.ColliderDesc.cuboid(W / 2, H / 2, D / 2).setDensity(0).setFriction(0.6).setRestitution(0.02).setCollisionGroups(G_WORLD), box);

      // 爪：重心＝蝶番に置き、並進はヘッドへ剛に追従、回転（z軸）はトルク上限つきで駆動
      const arms = [];
      const armI = ARM_MASS * 0.25 * 0.25 / 3;
      for (const s of [-1, 1]) {
        const ad = R.RigidBodyDesc.dynamic().setTranslation(s * PIVOT_DX, HEAD_HOME, 0).setGravityScale(0)
          .setAdditionalMassProperties(ARM_MASS, { x: 0, y: 0, z: 0 }, { x: armI, y: armI, z: armI }, { x: 0, y: 0, z: 0, w: 1 })
          .enabledRotations(false, false, true).setCcdEnabled(true);
        const arm = world.createRigidBody(ad);
        const cols = armSegs(s).map(g => world.createCollider(R.ColliderDesc.cuboid(g.len / 2, g.t / 2, ARM_W / 2).setTranslation(g.cx, g.cy, 0).setRotation(qAxis({ x: 0, y: 0, z: 1 }, g.ang)).setDensity(0).setFriction(g.tip ? 0.5 : 0.35).setCollisionGroups(G_ARM), arm));
        arms.push({ body: arm, cols, side: s });
      }
      // 本体（透明ケース）。キネマティックで動かす
      const headBody = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, HEAD_HOME + HEAD.h / 2, 0));
      const headCol = world.createCollider(R.ColliderDesc.roundCuboid(HEAD.w / 2 - 0.02, HEAD.h / 2 - 0.02, HEAD.d / 2 - 0.02, 0.02).setCollisionGroups(G_HEAD), headBody);

      const sim = { cfg, world, box, boxCol, arms, bars, bays, gz, oz, c, head: { x: 0, y: HEAD_HOME, z: 0 }, armTarget: 0, phase: 'idle', t: 0, phaseT: 0, trace: [], result: null, done: false, liftClear: false };
      const openA = cfg.openDeg * Math.PI / 180, closeA = -0.06;
      sim.armTarget = openA;
      const armAngle = a => { const q = a.body.rotation(); return 2 * Math.atan2(q.z, q.w); };
      function placeArms() {
        for (const a of sim.arms) {
          a.body.setTranslation({ x: sim.head.x + a.side * PIVOT_DX, y: sim.head.y, z: sim.head.z }, true);
          a.body.setRotation(qAxis({ x: 0, y: 0, z: 1 }, a.side * sim.armTarget), true);
          a.body.setLinvel({ x: 0, y: 0, z: 0 }, true); a.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        }
      }
      function drive(vy, slack) {
        const tauOf = pv => 0.012 + clamp(pv, 0, 99) / 99 * 0.2; // 握る力の上限（N·m）
        // たるみ中は本体ごと上下が自由：2本のピボットは同じ高さ。引っかかった側に合わせて止まる
        let vyc = 0;
        if (slack) vyc = Math.max(...sim.arms.map(a => a.body.linvel().y));
        const yc = sim.head.y;
        for (const a of sim.arms) {
          let th = armAngle(a), w = a.body.angvel().z;
          // 暴れ防止
          if (Math.abs(w) > 4) { w = Math.sign(w) * 4; a.body.setAngvel({ x: 0, y: 0, z: w }, true); }
          if (Math.abs(th) > 1.3) { th = Math.sign(th) * 1.3; a.body.setRotation(qAxis({ x: 0, y: 0, z: 1 }, th), true); a.body.setAngvel({ x: 0, y: 0, z: 0 }, true); w = 0; }
          const err = clamp(a.side * sim.armTarget - th, -0.12, 0.12);
          const wDes = clamp(err * 10, -1.6, 1.6);
          const tauMax = tauOf(a.side < 0 ? cfg.pvL : cfg.pvR);
          const tau = clamp(armI * (wDes - w) / DT, -tauMax, tauMax);
          a.body.resetTorques(true);
          a.body.addTorque({ x: 0, y: 0, z: tau }, true);
          const p = a.body.translation();
          const px = sim.head.x + a.side * PIVOT_DX, pz = sim.head.z;
          a.body.resetForces(true);
          if (slack) {
            const vY = Math.min(vyc, 0.05) - 9.81 * DT * 0.6 + (yc - p.y) / DT * 0.5;
            a.body.setLinvel({ x: (px - p.x) / DT, y: Math.max(-0.4, vY), z: (pz - p.z) / DT }, true);
          } else {
            const py = sim.head.y + vy * DT;
            a.body.setLinvel({ x: (px - p.x) / DT, y: (py - p.y) / DT, z: (pz - p.z) / DT }, true);
          }
        }
      }
      function touching() {
        let hit = false;
        for (const col of [headCol, ...sim.arms.flatMap(a => a.cols)]) {
          world.contactsWith(col, other => {
            if (hit) return;
            world.contactPair(col, other, man => { if (man.numContacts() > 0) hit = true; });
          });
        }
        return hit;
      }
      function corners() {
        const p = box.translation(), q = box.rotation(), out = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const v = qRot(q, { x: sx * W / 2, y: sy * H / 2, z: sz * D / 2 }); out.push({ x: p.x + v.x, y: p.y + v.y, z: p.z + v.z }); }
        return out;
      }
      const lowest = () => Math.min(...corners().map(v => v.y));
      const geomPose = () => { const p = box.translation(), q = box.rotation(); return { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] }; };
      const cogWorld = () => { const p = box.translation(), q = box.rotation(), sh = sim.shift || { x: 0, y: 0, z: 0 }, v = qRot(q, { x: c.x + sh.x, y: c.y + sh.y, z: c.z + sh.z }); return [p.x + v.x, p.y + v.y, p.z + v.z]; };
      function setPhase(p) { sim.phase = p; sim.phaseT = 0; }

      // 中身の移動：箱が傾くと、動く幅の範囲で中身が低い側へずれる（「傾いて下になった側に重心が寄る」）
      // 重心のずれは、重力の力のモーメントとして加える（全体の質量は変えない）
      const mv = { x: cfg.moveX / 2000, y: cfg.moveY / 2000, z: cfg.moveZ / 2000 };
      const dyn = mv.x + mv.y + mv.z > 0;
      sim.shift = { x: 0, y: 0, z: 0 };
      function shiftContents() {
        box.resetForces(true);
        if (!dyn) return;
        const q = box.rotation(), qi = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
        const gl = qRot(qi, { x: 0, y: -1, z: 0 }); // 箱から見た「下」
        const step = 0.06 * DT; // 中身が動く速さ 6cm/s
        for (const k of ['x', 'y', 'z']) {
          if (!mv[k]) continue;
          const target = mv[k] * clamp(gl[k] / 0.12, -1, 1); // 約7°傾くと端まで寄る
          sim.shift[k] += clamp(target - sim.shift[k], -step, step);
        }
        const wd = qRot(q, sim.shift), p = box.translation(), cw = qRot(q, c), mg = m * 9.81;
        const at = { x: p.x + cw.x, y: p.y + cw.y, z: p.z + cw.z };
        box.addForceAtPoint({ x: 0, y: -mg, z: 0 }, { x: at.x + wd.x, y: at.y + wd.y, z: at.z + wd.z }, true);
        box.addForceAtPoint({ x: 0, y: mg, z: 0 }, at, true);
      }
      placeArms();
      for (let i = 0; i < 80; i++) { drive(0); shiftContents(); world.step(); }
      box.setLinvel({ x: 0, y: 0, z: 0 }, true); box.setAngvel({ x: 0, y: 0, z: 0 }, true);
      sim.startPose = geomPose();

      const api = {
        startPlay(ax, az) {
          sim.head = { x: ax / 1000, y: HEAD_HOME, z: az / 1000 };
          sim.armTarget = openA; placeArms();
          headBody.setTranslation({ x: sim.head.x, y: sim.head.y + HEAD.h / 2, z: sim.head.z }, true);
          sim.trace = [cogWorld()];
          setPhase('descend'); sim.t = 0; sim.done = false; sim.result = null; sim.liftClear = false;
        },
        step() {
          if (sim.done) return;
          sim.t += DT; sim.phaseT += DT;
          let vy = 0;
          const ph = sim.phase;
          let slack = false;
          if (ph === 'descend') {
            if (sim.phaseT > 0.05 && touching()) { sim.slackOn = true; setPhase('press'); }
            else if (sim.head.y <= ARM_REACH + BAR_R + cfg.dropLimit / 1000) { sim.slackOn = false; setPhase('close'); } // 下限まで降りたらそこで閉じる
            else vy = -0.16;
          } else if (ph === 'press') {
            slack = true;
            if (sim.head.y < ARM_REACH + BAR_R + cfg.dropLimit / 1000) { slack = false; setPhase('close'); sim.slackOn = false; }
            if (sim.phaseT > 0.35) setPhase('close');
          } else if (ph === 'close') {
            slack = sim.slackOn;
            sim.armTarget = Math.max(closeA, sim.armTarget - (openA - closeA) * DT / 0.6);
            if (sim.phaseT > 0.9) { setPhase('lift'); }
            if (sim.head.y < ARM_REACH + BAR_R + cfg.dropLimit / 1000) { slack = false; sim.slackOn = false; } // たるみの下限
          } else if (ph === 'lift') {
            if (sim.head.y < HEAD_HOME) vy = 0.13; else setPhase('hold');
          } else if (ph === 'hold') {
            if (sim.phaseT > 0.6) { sim.liftClear = lowest() > BAR_R + 0.03; setPhase('release'); }
          } else if (ph === 'release') {
            sim.armTarget = Math.min(openA, sim.armTarget + (openA - closeA) * DT / 0.4);
            if (sim.phaseT > 0.5) setPhase('settle');
          } else if (ph === 'settle') {
            const v = box.linvel(), w = box.angvel();
            const sp = Math.hypot(v.x, v.y, v.z) + Math.hypot(w.x, w.y, w.z) * 0.1;
            if ((sim.phaseT > 0.6 && sp < 0.005) || sim.phaseT > 3.5 || box.translation().y < -0.25) { sim.done = true; sim.phase = 'done'; sim.result = api.evaluate(); }
          }
          if (sim.phase === 'lift' && sim.phaseT <= DT * 1.01) sim.head.y = Math.max(...sim.arms.map(a => a.body.translation().y));
          drive(vy, slack);
          if (slack) sim.head.y = Math.max(...sim.arms.map(a => a.body.translation().y));
          else sim.head.y += vy * DT;
          headBody.setNextKinematicTranslation({ x: sim.head.x, y: sim.head.y + HEAD.h / 2, z: sim.head.z });
          shiftContents();
          world.step();
          { const v = box.linvel(), sp = Math.hypot(v.x, v.y, v.z); if (sp > 2.5) box.setLinvel({ x: v.x / sp * 2.5, y: v.y / sp * 2.5, z: v.z / sp * 2.5 }, true);
            const w = box.angvel(), sw = Math.hypot(w.x, w.y, w.z); if (sw > 15) box.setAngvel({ x: w.x / sw * 15, y: w.y / sw * 15, z: w.z / sw * 15 }, true); }
          if (Math.round(sim.t / DT) % 8 === 0) sim.trace.push(cogWorld());
        },
        runToEnd(maxT) {
          const lim = maxT || 14;
          while (!sim.done && sim.t < lim) api.step();
          if (!sim.done) { sim.done = true; sim.result = api.evaluate(); }
          return sim.result;
        },
        evaluate() {
          const g = geomPose(), s0 = sim.startPose;
          const q = { x: g.q[0], y: g.q[1], z: g.q[2], w: g.q[3] }, q0i = { x: -s0.q[0], y: -s0.q[1], z: -s0.q[2], w: s0.q[3] };
          const rel = qMul(q, q0i); // 開始姿勢からの回転（ワールド軸）
          const up = qRot(rel, { x: 0, y: 1, z: 0 }), fw = qRot(rel, { x: 0, y: 0, z: 1 });
          const fell = g.p[1] < -0.05 && Math.abs(g.p[2]) < gz + 0.05;
          const sink = fell ? 999 : Math.max(0, BAR_R - lowest()) * 1000;
          return {
            won: fell || sim.liftClear, kind: sim.liftClear ? 'carry' : fell ? 'drop' : 'none',
            dx: (g.p[0] - s0.p[0]) * 1000, dy: (g.p[1] - s0.p[1]) * 1000, dz: (g.p[2] - s0.p[2]) * 1000,
            pitch: Math.atan2(up.z, up.y) * 180 / Math.PI,   // +: 奥側が持ち上がり手前へ傾く
            roll: Math.atan2(-up.x, up.y) * 180 / Math.PI,   // +: 右側が持ち上がり左へ傾く
            yaw: Math.atan2(fw.x, fw.z) * 180 / Math.PI,
            tilt: Math.acos(clamp(up.y, -1, 1)) * 180 / Math.PI, sink, endPose: g,
          };
        },
        geomPose, cogWorld, corners, armAngle, shiftNow: () => ({ x: sim.shift.x * 1000, y: sim.shift.y * 1000, z: sim.shift.z * 1000 }),
        armPoses() { return sim.arms.map(a => { const p = a.body.translation(), q = a.body.rotation(); return { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], side: a.side }; }); },
        free() { try { world.free(); } catch (e) {} },
      };
      return Object.assign(sim, api);
    }
    return { createSim, defaults, cogLimit, eulerDeg, constants: { BAR_R, BAR_LEN, HEAD_HOME, HEAD, ARM_W, PIVOT_DX, ARM_REACH, DT, armPts, armSegs } };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = factory;
  else root.CraneSim3DFactory = factory;
})(typeof window !== 'undefined' ? window : globalThis);
