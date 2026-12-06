/* Deep Time Pinball: an original geology pinball table.
   Light G-E-O, knock down R-O-C-K, and fire the volcano to advance through the eras. */
(function () {
  "use strict";
  var A = Arcade, CL = A.clamp, R = A.rand;
  var W = 480, H = 760, BR = 9, GRAV = 1150, PIX = '"Press Start 2P", monospace', MONO = '"IBM Plex Mono", Consolas, monospace';
  var ERAS = [
    { n: "PRECAMBRIAN", c: "#ff3d81", b1: "#2a0f24", b2: "#1a0a1c", f: "Stromatolites: mats of microbes building reefs 3.5 billion years ago." },
    { n: "PALEOZOIC", c: "#29e0ff", b1: "#0b2030", b2: "#0a121c", f: "Trilobites, the first forests, and the Madison Limestone seas over Wyoming." },
    { n: "MESOZOIC", c: "#6bff8f", b1: "#0f2a18", b2: "#0a1610", f: "Dinosaurs roam the Morrison floodplains. Wyoming fills with their bones." },
    { n: "CENOZOIC", c: "#ffb627", b1: "#2e200a", b2: "#1a1208", f: "The Rockies rise, Yellowstone ignites, and mammals take over." }
  ];

  var walls = [], bumpers, targets, lanes, saucer, flips, s, G;

  function seg(ax, ay, bx, by, o) {
    var w = { ax: ax, ay: ay, bx: bx, by: by, e: 0.45, kick: 0, oneWay: false };
    for (var k in o || {}) w[k] = o[k];
    walls.push(w); return w;
  }
  function build() {
    walls = [];
    var pts = [], i, N = 30;
    for (i = 0; i <= N; i++) { var a = Math.PI + Math.PI * i / N; pts.push([240 + 220 * Math.cos(a), 230 + 220 * Math.sin(a)]); }
    for (i = 0; i < N; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], { e: 0.3 });
    seg(20, 230, 20, 590);                  // left wall
    seg(20, 590, 150, 682);                 // left funnel to flipper
    seg(460, 230, 460, 760);                // shooter lane outer wall
    seg(420, 262, 420, 590);                // shooter lane inner wall
    seg(420, 590, 290, 682);                // right funnel
    seg(420, 262, 460, 262, { oneWay: true, e: 0.2 });    // gate: ball can't fall back into the lane
    seg(420, 722, 460, 722, { e: 0.15, plunger: true });  // plunger tip
    // slingshots
    seg(56, 520, 116, 622, { kick: 420, sling: 1, e: 0.6 });
    seg(56, 520, 56, 600); seg(56, 600, 116, 622);
    seg(364, 520, 304, 622, { kick: 420, sling: 1, e: 0.6 });
    seg(364, 520, 364, 600); seg(364, 600, 304, 622);
    // top lane guides
    [122, 177, 232, 287].forEach(function (x) { seg(x, 58, x, 100, { e: 0.4 }); });
    // upper-right outcrop guide
    seg(330, 130, 372, 170, { e: 0.5 });
    bumpers = [
      { x: 150, y: 210, r: 22, name: "QUARTZ", col: "#e9f3ff", flash: 0 },
      { x: 262, y: 196, r: 22, name: "GARNET", col: "#ff4a6e", flash: 0 },
      { x: 206, y: 292, r: 22, name: "AMETHYST", col: "#b47bff", flash: 0 }
    ];
    targets = [];
    "ROCK".split("").forEach(function (ch, k) { targets.push({ ch: ch, x: 26, y: 318 + k * 30, h: 22, up: true, flash: 0 }); });
    lanes = [{ ch: "G", x: 149.5 }, { ch: "E", x: 204.5 }, { ch: "O", x: 259.5 }].map(function (l) { l.y = 80; l.lit = false; l.inside = false; return l; });
    saucer = { x: 345, y: 352, r: 15, hold: 0, cool: 0 };
    flips = [
      { px: 150, py: 682, len: 60, dir: 1, a: 0.52, rest: 0.52, up: -0.48, w: 0 },
      { px: 290, py: 682, len: 60, dir: -1, a: 0.52, rest: 0.52, up: -0.48, w: 0 }
    ];
  }

  function newBall() {
    s.ball = { x: 440, y: 710, vx: 0, vy: 0 };
    s.inLane = true; s.charge = 0; s.saveT = 0; s.stillT = 0; s.drained = false;
  }
  function init(g) {
    G = g; build();
    s = { balls: 3, ballNo: 1, era: 0, loop: 0, mult: 1, bumps: 0, msg: null, lights: 0, volcanoLit: false, rocks: 0, erupts: 0 };
    newBall();
    g.hud = "Ball 1 of 3 · " + ERAS[0].n + " era · hold Space (or ▼) to pull the plunger";
  }
  function say(t, c) { s.msg = { t: t, c: c || ERAS[s.era].c, age: 0 }; }
  function era() { return ERAS[s.era]; }
  function pts(n) { G.score += n * s.mult * (1 + s.loop); }

  // ---------- physics ----------
  function flipTip(f) { var a = f.dir > 0 ? f.a : Math.PI - f.a; return { x: f.px + Math.cos(a) * f.len, y: f.py + Math.sin(a) * f.len }; }
  function collideSeg(b, ax, ay, bx, by, rad, e, vfx, vfy) {
    var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    var t = CL(((b.x - ax) * dx + (b.y - ay) * dy) / L2, 0, 1);
    var px = ax + dx * t, py = ay + dy * t, nx = b.x - px, ny = b.y - py, d = Math.sqrt(nx * nx + ny * ny);
    if (d >= BR + rad || d === 0) return null;
    nx /= d; ny /= d;
    b.x = px + nx * (BR + rad); b.y = py + ny * (BR + rad);
    var fx = vfx ? vfx(px, py) : null;
    var rvx = b.vx - (fx ? fx[0] : 0), rvy = b.vy - (fx ? fx[1] : 0), vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      rvx -= (1 + e) * vn * nx; rvy -= (1 + e) * vn * ny;
      b.vx = rvx + (fx ? fx[0] : 0); b.vy = rvy + (fx ? fx[1] : 0);
    }
    return { nx: nx, ny: ny, vn: vn, t: t };
  }

  function step(g, dt) {
    var b = s.ball, i;
    b.vy += GRAV * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    for (i = 0; i < walls.length; i++) {
      var w = walls[i];
      if (w.oneWay && (b.vy < 0 || b.y > w.ay + 2)) continue;
      var hit = collideSeg(b, w.ax, w.ay, w.bx, w.by, 1, w.e);
      if (hit && w.kick && hit.vn < -60) {
        b.vx += hit.nx * w.kick; b.vy += hit.ny * w.kick; pts(10); s.lights = 0.15;
        g.beep(520, 0.05, "square", 0.04);
      } else if (hit && hit.vn < -350) g.beep(160, 0.03, "triangle", 0.03);
    }
    for (i = 0; i < flips.length; i++) {
      var f = flips[i], tip = flipTip(f);
      var om = f.w * f.dir;
      collideSeg(b, f.px, f.py, tip.x, tip.y, 7, 0.25, function (px, py) { return [-om * (py - f.py), om * (px - f.px)]; });
    }
    for (i = 0; i < bumpers.length; i++) {
      var bu = bumpers[i], dx = b.x - bu.x, dy = b.y - bu.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < BR + bu.r) {
        var nx = dx / d, ny = dy / d;
        b.x = bu.x + nx * (BR + bu.r); b.y = bu.y + ny * (BR + bu.r);
        var vn = b.vx * nx + b.vy * ny;
        b.vx -= vn * nx; b.vy -= vn * ny;
        var out = Math.max(560, -vn * 0.9);
        b.vx += nx * out; b.vy += ny * out;
        bu.flash = 0.2; s.bumps++; pts(100);
        g.beep(300 + i * 140, 0.08, "square", 0.05, 120 + i * 60);
      }
    }
    for (i = 0; i < targets.length; i++) {
      var tg = targets[i];
      if (!tg.up) continue;
      var th = collideSeg(b, tg.x, tg.y, tg.x, tg.y + tg.h, 3, 0.5);
      if (th) {
        tg.up = false; tg.flash = 0.4; pts(500); g.beep(880, 0.07, "square", 0.05);
        if (targets.every(function (t) { return !t.up; })) {
          s.rocks++; pts(5000); s.volcanoLit = true;
          say("R-O-C-K! THE VOLCANO IS LIT", "#ff7a2f");
          [440, 660, 880].forEach(function (f2, k) { setTimeout(function () { g.beep(f2, 0.1, "square", 0.05); }, k * 80); });
          setTimeout(function () { targets.forEach(function (t) { t.up = true; }); }, 1500);
        }
      }
    }
    for (i = 0; i < lanes.length; i++) {
      var l = lanes[i], ins = Math.abs(b.x - l.x) < 18 && Math.abs(b.y - l.y) < 18;
      if (ins && !l.inside) {
        if (!l.lit) { l.lit = true; pts(250); g.beep(1047, 0.06, "triangle", 0.05); } else pts(50);
        if (lanes.every(function (q) { return q.lit; })) {
          lanes.forEach(function (q) { q.lit = false; });
          s.mult = Math.min(6, s.mult + 1); pts(1000);
          say("G-E-O! BONUS MULTIPLIER " + s.mult + "×");
          [784, 988, 1175, 1568].forEach(function (f2, k) { setTimeout(function () { g.beep(f2, 0.08, "square", 0.05); }, k * 70); });
        }
      }
      l.inside = ins;
    }
    // volcano saucer
    if (saucer.cool <= 0 && saucer.hold <= 0) {
      var sdx = b.x - saucer.x, sdy = b.y - saucer.y;
      if (sdx * sdx + sdy * sdy < 13 * 13) {
        saucer.hold = 1.3; b.vx = 0; b.vy = 0; b.x = saucer.x; b.y = saucer.y;
        if (s.volcanoLit) {
          s.volcanoLit = false; s.erupts++; pts(10000); g.shake = 10;
          s.era++; if (s.era >= ERAS.length) { s.era = 0; s.loop++; }
          say("ERUPTION! WELCOME TO THE " + era().n, era().c);
          g.beep(80, 0.8, "sawtooth", 0.08, 30);
          g.hud = "Ball " + s.ballNo + " of 3 · " + era().n + (s.loop ? " (round " + (s.loop + 1) + ")" : "") + " · " + era().f;
        } else { pts(1500); say("MAGMA CHAMBER · LIGHT R-O-C-K TO ERUPT", "#ff7a2f"); g.beep(200, 0.3, "triangle", 0.05, 90); }
      }
    }
  }

  function update(g, dt) {
    if (s.msg) s.msg.age += dt;
    s.lights = Math.max(0, s.lights - dt);
    bumpers.forEach(function (bu) { bu.flash = Math.max(0, bu.flash - dt); });
    targets.forEach(function (t) { t.flash = Math.max(0, t.flash - dt); });
    var pl = g.pointer.down && g.pointer.y > H * 0.45;
    var L = g.down("ArrowLeft", "z", "a") || (pl && g.pointer.x < W / 2);
    var Rr = g.down("ArrowRight", "/", "m", "l") || (pl && g.pointer.x >= W / 2 && !s.inLane);
    if (g.pressed("ArrowLeft", "z", "a") || g.pressed("ArrowRight", "/", "m", "l")) g.beep(140, 0.04, "square", 0.03, 90);
    [L, Rr].forEach(function (on, i) {
      var f = flips[i], target = on ? f.up : f.rest, prev = f.a, sp = on ? 26 : 14;
      if (f.a > target) f.a = Math.max(target, f.a - sp * dt); else f.a = Math.min(target, f.a + sp * dt);
      f.w = (f.a - prev) / dt;
    });

    // plunger
    var b = s.ball;
    s.inLane = b.x > 420 && b.y > 600;
    var pull = g.down(" ", "ArrowDown", "s") || (pl && g.pointer.x >= W / 2 && s.inLane);
    if (s.inLane && pull) s.charge = Math.min(1, s.charge + dt * 1.1);
    else if (s.charge > 0) {
      if (s.inLane && b.y > 690) {
        b.vy = -(1050 + 520 * s.charge); b.vx = 0;
        s.saveT = 8;
        g.beep(180, 0.2, "sawtooth", 0.05, 900);
      }
      s.charge = 0;
    }
    s.saveT = Math.max(0, s.saveT - dt);

    if (saucer.hold > 0) {
      saucer.hold -= dt;
      b.x = saucer.x; b.y = saucer.y; b.vx = 0; b.vy = 0;
      if (saucer.hold <= 0) { b.vx = -R(380, 520); b.vy = -R(420, 560); saucer.cool = 0.6; g.beep(330, 0.15, "square", 0.05, 660); }
    } else {
      saucer.cool -= dt;
      var n = 10, h = dt / n;
      for (var i = 0; i < n; i++) step(g, h);
      var sp2 = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp2 > 1900) { b.vx *= 1900 / sp2; b.vy *= 1900 / sp2; }
      if (!s.inLane && sp2 < 25) { s.stillT += dt; if (s.stillT > 3) { b.vy = -500; b.vx = R(-200, 200); s.stillT = 0; say("NUDGE!"); } } else s.stillT = 0;
    }

    if (b.y > H + 20 || b.x < -20 || b.x > W + 20) drain(g);
  }

  function drain(g) {
    if (s.saveT > 0) {
      say("BALL SAVED!", "#6bff8f"); newBall(); s.ball.vy = -1400; s.saveT = 0;
      g.beep(660, 0.1, "square", 0.05); return;
    }
    var bonus = s.bumps * 100 * s.mult * (1 + s.loop);
    g.score += bonus;
    s.balls--;
    g.beep(200, 0.5, "sawtooth", 0.06, 60);
    if (s.balls <= 0) {
      g.end("You reached the " + era().n + (s.loop ? " (round " + (s.loop + 1) + ")" : "") + " with " + s.erupts + " eruption" + (s.erupts === 1 ? "" : "s") + ". Final ball bonus: " + bonus.toLocaleString() + ".");
      return;
    }
    s.ballNo++; s.bumps = 0; s.mult = 1;
    say("BALL BONUS " + bonus.toLocaleString(), "#ffb627");
    g.hud = "Ball " + s.ballNo + " of 3 · " + era().n + " era · hold Space (or ▼) to launch";
    newBall();
  }

  // ---------- drawing ----------
  function txt(c, t, x, y, font, col, al) { c.font = font; c.fillStyle = col; c.textAlign = al || "center"; c.fillText(t, x, y); }
  function gem(c, x, y, r, col, lit) {
    c.save(); c.translate(x, y);
    c.shadowColor = col; c.shadowBlur = lit ? 30 : 12;
    c.fillStyle = "#120f1a"; c.beginPath(); c.arc(0, 0, r + 3, 0, 6.3); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = col; c.globalAlpha = lit ? 1 : 0.8;
    c.beginPath();
    for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3 + Math.PI / 6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.globalAlpha = 0.35; c.fillStyle = "#fff";
    c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.87, -r / 2); c.lineTo(0, 0); c.closePath(); c.fill();
    c.globalAlpha = 0.2; c.fillStyle = "#000";
    c.beginPath(); c.moveTo(0, r); c.lineTo(-r * 0.87, r / 2); c.lineTo(0, 0); c.closePath(); c.fill();
    c.restore(); c.globalAlpha = 1;
  }

  function draw(g, c) {
    var e = era(), i, t = g.t;
    var bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, e.b1); bg.addColorStop(1, e.b2);
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // strata art across the playfield
    c.save(); c.beginPath(); c.arc(240, 230, 220, Math.PI, 0); c.lineTo(460, 760); c.lineTo(20, 760); c.closePath(); c.clip();
    for (i = 0; i < 18; i++) {
      c.fillStyle = i % 2 ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.12)";
      c.beginPath(); c.moveTo(0, 380 + i * 22);
      for (var x = 0; x <= W; x += 30) c.lineTo(x, 380 + i * 22 + Math.sin(x / 90 + i * 0.7) * 8);
      c.lineTo(W, 380 + i * 22 + 22); c.lineTo(0, 380 + i * 22 + 22); c.fill();
    }
    c.globalAlpha = 0.08; txt(c, e.n, 220, 470, "22px " + PIX, e.c); c.globalAlpha = 1;
    c.restore();

    // era ladder
    for (i = 0; i < ERAS.length; i++) {
      var on = i <= s.era || s.loop > 0, cur = i === s.era;
      c.fillStyle = cur ? ERAS[i].c : on ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.1)";
      c.beginPath(); c.arc(130 + i * 60, 545, cur ? 7 : 5, 0, 6.3); c.fill();
      if (cur) { c.strokeStyle = ERAS[i].c; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); c.beginPath(); c.arc(130 + i * 60, 545, 11, 0, 6.3); c.stroke(); c.globalAlpha = 1; }
    }
    txt(c, e.n + (s.loop ? " · ROUND " + (s.loop + 1) : ""), 220, 528, "9px " + PIX, e.c);

    // walls
    c.lineCap = "round";
    for (i = 0; i < walls.length; i++) {
      var w = walls[i];
      c.strokeStyle = w.sling ? (s.lights > 0 ? "#fff" : e.c) : w.oneWay ? "rgba(255,255,255,.25)" : w.plunger ? "#9aa4ad" : "#d9cbb7";
      c.lineWidth = w.sling ? 5 : w.oneWay ? 2 : 4;
      if (w.plunger) {
        var py = w.ay + s.charge * 26;
        c.fillStyle = "#6e6678"; c.fillRect(428, py, 24, 760 - py);
        c.fillStyle = "#ff3d81"; c.fillRect(428, py, 24, 5);
        continue;
      }
      c.beginPath(); c.moveTo(w.ax, w.ay); c.lineTo(w.bx, w.by); c.stroke();
    }
    // shooter lane arrows
    for (i = 0; i < 4; i++) {
      c.fillStyle = (Math.floor(t * 6) % 4) === (3 - i) && s.inLane ? "#ffb627" : "rgba(255,182,39,.2)";
      var ay = 450 + i * 50; c.beginPath(); c.moveTo(440, ay - 10); c.lineTo(450, ay + 4); c.lineTo(430, ay + 4); c.fill();
    }
    if (s.charge > 0) { c.fillStyle = "#ff3d81"; c.fillRect(424, 690 - s.charge * 120, 4, s.charge * 120); }

    // lanes
    for (i = 0; i < lanes.length; i++) {
      var l = lanes[i];
      c.fillStyle = l.lit ? e.c : "rgba(255,255,255,.12)";
      if (l.lit) { c.shadowColor = e.c; c.shadowBlur = 14; }
      c.beginPath(); c.arc(l.x, 112, 9, 0, 6.3); c.fill(); c.shadowBlur = 0;
      txt(c, l.ch, l.x, 117, "10px " + PIX, l.lit ? "#120c16" : "rgba(255,255,255,.5)");
    }
    // bumpers
    for (i = 0; i < bumpers.length; i++) {
      var bu = bumpers[i];
      gem(c, bu.x, bu.y, bu.r, bu.col, bu.flash > 0);
      txt(c, bu.name, bu.x, bu.y + bu.r + 16, "8px " + PIX, "rgba(255,255,255,.55)");
    }
    // targets
    for (i = 0; i < targets.length; i++) {
      var tg = targets[i];
      if (tg.up) {
        c.fillStyle = tg.flash > 0 ? "#fff" : "#ffb627";
        c.fillRect(tg.x - 3, tg.y, 8, tg.h);
      } else { c.fillStyle = "rgba(255,182,39,.2)"; c.fillRect(tg.x - 3, tg.y + tg.h - 4, 8, 4); }
      txt(c, tg.ch, tg.x + 22, tg.y + 16, "11px " + PIX, tg.up ? "rgba(255,255,255,.35)" : "#ffb627");
    }
    // volcano saucer
    var vl = s.volcanoLit, pulse = 0.5 + 0.5 * Math.sin(t * 8);
    c.fillStyle = "#3a2420";
    c.beginPath(); c.moveTo(saucer.x - 40, saucer.y + 26); c.lineTo(saucer.x - 12, saucer.y - 12); c.lineTo(saucer.x + 12, saucer.y - 12); c.lineTo(saucer.x + 40, saucer.y + 26); c.fill();
    c.fillStyle = vl ? "rgba(255," + Math.floor(90 + pulse * 120) + ",40,1)" : "#5a2a1a";
    if (vl) { c.shadowColor = "#ff7a2f"; c.shadowBlur = 25; }
    c.beginPath(); c.arc(saucer.x, saucer.y, saucer.r, 0, 6.3); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#120c10"; c.beginPath(); c.arc(saucer.x, saucer.y, saucer.r - 5, 0, 6.3); c.fill();
    txt(c, vl ? "ERUPT!" : "VOLCANO", saucer.x, saucer.y + 44, "8px " + PIX, vl ? "#ff7a2f" : "rgba(255,255,255,.45)");
    if (saucer.hold > 0 && s.lastErupt !== undefined) {}
    if (saucer.hold > 0) {
      for (i = 0; i < 10; i++) {
        c.fillStyle = "rgba(255," + Math.floor(R(80, 200)) + ",40," + saucer.hold / 1.3 + ")";
        c.fillRect(saucer.x + R(-14, 14), saucer.y - R(10, 60) * (1.3 - saucer.hold), 3, 3);
      }
    }
    // flippers
    for (i = 0; i < flips.length; i++) {
      var f = flips[i], tip = flipTip(f);
      c.strokeStyle = "#000"; c.lineWidth = 17; c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(tip.x, tip.y); c.stroke();
      c.strokeStyle = e.c; c.lineWidth = 13; c.stroke();
      c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 3; c.beginPath(); c.moveTo(f.px, f.py - 3); c.lineTo(tip.x, tip.y - 3); c.stroke();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(f.px, f.py, 3, 0, 6.3); c.fill();
    }
    // ball
    var b = s.ball;
    var bg2 = c.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BR);
    bg2.addColorStop(0, "#ffffff"); bg2.addColorStop(0.5, "#b9c2cc"); bg2.addColorStop(1, "#4a5560");
    c.fillStyle = bg2; c.beginPath(); c.arc(b.x, b.y, BR, 0, 6.3); c.fill();

    // top status
    txt(c, "BALL " + s.ballNo + "/3", 60, 750, "9px " + PIX, "rgba(255,255,255,.6)");
    txt(c, s.mult + "× BONUS", 220, 750, "9px " + PIX, s.mult > 1 ? e.c : "rgba(255,255,255,.6)");
    if (s.saveT > 0 && Math.floor(t * 4) % 2) txt(c, "BALL SAVE", 220, 600, "10px " + PIX, "#6bff8f");
    if (s.inLane && g.state === "play" && s.charge === 0) txt(c, "HOLD SPACE", 380, 700, "8px " + PIX, "#ffb627");
    if (s.msg && s.msg.age < 2.6) {
      c.globalAlpha = Math.min(1, (2.6 - s.msg.age) * 2);
      c.fillStyle = "rgba(10,8,14,.85)"; c.fillRect(20, 392, 400, 34);
      c.strokeStyle = s.msg.c; c.lineWidth = 2; c.strokeRect(20, 392, 400, 34);
      txt(c, s.msg.t, 220, 414, "9px " + PIX, s.msg.c);
      c.globalAlpha = 1;
    }
  }

  A.run({
    id: "deep-time-pinball", title: "Deep Time Pinball", w: W, h: H, reserve: 250,
    how: "Hold Space (or ▼) to pull the plunger, then let go. Flip with ← and → (or Z and M). On a phone, tap the bottom left or right of the table, and hold bottom right to launch. Light G-E-O, knock down R-O-C-K to light the volcano, then shoot the volcano to erupt into the next era.",
    init: init, update: update, draw: draw
  });
})();
