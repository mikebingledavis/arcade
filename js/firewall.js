/* Firewall: zap malicious packets before they reach the pipeline SCADA server; let good traffic through. */
(function () {
  var A = Arcade, LANES = 3, LW = 400 / 3, GATE = 470;
  var BAD = ["SQLi", "PHISH", "RANSOM", "RDP BRUTE", "MODBUS SPOOF", "WORM", "BOTNET", "XSS", "DNS TUNNEL"];
  var GOOD = ["HTTPS", "DNS", "SCADA POLL", "NTP", "EMAIL", "VPN", "PATCH", "BACKUP", "HMI READ"];
  var pk, shields, combo, spawnT, speed, fx, msgs, zapped;

  function init(g) {
    pk = []; shields = 3; combo = 0; spawnT = 0.6; speed = 70; fx = []; msgs = []; zapped = 0;
  }
  function spawn() {
    var bad = Math.random() < 0.55;
    var poly = bad && speed > 110 && Math.random() < 0.25;
    var lane = A.irand(0, LANES - 1);
    if (pk.some(function (q) { return q.lane === lane && q.y < 30; })) lane = (lane + 1) % LANES;
    pk.push({ lane: lane, y: -40, bad: bad, poly: poly, label: bad ? A.pick(BAD) : A.pick(GOOD), v: speed * A.rand(0.85, 1.2) });
  }
  function zap(g, q) {
    q.dead = true;
    for (var i = 0; i < 14; i++) fx.push({ x: q.lane * LW + LW / 2, y: q.y + 18, vx: A.rand(-160, 160), vy: A.rand(-160, 160), t: 0.5, c: q.bad ? "#29e0ff" : "#ff3d81" });
    if (q.bad) {
      combo++; zapped++;
      var pts = 10 * Math.min(5, 1 + Math.floor(combo / 5));
      g.score += pts;
      msgs.push({ x: q.lane * LW + LW / 2, y: q.y, s: "+" + pts, c: "#29e0ff", t: 0.7 });
      g.beep(900, 0.07, "square", 0.04, 300);
    } else {
      combo = 0; shields -= 1; g.shake = 6;
      msgs.push({ x: q.lane * LW + LW / 2, y: q.y, s: "Blocked good traffic!", c: "#ff3d81", t: 1.1 });
      g.beep(120, 0.3, "sawtooth", 0.05, 60);
    }
  }
  function zapLane(g, lane) {
    var target = null;
    pk.forEach(function (q) { if (!q.dead && q.lane === lane && q.y > -30 && (!target || q.y > target.y)) target = q; });
    if (target) zap(g, target);
    else fx.push({ x: lane * LW + LW / 2, y: GATE, vx: 0, vy: 0, t: 0.15, c: "#555", ring: true });
  }
  function isBad(q, t) { return q.poly ? Math.floor(t * 3 + q.y / 60) % 2 === 0 : q.bad; }

  function update(g, dt) {
    speed = 70 + Math.min(150, g.t * 2.4);
    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = Math.max(0.34, 1.05 - g.t * 0.012) * A.rand(0.7, 1.2); }
    if (g.pressed("ArrowLeft", "a", "1")) zapLane(g, 0);
    if (g.pressed("ArrowDown", "s", "2", "ArrowUp", "w")) zapLane(g, 1);
    if (g.pressed("ArrowRight", "d", "3")) zapLane(g, 2);
    g.taps.forEach(function (t) {
      var lane = A.clamp(Math.floor(t.x / LW), 0, 2), best = null, bd = 1e9;
      pk.forEach(function (q) { if (!q.dead && q.lane === lane) { var d = Math.abs(q.y + 18 - t.y); if (d < bd) { bd = d; best = q; } } });
      if (best && bd < 70) zap(g, best); else zapLane(g, lane);
    });
    pk.forEach(function (q) {
      if (q.dead) return;
      q.y += q.v * dt;
      if (q.y > GATE + 40) {
        q.dead = true;
        if (q.bad) {
          shields -= 1; combo = 0; g.shake = 10;
          msgs.push({ x: q.lane * LW + LW / 2, y: GATE, s: q.label + " got through!", c: "#ff3d81", t: 1.2 });
          g.beep(70, 0.4, "sawtooth", 0.06, 40);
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
    g.hud = "Shields " + Math.max(0, shields) + " · Combo x" + Math.min(5, 1 + Math.floor(combo / 5)) + " · Threats stopped " + zapped;
    if (shields <= 0) g.end("The network went down after " + Math.round(g.t) + " seconds. You stopped " + zapped + " attacks.");
  }

  function draw(g, ctx) {
    ctx.fillStyle = "#050a10"; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // grid
    ctx.strokeStyle = "rgba(41,224,255,.07)"; ctx.lineWidth = 1;
    var off = (g.t * 40) % 24;
    for (var y = -24 + off; y < g.H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(g.W, y); ctx.stroke(); }
    for (var i = 1; i < LANES; i++) { ctx.strokeStyle = "rgba(41,224,255,.25)"; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(i * LW, 0); ctx.lineTo(i * LW, GATE + 50); ctx.stroke(); ctx.setLineDash([]); }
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
    // packets
    pk.forEach(function (q) {
      var bad = isBad(q, g.t), x = q.lane * LW + 10, w = LW - 20;
      ctx.fillStyle = bad ? "rgba(255,61,129,.18)" : "rgba(107,255,143,.15)"; ctx.fillRect(x - 3, q.y - 3, w + 6, 42);
      ctx.fillStyle = "#0b0f16"; ctx.fillRect(x, q.y, w, 36);
      ctx.strokeStyle = bad ? "#ff3d81" : "#6bff8f"; ctx.lineWidth = 2; ctx.strokeRect(x, q.y, w, 36);
      ctx.fillStyle = bad ? "#ff3d81" : "#6bff8f"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textBaseline = "middle";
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
    how: "Guard a Wyoming pipeline's control network. Zap red attacks before they reach the firewall: tap them, or press ← ↓ → (A S D) for each lane. Let green traffic through. Blocking good traffic or letting an attack in costs a shield. Watch for packets that flicker.",
    init: init, update: update, draw: draw
  });
})();
