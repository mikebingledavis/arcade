/* Trilobite Trek: an endless run across the Cambrian sea floor. Jump, or curl up like a real trilobite. */
(function () {
  var A = Arcade, FLOOR = 300, GRAV = 2000;
  var p, obs, shells, bubbles, speed, dist, nextObs, plants, curlT;

  function init(g) {
    p = { x: 90, y: FLOOR - 26, w: 40, h: 26, vy: 0, ground: true, curl: false, legs: 0 };
    obs = []; shells = []; bubbles = []; speed = 260; dist = 0; nextObs = 1.2; curlT = 0;
    plants = [];
    for (var i = 0; i < 12; i++) plants.push({ x: i * 60 + A.rand(0, 40), h: A.rand(30, 80), kind: A.irand(0, 1) });
  }

  function spawn() {
    var r = Math.random(), lvl = Math.min(1, dist / 6000);
    if (r < 0.45) obs.push({ kind: "sponge", x: 660, y: FLOOR - 34, w: 26, h: 34 });
    else if (r < 0.62) obs.push({ kind: "sponge", x: 660, y: FLOOR - 50, w: 30, h: 50 });
    else if (r < 0.88) {
      // a big predator swims at head height: curl up (↓) to let it pass over
      obs.push({ kind: "hunter", x: 680, y: FLOOR - 48, w: 70, h: 30, wob: Math.random() * 6 });
    } else {
      obs.push({ kind: "sponge", x: 660, y: FLOOR - 34, w: 26, h: 34 });
      obs.push({ kind: "sponge", x: 660 + 34 + lvl * 20, y: FLOOR - 34, w: 26, h: 34 });
    }
    if (Math.random() < 0.5) shells.push({ x: 700 + A.rand(0, 120), y: FLOOR - A.rand(70, 130), w: 18, h: 16, got: false });
  }

  function update(g, dt) {
    speed = 260 + Math.min(320, dist / 22);
    dist += speed * dt / 10;
    var jump = g.pressed(" ", "ArrowUp", "w") || g.taps.some(function (t) { return t.y < g.H * 0.7 || t.x > g.W * 0.5; });
    var curl = g.down("ArrowDown", "s") || (g.pointer.down && g.pointer.y >= g.H * 0.7 && g.pointer.x <= g.W * 0.5);
    if (jump && p.ground) { p.vy = -760; p.ground = false; g.beep(420, 0.1, "square", 0.035, 780); }
    var holding = g.down(" ", "ArrowUp", "w") || (g.pointer.down && !curl);
    p.vy += GRAV * (p.vy < 0 && holding ? 0.55 : 1) * dt;
    if (curl && !p.ground) p.vy += 2400 * dt; // fast-fall
    p.y += p.vy * dt;
    if (p.y >= FLOOR - p.h) { p.y = FLOOR - p.h; p.vy = 0; p.ground = true; }
    if (curl && !p.curl) g.beep(200, 0.05, "triangle", 0.03);
    p.curl = curl;
    var box = p.curl ? { x: p.x + 9, y: p.y + p.h - 12, w: 22, h: 12 } : { x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 };
    p.legs += dt * speed / 12;
    nextObs -= dt;
    if (nextObs <= 0) { spawn(); nextObs = A.rand(0.75, 1.5) * Math.max(0.6, 1 - dist / 12000); }
    obs.forEach(function (o) {
      o.x -= (o.kind === "hunter" ? speed * 1.25 : speed) * dt;
      if (o.kind === "hunter") o.y = FLOOR - 48 + Math.sin(g.t * 5 + o.wob) * 3;
      var hb = o.kind === "hunter" ? { x: o.x + 6, y: o.y + 4, w: o.w - 12, h: o.h - 4 } : { x: o.x + 3, y: o.y + 4, w: o.w - 6, h: o.h - 4 };
      if (A.hit(box, hb)) { g.shake = 8; g.end(o.kind === "hunter" ? "Snapped up by a predator after " + Math.round(dist) + " m. Curl up (↓) when one swims at you." : "You hit a sponge reef after " + Math.round(dist) + " m."); }
    });
    obs = obs.filter(function (o) { return o.x > -100; });
    shells.forEach(function (s) {
      s.x -= speed * dt;
      if (!s.got && A.hit(box, s)) { s.got = true; bonus += 25; g.beep(1100, 0.08, "triangle", 0.05, 1600); }
    });
    shells = shells.filter(function (s) { return s.x > -30 && !s.got; });
    plants.forEach(function (pl) { pl.x -= speed * 0.45 * dt; if (pl.x < -40) { pl.x += 720; pl.h = A.rand(30, 80); } });
    if (Math.random() < dt * 3) bubbles.push({ x: A.rand(0, g.W), y: g.H, r: A.rand(1.5, 4) });
    bubbles.forEach(function (b) { b.y -= 40 * dt; b.x += Math.sin(b.y / 20) * 0.3; });
    bubbles = bubbles.filter(function (b) { return b.y > -10; });
    g.score = Math.round(dist) + bonus;
    g.hud = "Distance " + Math.round(dist) + " m · Speed " + Math.round(speed / 26) + " knots";
  }
  var bonus = 0;
  var _init = init;
  init = function (g) { bonus = 0; _init(g); };

  function drawTrilo(ctx, x, y, legs, curl) {
    if (curl) {
      ctx.fillStyle = "#8a5a3a"; ctx.beginPath(); ctx.arc(x + 20, y + 10, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = "#5a3820"; ctx.lineWidth = 2;
      for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x + 20, y + 10, 4 + k * 3, -1, 2.2); ctx.stroke(); }
      return;
    }
    for (var i = 0; i < 6; i++) {
      ctx.strokeStyle = "#5a3820"; ctx.lineWidth = 2;
      var lx = x + 8 + i * 5, sw = Math.sin(legs + i) * 3;
      ctx.beginPath(); ctx.moveTo(lx, y + 20); ctx.lineTo(lx + sw, y + 26); ctx.stroke();
    }
    ctx.fillStyle = "#a06a44";
    ctx.beginPath(); ctx.ellipse(x + 20, y + 13, 20, 11, 0, Math.PI, 0); ctx.lineTo(x + 40, y + 20); ctx.lineTo(x, y + 20); ctx.fill();
    ctx.fillStyle = "#c48a5c"; ctx.beginPath(); ctx.ellipse(x + 32, y + 12, 9, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#6e4426"; ctx.lineWidth = 1.5;
    for (var s = 0; s < 4; s++) { ctx.beginPath(); ctx.moveTo(x + 6 + s * 5, y + 5); ctx.lineTo(x + 6 + s * 5, y + 20); ctx.stroke(); }
    ctx.fillStyle = "#1a1a1a"; ctx.fillRect(x + 34, y + 7, 3, 3);
    ctx.strokeStyle = "#a06a44"; ctx.beginPath(); ctx.moveTo(x + 2, y + 16); ctx.lineTo(x - 8, y + 22); ctx.stroke();
  }

  function draw(g, ctx) {
    var sea = ctx.createLinearGradient(0, 0, 0, g.H);
    sea.addColorStop(0, "#0d5a73"); sea.addColorStop(1, "#06222f");
    ctx.fillStyle = sea; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // light rays
    ctx.fillStyle = "rgba(255,255,255,.04)";
    for (var r = 0; r < 4; r++) { var rx = ((r * 190 - g.t * 12) % 760 + 760) % 760 - 60; ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 60, 0); ctx.lineTo(rx + 160, FLOOR); ctx.lineTo(rx + 120, FLOOR); ctx.fill(); }
    plants.forEach(function (pl) {
      if (pl.kind) { // crinoid
        ctx.strokeStyle = "#3d7f6d"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pl.x, FLOOR); ctx.lineTo(pl.x + Math.sin(g.t + pl.x) * 4, FLOOR - pl.h); ctx.stroke();
        ctx.strokeStyle = "#7fd1a8"; ctx.lineWidth = 2;
        for (var a = -2; a <= 2; a++) { ctx.beginPath(); ctx.moveTo(pl.x + Math.sin(g.t + pl.x) * 4, FLOOR - pl.h); ctx.lineTo(pl.x + a * 7 + Math.sin(g.t + pl.x) * 6, FLOOR - pl.h - 16); ctx.stroke(); }
      } else {
        ctx.fillStyle = "#1f5e57"; ctx.fillRect(pl.x, FLOOR - pl.h * 0.5, 10, pl.h * 0.5);
      }
    });
    ctx.fillStyle = "#c9b48a"; ctx.fillRect(0, FLOOR, g.W, g.H - FLOOR);
    ctx.fillStyle = "#b09a70";
    for (var i = 0; i < 30; i++) { var sx = ((A.hash(i, 2) * 700 - dist * 10) % 700 + 700) % 700 - 30; ctx.fillRect(sx, FLOOR + 6 + A.hash(i, 5) * 50, 6, 3); }
    shells.forEach(function (s) {
      ctx.fillStyle = "#f4d9b0"; ctx.beginPath(); ctx.moveTo(s.x + 9, s.y); ctx.lineTo(s.x + 18, s.y + 14); ctx.lineTo(s.x, s.y + 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#c79a64"; ctx.beginPath(); ctx.moveTo(s.x + 9, s.y + 2); ctx.lineTo(s.x + 5, s.y + 14); ctx.moveTo(s.x + 9, s.y + 2); ctx.lineTo(s.x + 13, s.y + 14); ctx.stroke();
    });
    obs.forEach(function (o) {
      if (o.kind === "sponge") {
        ctx.fillStyle = "#d16a3e"; ctx.fillRect(o.x, o.y + 6, o.w, o.h - 6);
        ctx.fillStyle = "#e88a58"; ctx.fillRect(o.x - 3, o.y, o.w + 6, 8);
        ctx.fillStyle = "#7a2f18"; for (var d = 0; d < o.h / 10; d++) ctx.fillRect(o.x + 6 + (d % 2) * 8, o.y + 12 + d * 9, 4, 4);
      } else {
        var x = o.x, y = o.y;
        ctx.fillStyle = "#6b2d5c";
        ctx.beginPath(); ctx.ellipse(x + 38, y + 14, 32, 11, 0, 0, 7); ctx.fill();
        for (var f = 0; f < 6; f++) { ctx.fillStyle = "#8e3d7a"; ctx.beginPath(); ctx.ellipse(x + 16 + f * 9, y + 14 + Math.sin(g.t * 10 + f) * 3, 5, 9, 0.4, 0, 7); ctx.fill(); }
        ctx.strokeStyle = "#ffb627"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 6, y + 12); ctx.quadraticCurveTo(x - 6, y + 22, x + 4, y + 28); ctx.moveTo(x + 6, y + 16); ctx.quadraticCurveTo(x - 2, y + 26, x + 10, y + 30); ctx.stroke();
        ctx.fillStyle = "#ffe066"; ctx.fillRect(x + 14, y + 7, 4, 4);
      }
    });
    drawTrilo(ctx, p.x, p.curl ? p.y + p.h - 21 : p.y, p.legs, p.curl);
    ctx.fillStyle = "rgba(200,240,255,.5)";
    bubbles.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); });
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, g.H - 22, g.W, 22);
    ctx.fillStyle = "#fff"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("CAMBRIAN SEA FLOOR · 505 MILLION YEARS AGO", g.W / 2, g.H - 11);
  }

  Arcade.run({
    id: "trilobite-trek", title: "Trilobite Trek", w: 640, h: 360, reserve: 260,
    how: "Scuttle across the Cambrian sea floor. Jump sponge reefs with Space or ↑ (hold for a higher jump). When a predator swims at you, curl into a ball with ↓, the way real trilobites did. On a phone, use the JUMP and CURL buttons.",
    init: init, update: update, draw: draw
  });
})();
