/* Firewall: zap malicious packets before they reach the pipeline SCADA server; let good traffic through.
   Each wave ends with a boss: hit the lane where its port is open. */
(function () {
  var A = Arcade, LANES = 3, LW = 400 / 3, GATE = 470;
  var BAD = ["SQLi", "PHISH", "RANSOM", "RDP BRUTE", "MODBUS SPOOF", "WORM", "BOTNET", "XSS", "DNS TUNNEL"];
  var GOOD = ["HTTPS", "DNS", "SCADA POLL", "NTP", "EMAIL", "VPN", "PATCH", "BACKUP", "HMI READ"];
  var BOSSES = [
    { n: "RANSOMWARE", d: "Hit the open port before it encrypts SCADA", c: "#ff3d81" },
    { n: "BOTNET C2", d: "Its open port keeps moving. Stay on it", c: "#b46bff" },
    { n: "ZERO-DAY", d: "Nobody has a patch for this one", c: "#ff7a2f" }
  ];
  var WAVE = 22; // seconds of traffic before each boss
  var pk, shields, combo, spawnT, speed, fx, msgs, zapped, wave, waveT, boss, emp, beams, clean;

  function init(g) {
    pk = []; shields = 3; combo = 0; spawnT = 0.6; speed = 70; fx = []; msgs = []; zapped = 0;
    wave = 1; waveT = WAVE; boss = null; emp = 0; beams = []; clean = true;
  }
  function startBoss(g) {
    var b = BOSSES[(wave - 1) % BOSSES.length], hp = 5 + wave * 2;
    boss = { d: b, y: -110, hp: hp, max: hp, port: A.irand(0, 2), swap: 0, hit: 0, v: 26 + wave * 3 };
    g.banner("BOSS: " + b.n, b.d, b.c); g.heat(1);
    [220, 208, 196, 185].forEach(function (n, i) { setTimeout(function () { g.beep(n, 0.2, "sawtooth", 0.05); }, i * 160); });
  }
  function hitBoss(g, lane, dmg) {
    var x = lane * LW + LW / 2;
    if (dmg === 1 && lane !== boss.port) {
      combo = 0; boss.y += 14; g.beep(150, 0.1, "square", 0.04, 90); g.pop("DEFLECTED", x, boss.y + 100, "#8a95a0"); return;
    }
    boss.hp -= dmg; boss.hit = 0.15; boss.y = Math.max(40, boss.y - 8 * dmg); combo++; g.score += 20;
    g.burst(x, boss.y + 78, { c: [boss.d.c, "#fff"], n: 14, spd: 260 }); g.beep(500 + combo * 25, 0.07, "square", 0.05, 200);
    boss.port = (boss.port + A.irand(1, 2)) % 3; boss.swap = Math.max(0.55, 1.5 - wave * 0.1);
    if (boss.hp > 0) return;
    var pts = 250 * wave; g.score += pts;
    for (var i = 0; i < 5; i++) g.burst(40 + i * 80, boss.y + 40, { c: [boss.d.c, "#ffb627", "#fff"], n: 26, spd: 360, life: 1 });
    g.ring(g.W / 2, boss.y + 40, "#fff", 260); g.flash("#fff", 0.5); g.shake = 14; g.freeze = 0.12;
    g.beep(90, 0.8, "sawtooth", 0.09, 30);
    g.badge("boss"); if (wave >= 3) g.badge("wave3"); if (clean) g.badge("clean");
    boss = null; wave++; waveT = WAVE; spawnT = 1.8; clean = true; shields = Math.min(3, shields + 1);
    g.banner("WAVE " + wave, "+" + pts + " and one shield restored", "#6bff8f"); g.heat(0.25 + wave * 0.1);
  }
  function fireEmp(g) {
    if (emp < 10) { g.beep(110, 0.08, "square", 0.03); g.pop("EMP " + emp + "/10", g.W / 2, 500, "#8a95a0"); return; }
    emp = 0; var n = 0;
    pk.forEach(function (q) { if (q.bad && !q.dead && q.y > -30) { q.dead = true; n++; zapped++; g.score += 15; g.burst(q.lane * LW + LW / 2, q.y + 18, { c: ["#29e0ff", "#fff"], n: 14 }); } });
    g.ring(g.W / 2, GATE, "#29e0ff", 480); g.ring(g.W / 2, GATE, "#fff", 340); g.flash("#29e0ff", 0.5); g.shake = 10;
    g.beep(1400, 0.6, "sawtooth", 0.07, 60);
    if (n >= 3) g.badge("emp");
    if (boss) hitBoss(g, boss.port, 4);
  }
  function hurt(g, n) { shields -= n; clean = false; combo = 0; g.shake = 10; g.flash("#ff3d81", 0.35); }
  function spawn() {
    var bad = Math.random() < 0.55;
    var poly = bad && speed > 110 && Math.random() < 0.25;
    var lane = A.irand(0, LANES - 1);
    if (pk.some(function (q) { return q.lane === lane && q.y < 30; })) lane = (lane + 1) % LANES;
    pk.push({ lane: lane, y: -40, bad: bad, poly: poly, label: bad ? A.pick(BAD) : A.pick(GOOD), v: speed * A.rand(0.85, 1.2) });
    if (shields < 3 && Math.random() < 0.05) { var h = pk[pk.length - 1]; h.bad = h.poly = false; h.patch = true; h.label = "HOTFIX"; }
  }
  function zap(g, q) {
    q.dead = true;
    g.burst(q.lane * LW + LW / 2, q.y + 18, { c: q.bad ? ["#29e0ff", "#fff"] : "#ff3d81", n: 16, spd: 220, g: 0 });
    if (q.bad) {
      combo++; zapped++; emp = Math.min(10, emp + 1);
      if (emp === 10) g.pop("EMP READY", g.W / 2, 500, "#29e0ff", 11);
      if (combo === 25) g.badge("combo");
      var pts = 10 * Math.min(5, 1 + Math.floor(combo / 5));
      g.score += pts;
      msgs.push({ x: q.lane * LW + LW / 2, y: q.y, s: "+" + pts, c: "#29e0ff", t: 0.7 });
      g.beep(900, 0.07, "square", 0.04, 300);
    } else {
      hurt(g, 1);
      msgs.push({ x: q.lane * LW + LW / 2, y: q.y, s: "Blocked good traffic!", c: "#ff3d81", t: 1.1 });
      g.beep(120, 0.3, "sawtooth", 0.05, 60);
    }
  }
  function zapLane(g, lane) {
    var target = null;
    beams.push({ lane: lane, t: 0.12, y: 0 });
    pk.forEach(function (q) { if (!q.dead && q.lane === lane && q.y > -30 && (!target || q.y > target.y)) target = q; });
    if (target) beams[beams.length - 1].y = target.y + 18;
    if (target) zap(g, target);
    else if (boss) { beams[beams.length - 1].y = boss.y + 80; hitBoss(g, lane, 1); }
    else fx.push({ x: lane * LW + LW / 2, y: GATE, vx: 0, vy: 0, t: 0.15, c: "#555", ring: true });
  }
  function isBad(q, t) { return q.poly ? Math.floor(t * 3 + q.y / 60) % 2 === 0 : q.bad; }

  function update(g, dt) {
    var hard = (wave - 1) * WAVE + WAVE - Math.max(0, waveT); // seconds of traffic so far
    speed = 70 + Math.min(150, hard * 2.2);
    if (!boss) {
      waveT -= dt; spawnT -= dt;
      if (waveT > 0 && spawnT <= 0) { spawn(); spawnT = Math.max(0.36, 1.05 - hard * 0.011) * A.rand(0.7, 1.2); }
      if (waveT <= 0 && !pk.length) startBoss(g);
    } else {
      boss.y += (boss.y < 40 ? 150 : boss.v) * dt; boss.hit -= dt; boss.swap -= dt;
      if (wave > 1 && boss.swap <= 0) { boss.port = (boss.port + A.irand(1, 2)) % 3; boss.swap = Math.max(0.55, 1.5 - wave * 0.1); }
      if (boss.y + 92 > GATE) {
        hurt(g, 2); g.pop(boss.d.n + " HIT THE GATE!", g.W / 2, GATE - 40, "#ff3d81", 10); g.beep(60, 0.5, "sawtooth", 0.08, 30); boss.y = 40;
      }
    }
    if (g.pressed(" ", "Enter")) fireEmp(g);
    beams.forEach(function (b) { b.t -= dt; }); beams = beams.filter(function (b) { return b.t > 0; });
    if (g.pressed("ArrowLeft", "a", "1")) zapLane(g, 0);
    if (g.pressed("ArrowDown", "s", "2", "ArrowUp", "w")) zapLane(g, 1);
    if (g.pressed("ArrowRight", "d", "3")) zapLane(g, 2);
    g.taps.forEach(function (t) {
      if (t.y > 520) { fireEmp(g); return; }
      var lane = A.clamp(Math.floor(t.x / LW), 0, 2), best = null, bd = 1e9;
      pk.forEach(function (q) { if (!q.dead && q.lane === lane) { var d = Math.abs(q.y + 18 - t.y); if (d < bd) { bd = d; best = q; } } });
      if (best && bd < 70) { beams.push({ lane: lane, t: 0.12, y: best.y + 18 }); zap(g, best); } else zapLane(g, lane);
    });
    pk.forEach(function (q) {
      if (q.dead) return;
      q.y += q.v * dt;
      if (q.y > GATE + 40) {
        q.dead = true;
        if (q.bad) {
          hurt(g, 1);
          msgs.push({ x: q.lane * LW + LW / 2, y: GATE, s: q.label + " got through!", c: "#ff3d81", t: 1.2 });
          g.beep(70, 0.4, "sawtooth", 0.06, 40);
        } else if (q.patch) {
          shields = Math.min(3, shields + 1); g.score += 25;
          g.pop("PATCHED +1 SHIELD", q.lane * LW + LW / 2, GATE - 10, "#ffd34d"); g.ring(q.lane * LW + LW / 2, GATE, "#ffd34d", 80);
          g.beep(660, 0.3, "triangle", 0.06, 1320);
        } else {
          g.score += 5;
          msgs.push({ x: q.lane * LW + LW / 2, y: GATE + 30, s: "+5", c: "#6bff8f", t: 0.5 });
        }
      }
    });
    pk = pk.filter(function (q) { return !q.dead; });
    fx.forEach(function (f) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; });
    fx = fx.filter(function (f) { return f.t > 0; });
    msgs.forEach(function (m) { m.t -= dt; m.y -= 40 * dt; });
    msgs = msgs.filter(function (m) { return m.t > 0; });
    g.hud = "Wave " + wave + " · Shields " + Math.max(0, shields) + " · Combo x" + Math.min(5, 1 + Math.floor(combo / 5)) + " · EMP " + (emp >= 10 ? "ready" : emp + "/10") + " · Stopped " + zapped;
    if (shields <= 0) g.end("The network went down in wave " + wave + ". You stopped " + zapped + " attacks.");
  }

  function drawBoss(g, ctx) {
    var c = boss.d.c, y = boss.y, j = boss.hit > 0 ? A.rand(-4, 4) : 0;
    ctx.textAlign = "center"; ctx.save(); ctx.translate(j, 0);
    ctx.fillStyle = boss.hit > 0 ? "#fff" : "#1a0d1c"; ctx.fillRect(14, y, g.W - 28, 64);
    ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.strokeRect(14, y, g.W - 28, 64);
    for (var t = 0; t < 12; t++) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(18 + t * 31, y); ctx.lineTo(33 + t * 31, y - 13 - Math.sin(g.t * 8 + t) * 4); ctx.lineTo(48 + t * 31, y); ctx.fill(); }
    // face
    var look = (boss.port - 1) * 7;
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(200 + s * 66, y + 12); ctx.lineTo(200 + s * 18, y + 24); ctx.lineTo(200 + s * 26, y + 36); ctx.lineTo(200 + s * 60, y + 32); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(196 + s * 42 + look, y + 22, 8, 8);
    });
    ctx.fillStyle = "#fff"; ctx.font = "9px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(boss.d.n, 200, y + 51);
    // three ports: only the lit one can be hit
    for (var l = 0; l < 3; l++) {
      var on = l === boss.port, px = l * LW + 26, w = LW - 52;
      ctx.fillStyle = on ? (Math.floor(g.t * 10) % 2 ? "#fff" : "#6bff8f") : "#2a2430"; ctx.fillRect(px, y + 66, w, 24);
      ctx.fillStyle = on ? "#04140a" : "#5d5568"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.fillText(on ? "OPEN" : "SHUT", px + w / 2, y + 79);
    }
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(60, 20, 280, 10); ctx.fillStyle = c; ctx.fillRect(62, 22, 276 * Math.max(0, boss.hp / boss.max), 6);
  }

  function draw(g, ctx) {
    ctx.fillStyle = "#050a10"; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // grid
    ctx.strokeStyle = "rgba(41,224,255,.07)"; ctx.lineWidth = 1;
    var off = (g.t * 40) % 24;
    for (var y = -24 + off; y < g.H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(g.W, y); ctx.stroke(); }
    for (var i = 1; i < LANES; i++) { ctx.strokeStyle = "rgba(41,224,255,.25)"; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(i * LW, 0); ctx.lineTo(i * LW, GATE + 50); ctx.stroke(); ctx.setLineDash([]); }
    // lane beams
    beams.forEach(function (b) {
      var bx = b.lane * LW + LW / 2;
      ctx.globalAlpha = b.t / 0.12; ctx.fillStyle = "rgba(41,224,255,.25)"; ctx.fillRect(bx - 14, b.y, 28, GATE - b.y);
      ctx.fillStyle = "#dffaff"; ctx.fillRect(bx - 3, b.y, 6, GATE - b.y); ctx.globalAlpha = 1;
    });
    // internet cloud label
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText("INTERNET", g.W / 2, 6);
    // firewall gate
    var pulse = 0.55 + Math.sin(g.t * 6) * 0.2;
    ctx.fillStyle = "rgba(255,182,39," + pulse * 0.35 + ")"; ctx.fillRect(0, GATE - 4, g.W, 8);
    ctx.fillStyle = "#ffb627"; ctx.fillRect(0, GATE - 1, g.W, 2);
    for (var l = 0; l < LANES; l++) {
      ctx.fillStyle = "rgba(255,182,39,.12)"; ctx.fillRect(l * LW + 8, GATE + 8, LW - 16, 26);
      ctx.fillStyle = "#ffb627"; ctx.font = "9px 'Press Start 2P', monospace"; ctx.textBaseline = "middle";
      ctx.fillText(["◀ / A", "▼ / S", "▶ / D"][l], l * LW + LW / 2, GATE + 21);
    }
    // server rack and pipeline
    var sy = 520;
    ctx.fillStyle = "#101820"; ctx.fillRect(0, sy, g.W, g.H - sy);
    ctx.fillStyle = "#1d2a36"; ctx.fillRect(150, sy + 12, 100, 60);
    for (var s = 0; s < 3; s++) {
      ctx.fillStyle = "#0b1218"; ctx.fillRect(156, sy + 18 + s * 18, 88, 13);
      ctx.fillStyle = Math.floor(g.t * 4 + s) % 2 ? "#6bff8f" : "#1f5c32"; ctx.fillRect(160, sy + 22 + s * 18, 5, 5);
      ctx.fillStyle = "#29e0ff"; ctx.fillRect(170, sy + 22 + s * 18, 5, 5);
    }
    ctx.fillStyle = "#4a5866"; ctx.fillRect(0, sy + 46, 150, 10); ctx.fillRect(250, sy + 46, 150, 10);
    ctx.fillStyle = "#ffb627"; ctx.font = "7px 'Press Start 2P', monospace";
    ctx.fillText("SCADA", 200, sy + 6);
    // shields
    for (var h = 0; h < 3; h++) {
      ctx.fillStyle = h < shields ? "#29e0ff" : "#1a2a33";
      var hx = 14 + h * 22, hy = sy + 14;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 16, hy); ctx.lineTo(hx + 16, hy + 10); ctx.lineTo(hx + 8, hy + 18); ctx.lineTo(hx, hy + 10); ctx.closePath(); ctx.fill();
    }
    // EMP meter
    ctx.fillStyle = "#0b1218"; ctx.fillRect(282, sy + 8, 108, 30);
    ctx.fillStyle = emp >= 10 ? (Math.floor(g.t * 6) % 2 ? "#fff" : "#29e0ff") : "#1c5c70"; ctx.fillRect(285, sy + 11, 102 * emp / 10, 24);
    ctx.strokeStyle = "#29e0ff"; ctx.lineWidth = 1.5; ctx.strokeRect(282, sy + 8, 108, 30);
    ctx.fillStyle = emp >= 10 ? "#04121a" : "#9fdcec"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(emp >= 10 ? "SPACE:EMP" : "EMP", 336, sy + 24);
    if (boss) drawBoss(g, ctx);
    // packets
    pk.forEach(function (q) {
      var bad = isBad(q, g.t), x = q.lane * LW + 10, w = LW - 20;
      ctx.fillStyle = bad ? "rgba(255,61,129,.18)" : "rgba(107,255,143,.15)"; ctx.fillRect(x - 3, q.y - 3, w + 6, 42);
      ctx.fillStyle = "#0b0f16"; ctx.fillRect(x, q.y, w, 36);
      var col = bad ? "#ff3d81" : q.patch ? "#ffd34d" : "#6bff8f";
      for (var tr = 1; tr < 4; tr++) { ctx.globalAlpha = 0.2 - tr * 0.05; ctx.fillStyle = col; ctx.fillRect(x + tr * 5, q.y - tr * 9, w - tr * 10, 7); }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, q.y, w, 36);
      ctx.fillStyle = col; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textBaseline = "middle";
      var label = q.poly ? (bad ? q.label : "??????") : q.label;
      ctx.fillText(label.length > 11 ? label.slice(0, 11) : label, x + w / 2, q.y + 13);
      ctx.font = "7px 'Press Start 2P', monospace"; ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.fillText(bad ? "BLOCK" : "ALLOW", x + w / 2, q.y + 27);
    });
    fx.forEach(function (f) {
      ctx.globalAlpha = Math.min(1, f.t * 3); ctx.fillStyle = f.c;
      if (f.ring) { ctx.strokeStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, 20, 0, 7); ctx.stroke(); }
      else ctx.fillRect(f.x, f.y, 4, 4);
      ctx.globalAlpha = 1;
    });
    msgs.forEach(function (m) {
      ctx.globalAlpha = Math.min(1, m.t * 2); ctx.fillStyle = m.c; ctx.font = "8px 'Press Start 2P', monospace";
      ctx.fillText(m.s, A.clamp(m.x, 90, g.W - 90), m.y); ctx.globalAlpha = 1;
    });
  }

  Arcade.run({
    id: "firewall", title: "Firewall", w: 400, h: 600,
    how: "Guard a Wyoming pipeline's control network. Zap red attacks before they reach the firewall: tap them, or press ← ↓ → (A S D) for each lane. Let green traffic through. Blocking good traffic or letting an attack in costs a shield. Ten zaps charge the EMP (Space). Every wave ends with a boss: shoot its OPEN port.",
    music: { bpm: 138, root: 40, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 5, 6], bass: "0.00.0.70.00.4.2", lead: "7...9.7.4...2.4.7...9.9.4.......", wave: "sawtooth" },
    badges: [
      { id: "boss", n: "Incident closed", d: "Beat your first boss." },
      { id: "emp", n: "Pull the plug", d: "Clear three attacks with one EMP." },
      { id: "combo", n: "Alert analyst", d: "Stop 25 threats in a row." },
      { id: "clean", n: "Zero findings", d: "Finish a wave and its boss without losing a shield." },
      { id: "wave3", n: "Threat hunter", d: "Beat the wave 3 boss." }
    ],
    init: init, update: update, draw: draw
  });
})();
