/* Trilobite Trek: run through nearly 300 million years of sea floor, from the Cambrian to the
   Permian extinction. Jump, or curl up like a real trilobite. */
(function () {
  var A = Arcade, FLOOR = 300, GRAV = 2000;
  var STAGES = [
    { at: 0, n: "CAMBRIAN", ma: 505, a: "#0d5a73", b: "#06222f", s: "#c9b48a", r: "#d16a3e", foe: "anomalocaris", d: "" },
    { at: 500, n: "ORDOVICIAN", ma: 450, a: "#0f6d6a", b: "#07282c", s: "#bcae92", r: "#c94f7c", foe: "orthocone", d: "Giant nautiloids rule the shallow seas" },
    { at: 1200, n: "SILURIAN", ma: 430, a: "#1c5c8c", b: "#0a1d38", s: "#b7b39c", r: "#e0a23c", foe: "eurypterid", d: "Sea scorpions, some longer than a person" },
    { at: 2100, n: "DEVONIAN", ma: 375, a: "#274a86", b: "#0d1230", s: "#a99c88", r: "#b46bd0", foe: "dunkleosteus", d: "The age of fishes, and some have armor" },
    { at: 3200, n: "CARBONIFEROUS", ma: 330, a: "#1f6b4f", b: "#0a2620", s: "#b8a878", r: "#4fae7a", foe: "shark", d: "Sharks everywhere. Trilobites are getting rare" },
    { at: 4600, n: "PERMIAN", ma: 275, a: "#7a3a2c", b: "#240c14", s: "#a8806a", r: "#8d4a3a", foe: "helicoprion", d: "The seas are warming. Watch for the buzz-saw jaw" },
    { at: 6200, n: "THE GREAT DYING", ma: 252, a: "#7d1f16", b: "#160508", s: "#6d5148", r: "#4a2a26", foe: "helicoprion", d: "The last trilobites vanished here. You didn't" }
  ];
  var p, obs, shells, bubbles, speed, dist, nextObs, plants, molts, stage, streak, pal, gap;
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function rgb(c) { return "rgb(" + c.map(Math.round).join(",") + ")"; }

  function init(g) {
    p = { x: 90, y: FLOOR - 26, w: 40, h: 26, vy: 0, ground: true, curl: false, legs: 0 };
    obs = []; shells = []; bubbles = []; speed = 260; dist = 0; nextObs = 1.2; gap = 1.2; molts = []; stage = 0; streak = 0;
    p.jumps = 0; p.shell = false; p.safe = 0; p.rolled = 0; pal = ["a", "b", "s"].map(function (k) { return hex(STAGES[0][k]); });
    plants = [];
    for (var i = 0; i < 12; i++) plants.push({ x: i * 60 + A.rand(0, 40), h: A.rand(30, 80), kind: A.irand(0, 1) });
  }

  function spawn() {
    var r = Math.random(), lvl = Math.min(1, dist / 6000);
    if (r >= 0.62 && r < 0.88 && gap < 1) r = 0.3; // a fast predator right behind a reef can't be dodged
    if (r < 0.45) obs.push({ kind: "sponge", x: 660, y: FLOOR - 34, w: 26, h: 34 });
    else if (r < 0.62) obs.push({ kind: "sponge", x: 660, y: FLOOR - 50, w: 30, h: 50 });
    else if (r < 0.88) {
      // a big predator swims at head height: curl up (↓) to let it pass over
      obs.push({ kind: "hunter", x: 680, y: FLOOR - 48, w: 70, h: 30, wob: Math.random() * 6, foe: STAGES[stage].foe });
    } else {
      obs.push({ kind: "sponge", x: 660, y: FLOOR - 34, w: 26, h: 34 });
      obs.push({ kind: "sponge", x: 660 + 34 + lvl * 20, y: FLOOR - 34, w: 26, h: 34 });
    }
    if (Math.random() < 0.6) {
      var sx = 700 + A.rand(0, 120), sy = FLOOR - A.rand(70, 120), n = Math.random() < 0.3 ? 4 : 1;
      for (var i = 0; i < n; i++) shells.push({ x: sx + i * 30, y: sy - (n > 1 ? Math.sin(i / 3 * Math.PI) * 26 : 0), w: 18, h: 16, got: false });
    } else if (!p.shell && dist > 250 && Math.random() < 0.22) shells.push({ x: 760, y: FLOOR - 105, w: 26, h: 20, got: false, molt: true });
  }

  function update(g, dt) {
    speed = 260 + Math.min(320, dist / 22);
    dist += speed * dt / 10;
    var jump = g.pressed(" ", "ArrowUp", "w") || g.taps.some(function (t) { return t.y < g.H * 0.7 || t.x > g.W * 0.5; });
    var curl = g.down("ArrowDown", "s") || (g.pointer.down && g.pointer.y >= g.H * 0.7 && g.pointer.x <= g.W * 0.5);
    if (stage + 1 < STAGES.length && dist >= STAGES[stage + 1].at) {
      stage++; var S = STAGES[stage]; bonus += 100 * stage;
      g.banner(S.n + " · " + S.ma + " MILLION YEARS AGO", S.d, stage === 6 ? "#ff5d2e" : "#7ff0c0"); g.heat(stage / 5);
      if (stage === 3) g.badge("devonian");
      if (stage === 6) { g.badge("survivor"); g.shake = 16; g.flash("#ff5d2e", 0.6); bonus += 1000; }
      [392, 523, 659].forEach(function (n, i) { setTimeout(function () { g.beep(n, 0.14, "triangle", 0.05); }, i * 90); });
    }
    [["a", 0], ["b", 1], ["s", 2]].forEach(function (k) { var to = hex(STAGES[stage][k[0]]); for (var z = 0; z < 3; z++) pal[k[1]][z] += (to[z] - pal[k[1]][z]) * dt * 1.2; });
    p.safe -= dt; if (p.ground) p.jumps = 0;
    if (jump && p.jumps < 2) {
      if (!p.ground && p.jumps === 0) p.jumps = 1;
      p.jumps++; p.vy = p.jumps === 2 ? -620 : -760; p.ground = false; g.beep(p.jumps === 2 ? 560 : 420, 0.1, "square", 0.035, p.jumps === 2 ? 1100 : 780);
      if (p.jumps === 2) { g.burst(p.x + 20, p.y + 24, { c: "#c8f0ff", n: 12, dir: Math.PI / 2, spd: 160, g: -120 }); g.ring(p.x + 20, p.y + 24, "#c8f0ff", 34); }
    }
    var holding = g.down(" ", "ArrowUp", "w") || (g.pointer.down && !curl);
    p.vy += GRAV * (p.vy < 0 && holding ? 0.55 : 1) * dt;
    if (curl && !p.ground) p.vy += 2400 * dt; // fast-fall
    p.y += p.vy * dt;
    if (p.y >= FLOOR - p.h) {
      if (!p.ground) g.burst(p.x + 20, FLOOR, { c: rgb(pal[2]), n: 7, spd: 110, dir: -Math.PI / 2, spread: 1.2, glow: false, life: 0.4 });
      p.y = FLOOR - p.h; p.vy = 0; p.ground = true; }
    if (curl && !p.curl) g.beep(200, 0.05, "triangle", 0.03);
    p.curl = curl;
    var box = p.curl ? { x: p.x + 9, y: p.y + p.h - 12, w: 22, h: 12 } : { x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 };
    p.legs += dt * speed / 12;
    nextObs -= dt;
    if (nextObs <= 0) { spawn(); nextObs = gap = Math.max(0.7, A.rand(0.8, 1.6) * Math.max(0.6, 1 - dist / 12000)); }
    obs.forEach(function (o) {
      o.x -= (o.kind === "hunter" ? speed * 1.25 : speed) * dt;
      if (o.kind === "hunter") o.y = FLOOR - 48 + Math.sin(g.t * 5 + o.wob) * 3;
      var hb = o.kind === "hunter" ? { x: o.x + 6, y: o.y + 4, w: o.w - 12, h: o.h - 4 } : { x: o.x + 3, y: o.y + 4, w: o.w - 6, h: o.h - 4 };
      if (o.kind === "hunter" && p.curl && !o.passed && o.x < p.x + 20 && p.ground) {
        o.passed = true; p.rolled++; bonus += 30; g.pop("ROLLED! +30", p.x + 30, p.y - 26, "#ffd34d", 10); g.beep(700, 0.09, "square", 0.04, 1100);
        if (p.rolled === 5) g.badge("roller");
      }
      if (p.safe <= 0 && p.shell && A.hit(box, hb)) {
        // Shed the old exoskeleton and leave the attacker with an empty shell.
        p.shell = false; p.safe = 1.4; o.x = -200; molts.push({ x: p.x, y: p.y, vx: -160, vy: -380, r: 0 });
        g.shake = 8; g.freeze = 0.08; g.pop("MOLTED!", p.x + 30, p.y - 30, "#ffd9a8", 13); g.ring(p.x + 20, p.y + 13, "#ffd9a8", 80); g.badge("molt");
        g.burst(p.x + 20, p.y + 13, { c: ["#ffd9a8", "#c48a5c"], n: 26 }); g.beep(300, 0.3, "triangle", 0.06, 900); return;
      }
      if (p.safe <= 0 && A.hit(box, hb)) { g.shake = 10; g.burst(p.x + 20, p.y + 13, { c: ["#c48a5c", "#6e4426"], n: 30, glow: false }); g.end(o.kind === "hunter" ? "Snapped up by a predator after " + Math.round(dist) + " m. Curl up (↓) when one swims at you." : "You hit a reef after " + Math.round(dist) + " m."); }
    });
    obs = obs.filter(function (o) { return o.x > -100; });
    shells.forEach(function (s) {
      s.x -= speed * dt;
      if (s.x < p.x - 40 && !s.got && !s.molt) { streak = 0; s.got = true; }
      if (s.got || !A.hit(box, s)) return;
      s.got = true;
      if (s.molt) { p.shell = true; g.pop("SPARE SHELL", s.x, s.y - 10, "#ffd9a8", 11); g.ring(s.x + 12, s.y + 10, "#ffd9a8", 60); g.beep(500, 0.25, "triangle", 0.05, 1200); return; }
      streak++; var m = Math.min(5, 1 + Math.floor(streak / 4)); bonus += 25 * m;
      g.pop("+" + 25 * m, s.x + 9, s.y - 6, "#f4d9b0", 8 + m); g.burst(s.x + 9, s.y + 8, { c: ["#f4d9b0", "#fff"], n: 8, g: 0 });
      g.beep(1100 + m * 120, 0.08, "triangle", 0.05, 1600 + m * 150); if (streak === 12) g.badge("shells");
    });
    shells = shells.filter(function (s) { return s.x > -30 && !s.got; });
    plants.forEach(function (pl) { pl.x -= speed * 0.45 * dt; if (pl.x < -40) { pl.x += 720; pl.h = A.rand(30, 80); } });
    molts.forEach(function (q) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r -= 5 * dt; });
    molts = molts.filter(function (q) { return q.y < g.H + 40; });
    if (Math.random() < dt * 3) bubbles.push({ x: A.rand(0, g.W), y: g.H, r: A.rand(1.5, 4) });
    bubbles.forEach(function (b) { b.y -= 40 * dt; b.x += Math.sin(b.y / 20) * 0.3; });
    bubbles = bubbles.filter(function (b) { return b.y > -10; });
    g.score = Math.round(dist) + bonus;
    g.hud = STAGES[stage].n.toLowerCase() + " · " + Math.round(dist) + " m · Shells ×" + Math.min(5, 1 + Math.floor(streak / 4)) + (p.shell ? " · spare shell ready" : "");
  }
  var bonus = 0;
  var _init = init;
  init = function (g) { bonus = 0; _init(g); };

  function drawTrilo(ctx, x, y, legs, curl, empty) {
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
    ctx.fillStyle = empty ? "#e8c79a" : "#a06a44";
    ctx.beginPath(); ctx.ellipse(x + 20, y + 13, 20, 11, 0, Math.PI, 0); ctx.lineTo(x + 40, y + 20); ctx.lineTo(x, y + 20); ctx.fill();
    ctx.fillStyle = empty ? "#ffe6c4" : "#c48a5c"; ctx.beginPath(); ctx.ellipse(x + 32, y + 12, 9, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#6e4426"; ctx.lineWidth = 1.5;
    for (var s = 0; s < 4; s++) { ctx.beginPath(); ctx.moveTo(x + 6 + s * 5, y + 5); ctx.lineTo(x + 6 + s * 5, y + 20); ctx.stroke(); }
    ctx.fillStyle = "#1a1a1a"; ctx.fillRect(x + 34, y + 7, 3, 3);
    ctx.strokeStyle = "#a06a44"; ctx.beginPath(); ctx.moveTo(x + 2, y + 16); ctx.lineTo(x - 8, y + 22); ctx.stroke();
  }

  // Predators face left and fit a 70 x 30 box at x, y. t animates them.
  function drawFoe(ctx, kind, x, y, t) {
    var f, chomp = Math.abs(Math.sin(t * 7)) * 5;
    function eye(ex, ey) { ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(ex, ey, 3, 0, 7); ctx.fill(); ctx.fillStyle = "#111"; ctx.fillRect(ex - 2, ey - 1, 2, 2); }
    if (kind === "orthocone") {
      var g1 = ctx.createLinearGradient(x + 20, 0, x + 92, 0); g1.addColorStop(0, "#f0d2a0"); g1.addColorStop(1, "#a0522d"); ctx.fillStyle = g1;
      ctx.beginPath(); ctx.moveTo(x + 20, y + 2); ctx.lineTo(x + 92, y + 13); ctx.lineTo(x + 20, y + 26); ctx.fill();
      ctx.strokeStyle = "rgba(90,40,20,.6)"; ctx.lineWidth = 2; for (f = 0; f < 6; f++) { ctx.beginPath(); ctx.moveTo(x + 28 + f * 9, y + 4 + f * 1.3); ctx.lineTo(x + 28 + f * 9, y + 24 - f * 1.5); ctx.stroke(); }
      ctx.fillStyle = "#d9798f"; ctx.beginPath(); ctx.ellipse(x + 18, y + 14, 9, 11, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "#d9798f"; ctx.lineWidth = 3; for (f = 0; f < 5; f++) { ctx.beginPath(); ctx.moveTo(x + 12, y + 8 + f * 3); ctx.quadraticCurveTo(x, y + 6 + f * 4, x - 8, y + 6 + f * 5 + Math.sin(t * 9 + f) * 4); ctx.stroke(); }
      eye(x + 18, y + 9);
    } else if (kind === "eurypterid") {
      ctx.fillStyle = "#4f7a52"; ctx.beginPath(); ctx.ellipse(x + 20, y + 14, 14, 11, 0, 0, 7); ctx.fill();
      for (f = 0; f < 7; f++) { ctx.fillStyle = f % 2 ? "#4f7a52" : "#659a68"; ctx.beginPath(); ctx.ellipse(x + 32 + f * 6, y + 14 + Math.sin(t * 6 + f * 0.7) * 2, 5, 10 - f * 1.1, 0, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(x + 72, y + 10); ctx.lineTo(x + 88, y + 14); ctx.lineTo(x + 72, y + 18); ctx.fill();
      ctx.strokeStyle = "#86c48a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 10, y + 12); ctx.lineTo(x - 4, y + 6); ctx.lineTo(x - 12, y + 12 + chomp / 2); ctx.moveTo(x + 10, y + 18); ctx.lineTo(x - 4, y + 24); ctx.lineTo(x - 12, y + 18 - chomp / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 26, y + 20); ctx.lineTo(x + 34 + Math.sin(t * 8) * 6, y + 31); ctx.stroke(); eye(x + 14, y + 9);
    } else if (kind === "dunkleosteus") {
      ctx.fillStyle = "#6c7f93"; ctx.beginPath(); ctx.moveTo(x + 40, y); ctx.quadraticCurveTo(x + 76, y + 6, x + 88, y + 12 + Math.sin(t * 8) * 4); ctx.lineTo(x + 94, y + 1); ctx.lineTo(x + 92, y + 25); ctx.lineTo(x + 84, y + 17); ctx.quadraticCurveTo(x + 66, y + 26, x + 40, y + 28); ctx.fill();
      ctx.fillStyle = "#a08a6a"; ctx.beginPath(); ctx.moveTo(x + 46, y - 3); ctx.quadraticCurveTo(x + 6, y - 8, x, y + 13); ctx.lineTo(x + 20, y + 14); ctx.lineTo(x + 46, y + 14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 46, y + 14); ctx.lineTo(x + 20, y + 15 + chomp); ctx.lineTo(x + 4, y + 18 + chomp); ctx.quadraticCurveTo(x + 14, y + 32, x + 46, y + 30); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x + 1, y + 13); ctx.lineTo(x + 6, y + 21); ctx.lineTo(x + 11, y + 13); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 6, y + 19 + chomp); ctx.lineTo(x + 11, y + 12 + chomp); ctx.lineTo(x + 16, y + 18 + chomp); ctx.fill();
      ctx.strokeStyle = "rgba(50,35,20,.6)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 28, y - 4); ctx.lineTo(x + 26, y + 13); ctx.stroke(); eye(x + 15, y + 5);
    } else if (kind === "shark" || kind === "helicoprion") {
      var saw = kind === "helicoprion";
      ctx.fillStyle = saw ? "#8a6a78" : "#5f8f94"; ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.quadraticCurveTo(x + 30, y - 4, x + 76, y + 13 + Math.sin(t * 9) * 3); ctx.lineTo(x + 92, y + 1); ctx.lineTo(x + 86, y + 14); ctx.lineTo(x + 92, y + 27); ctx.lineTo(x + 76, y + 17); ctx.quadraticCurveTo(x + 34, y + 30, x + 6, y + 19); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 34, y + 20); ctx.lineTo(x + 46, y + 32); ctx.lineTo(x + 50, y + 19); ctx.fill();
      if (saw) {
        ctx.beginPath(); ctx.moveTo(x + 36, y + 4); ctx.lineTo(x + 50, y - 9); ctx.lineTo(x + 54, y + 6); ctx.fill();
        ctx.save(); ctx.translate(x + 9, y + 20); ctx.rotate(-t * 8); ctx.fillStyle = "#fff"; for (f = 0; f < 9; f++) { ctx.rotate(0.698); ctx.beginPath(); ctx.moveTo(-3, -5); ctx.lineTo(0, -11); ctx.lineTo(3, -5); ctx.fill(); }
        ctx.fillStyle = "#c9b2a6"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); ctx.restore();
      } else { ctx.fillRect(x + 34, y - 8, 8, 12); ctx.fillStyle = "#c7e3e0"; ctx.beginPath(); ctx.ellipse(x + 38, y - 9, 13, 4, 0, 0, 7); ctx.fill(); }
      eye(x + 15, y + 8);
    } else {
      ctx.fillStyle = "#6b2d5c";
      ctx.beginPath(); ctx.ellipse(x + 38, y + 14, 32, 11, 0, 0, 7); ctx.fill();
      for (f = 0; f < 6; f++) { ctx.fillStyle = "#8e3d7a"; ctx.beginPath(); ctx.ellipse(x + 16 + f * 9, y + 14 + Math.sin(t * 10 + f) * 3, 5, 9, 0.4, 0, 7); ctx.fill(); }
      ctx.strokeStyle = "#ffb627"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 6, y + 12); ctx.quadraticCurveTo(x - 6, y + 22, x + 4, y + 28); ctx.moveTo(x + 6, y + 16); ctx.quadraticCurveTo(x - 2, y + 26, x + 10, y + 30); ctx.stroke();
      eye(x + 15, y + 8);
    }
  }

  function draw(g, ctx) {
    var S = STAGES[stage], i;
    var sea = ctx.createLinearGradient(0, 0, 0, g.H);
    sea.addColorStop(0, rgb(pal[0])); sea.addColorStop(1, rgb(pal[1]));
    ctx.fillStyle = sea; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // far reef hills
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.moveTo(0, FLOOR);
    for (i = 0; i <= g.W; i += 16) { var hx = i + dist * 1.6; ctx.lineTo(i, FLOOR - 60 - Math.sin(hx / 90) * 26 - Math.sin(hx / 37) * 12); }
    ctx.lineTo(g.W, FLOOR); ctx.fill();
    if (stage === 6) for (i = 0; i < 24; i++) { // ash and embers from the Siberian Traps
      ctx.fillStyle = i % 3 ? "rgba(255,140,60,.6)" : "rgba(200,190,190,.4)";
      ctx.fillRect(((A.hash(i, 1) * 700 - g.t * 60) % 700 + 700) % 700, (A.hash(i, 2) * 300 + g.t * (20 + i)) % 300, 3, 3);
    }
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
    ctx.fillStyle = rgb(pal[2]); ctx.fillRect(0, FLOOR, g.W, g.H - FLOOR);
    ctx.fillStyle = "rgba(60,40,20,.25)";
    for (i = 0; i < 30; i++) { var sx = ((A.hash(i, 2) * 700 - dist * 10) % 700 + 700) % 700 - 30; ctx.fillRect(sx, FLOOR + 6 + A.hash(i, 5) * 50, 6, 3); }
    shells.forEach(function (s) {
      if (s.got) return;
      if (s.molt) { ctx.fillStyle = "rgba(255,217,168,.25)"; ctx.beginPath(); ctx.arc(s.x + 13, s.y + 10, 24 + Math.sin(g.t * 6) * 2, 0, 7); ctx.fill(); ctx.save(); ctx.translate(s.x - 4, s.y - 2); ctx.scale(0.8, 0.8); drawTrilo(ctx, 0, 0, 0, false, true); ctx.restore(); return; }
      ctx.fillStyle = "#f4d9b0"; ctx.beginPath(); ctx.moveTo(s.x + 9, s.y); ctx.lineTo(s.x + 18, s.y + 14); ctx.lineTo(s.x, s.y + 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#c79a64"; ctx.beginPath(); ctx.moveTo(s.x + 9, s.y + 2); ctx.lineTo(s.x + 5, s.y + 14); ctx.moveTo(s.x + 9, s.y + 2); ctx.lineTo(s.x + 13, s.y + 14); ctx.stroke();
    });
    obs.forEach(function (o) {
      if (o.kind === "sponge") {
        ctx.fillStyle = S.r; ctx.fillRect(o.x, o.y + 6, o.w, o.h - 6); ctx.fillRect(o.x - 3, o.y, o.w + 6, 8);
        ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(o.x - 3, o.y, o.w + 6, 4); ctx.fillRect(o.x, o.y + 8, 4, o.h - 8);
        ctx.fillStyle = "rgba(0,0,0,.4)"; for (var d = 0; d < o.h / 10; d++) ctx.fillRect(o.x + 6 + (d % 2) * 8, o.y + 12 + d * 9, 4, 4);
      } else drawFoe(ctx, o.foe, o.x, o.y, g.t);
    });
    molts.forEach(function (q) { ctx.save(); ctx.globalAlpha = 0.7; ctx.translate(q.x + 20, q.y + 13); ctx.rotate(q.r); drawTrilo(ctx, -20, -13, 0, false, true); ctx.restore(); });
    if (p.shell) { ctx.strokeStyle = "rgba(255,217,168,.75)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x + 20, p.y + 14, 29 + Math.sin(g.t * 6), 20, 0, 0, 7); ctx.stroke(); }
    if (p.safe <= 0 || Math.floor(g.t * 14) % 2) drawTrilo(ctx, p.x, p.curl ? p.y + p.h - 21 : p.y, p.legs, p.curl);
    ctx.fillStyle = "rgba(200,240,255,.5)";
    bubbles.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); });
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, g.H - 22, g.W, 22);
    ctx.fillStyle = "#fff"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(S.n + " · " + S.ma + " MILLION YEARS AGO", g.W / 2, g.H - 11);
  }

  Arcade.run({
    id: "trilobite-trek", title: "Trilobite Trek", w: 640, h: 360, reserve: 260,
    how: "Outrun 250 million years. Jump reefs with Space or ↑, and press again in the air to double jump. When a predator swims at you, curl into a ball with ↓, the way real trilobites did. On a phone, use the JUMP and CURL buttons.",
    music: { bpm: 132, root: 43, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 4], bass: "0.0.4.0.0.0.4.6.", lead: "0.2.4...6.4.2...4.2.0...2......." },
    badges: [
      { id: "roller", n: "Roly-poly", d: "Curl under five predators in one run." },
      { id: "molt", n: "Molting season", d: "Escape a hit by shedding your shell." },
      { id: "shells", n: "Shell collector", d: "Grab 12 shells without missing one." },
      { id: "devonian", n: "Age of fishes", d: "Reach the Devonian." },
      { id: "survivor", n: "Great survivor", d: "Outlive the Permian extinction." }
    ],
    init: init, update: update, draw: draw
  });
})();
