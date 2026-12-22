/* Geyser Hop: bounce up sinter ledges; geysers launch you sky-high, from the basin to the edge of space. */
(function () {
  var A = Arcade, GRAV = 1500, JUMP = -640, BOOST = -1180;
  var ZONES = [
    { h: 0, n: "GEYSER BASIN", d: "", a: [42, 47, 110], b: [217, 138, 92] },
    { h: 150, n: "ABOVE THE CLOUDS", d: "Watch out for ravens. Land on them!", a: [46, 96, 168], b: [244, 190, 150] },
    { h: 400, n: "NORTHERN LIGHTS", d: "Thinner air, smaller ledges", a: [6, 12, 46], b: [20, 74, 88] },
    { h: 800, n: "EDGE OF SPACE", d: "No geyser has ever gone this high", a: [2, 2, 12], b: [44, 16, 78] }
  ];
  var p, plats, gems, steam, camY, topY, height, bonus, birds, items, zone, sky, chain, chainT, ghosts;

  function addPlat(y) {
    var lvl = Math.min(1, height / 4000 + (-y) / 30000);
    var w = A.rand(58, 86) * (1 - lvl * 0.3);
    var r = Math.random(), kind = "sinter";
    if (y < -400) {
      if (r < 0.12 + lvl * 0.1) kind = "crumble";
      else if (r < 0.24 + lvl * 0.15) kind = "move";
      else if (r < 0.32) kind = "geyser";
    }
    var pl = { x: A.rand(4, 356 - w), y: y, w: w, h: 12, kind: kind, vx: kind === "move" ? A.pick([-1, 1]) * A.rand(50, 90 + lvl * 60) : 0, gone: false, erupt: 0 };
    plats.push(pl);
    if (Math.random() < 0.18) gems.push({ x: pl.x + pl.w / 2 - 7, y: y - 34, w: 14, h: 14, got: false, c: A.pick(["#ff6b9a", "#ffb627", "#7fe9ff", "#b6ff6b"]) });
    if (y < -900 && Math.random() < 0.045) items.push({ x: pl.x + pl.w / 2 - 11, y: y - 36, w: 22, h: 24, kind: Math.random() < 0.5 ? "pack" : "bubble" });
    if (y < -1500 && Math.random() < 0.07 + lvl * 0.06) birds.push({ x: A.rand(0, 330), y: y - 45, w: 30, h: 16, vx: A.pick([-1, 1]) * A.rand(60, 110), dead: false, vy: 0 });
  }

  function init(g) {
    p = { x: 170, y: 480, w: 22, h: 26, vx: 0, vy: JUMP, face: 1, pack: 0, bubble: false, hurt: 0, land: 0 };
    birds = []; items = []; zone = 0; sky = [ZONES[0].a.slice(), ZONES[0].b.slice()]; chain = 0; chainT = 0; ghosts = [];
    plats = []; gems = []; steam = []; camY = 0; height = 0; bonus = 0;
    plats.push({ x: 0, y: 540, w: 360, h: 60, kind: "ground", vx: 0 });
    topY = 540;
    while (topY > -200) { topY -= A.rand(62, 92); addPlat(topY); }
  }

  function update(g, dt) {
    var dir = 0;
    if (g.down("ArrowLeft", "a")) dir -= 1;
    if (g.down("ArrowRight", "d")) dir += 1;
    if (g.pointer.down) dir = g.pointer.x < g.W / 2 ? -1 : 1;
    p.vx += (dir * 330 - p.vx) * Math.min(1, dt * 10);
    if (dir) p.face = dir;
    p.vy += GRAV * dt; p.hurt -= dt; p.land = Math.max(0, p.land - dt * 6); chainT -= dt;
    if (p.pack > 0) {
      p.pack -= dt; p.vy = -980;
      g.burst(p.x + 11, p.y + 28, { c: ["#fff", "#bfeaff", "#7fe9ff"], n: 3, dir: Math.PI / 2, spd: 260, life: 0.5, g: 0 });
      if (p.pack <= 0) p.vy = -760;
    }
    if (p.vy < -760) ghosts.push({ x: p.x, y: p.y, t: 0.3 });
    ghosts.forEach(function (q) { q.t -= dt; }); ghosts = ghosts.filter(function (q) { return q.t > 0; });
    p.x += p.vx * dt;
    if (p.x < -p.w) p.x = g.W; if (p.x > g.W) p.x = -p.w;
    var oldBottom = p.y + p.h;
    p.y += p.vy * dt;
    plats.forEach(function (pl) {
      if (pl.kind === "move") { pl.x += pl.vx * dt; if (pl.x < 0 || pl.x + pl.w > g.W) pl.vx *= -1; }
      if (pl.erupt > 0) pl.erupt -= dt;
      if (pl.gone || p.vy <= 0) return;
      if (oldBottom <= pl.y + 2 && p.y + p.h >= pl.y && p.x + p.w > pl.x + 2 && p.x < pl.x + pl.w - 2) {
        p.y = pl.y - p.h;
        if (pl.kind === "geyser") {
          p.vy = BOOST; pl.erupt = 0.9; g.shake = 5; g.ring(pl.x + pl.w / 2, pl.y, "#dff6ff", 70); g.badge("geyser");
          for (var i = 0; i < 24; i++) steam.push({ x: pl.x + pl.w / 2 + A.rand(-8, 8), y: pl.y, vx: A.rand(-40, 40), vy: A.rand(-520, -220), t: A.rand(0.6, 1.2) });
          g.beep(200, 0.45, "sawtooth", 0.04, 1200);
        } else {
          p.vy = JUMP; p.land = 1;
          g.burst(p.x + 11, pl.y, { c: "#efe6cf", n: 5, spd: 90, life: 0.35, glow: false });
          g.beep(380, 0.06, "square", 0.03, 560);
        }
        if (pl.kind === "crumble") { pl.gone = true; for (var j = 0; j < 8; j++) steam.push({ x: pl.x + Math.random() * pl.w, y: pl.y, vx: A.rand(-30, 30), vy: A.rand(40, 160), t: 0.7, rock: true }); }
      }
    });
    gems.forEach(function (gm) {
      if (!gm.got && A.hit(p, gm)) { 
        gm.got = true; chain = chainT > 0 ? Math.min(5, chain + 1) : 1; chainT = 4; bonus += 50 * chain;
        g.pop("+" + 50 * chain, gm.x + 7, gm.y, gm.c, 9 + chain); g.burst(gm.x + 7, gm.y + 7, { c: [gm.c, "#fff"], n: 12 });
        g.beep(1200 + chain * 120, 0.08, "triangle", 0.05, 1800 + chain * 150);
        if (chain === 5) g.badge("agates");
      }
    });
    items.forEach(function (it) {
      if (it.got || !A.hit(p, it)) return;
      it.got = true; g.ring(it.x + 11, it.y + 12, "#7fe9ff", 60);
      if (it.kind === "pack") { p.pack = 1.7; g.pop("STEAM PACK!", it.x, it.y, "#fff", 11); g.beep(160, 0.9, "sawtooth", 0.05, 1500); }
      else { p.bubble = true; g.pop("SAFETY BUBBLE", it.x, it.y, "#7fe9ff", 10); g.beep(500, 0.25, "triangle", 0.05, 1100); }
    });
    birds.forEach(function (b) {
      if (b.dead) { b.vy += GRAV * dt; b.y += b.vy * dt; return; }
      b.x += b.vx * dt; if (b.x < 0 || b.x + b.w > g.W) b.vx *= -1;
      b.x = A.clamp(b.x, 0, g.W - b.w);
      if (p.hurt > 0 || !A.hit(p, b)) return;
      if (p.pack > 0 || (p.vy > 0 && p.y + p.h < b.y + b.h)) {
        b.dead = true; b.vy = -100; bonus += 100;
        if (p.pack <= 0) p.vy = JUMP * 1.12;
        g.freeze = 0.05; g.pop("RAVEN HOP +100", b.x + 15, b.y, "#c9a0ff", 10); g.badge("raven");
        g.burst(b.x + 15, b.y + 8, { c: ["#2b2b3b", "#c9a0ff"], n: 18, glow: false }); g.beep(700, 0.12, "square", 0.05, 260);
      } else if (p.bubble) {
        p.bubble = false; p.hurt = 1; b.dead = true; g.pop("BUBBLE POPPED", p.x, p.y, "#7fe9ff"); g.beep(900, 0.1, "square", 0.04, 200);
      } else {
        p.hurt = 0.8; p.vy = Math.max(p.vy, 120); p.vx = b.vx > 0 ? 420 : -420; g.shake = 7;
        g.pop("CAW!", b.x + 15, b.y, "#ff5d73", 11); g.beep(240, 0.2, "sawtooth", 0.05, 120);
      }
    });
    // camera follows upward
    var want = p.y - g.H * 0.42;
    if (want < camY) camY = want;
    height = Math.max(height, Math.round((480 - p.y) / 10));
    g.score = height + bonus;
    g.camY = camY;
    if (zone + 1 < ZONES.length && height >= ZONES[zone + 1].h) {
      zone++; bonus += 100 * zone; g.banner(ZONES[zone].n, ZONES[zone].d, "#7fe9ff"); g.heat(zone / 3);
      if (zone > 1) g.badge(zone === 2 ? "aurora" : "space");
      [523, 659, 784, 1047].forEach(function (n, i) { setTimeout(function () { g.beep(n, 0.12, "triangle", 0.05); }, i * 80); });
    }
    for (var z = 0; z < 3; z++) { sky[0][z] += (ZONES[zone].a[z] - sky[0][z]) * dt; sky[1][z] += (ZONES[zone].b[z] - sky[1][z]) * dt; }
    while (topY > camY - 120) { topY -= A.rand(64, 96 + Math.min(24, height / 60)); addPlat(topY); }
    plats = plats.filter(function (pl) { return pl.y < camY + g.H + 80; });
    gems = gems.filter(function (gm) { return gm.y < camY + g.H + 80 && !gm.got; });
    items = items.filter(function (it) { return it.y < camY + g.H + 80 && !it.got; });
    birds = birds.filter(function (b) { return b.y < camY + g.H + 80; });
    steam.forEach(function (s) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.rock ? 600 : 260) * dt; });
    steam = steam.filter(function (s) { return s.t > 0; });
    g.hud = "Height " + height + " m · " + ZONES[zone].n.toLowerCase() + (p.bubble ? " · bubble ready" : "");
    if (p.y > camY + g.H + 20 && p.bubble) {
      p.bubble = false; p.vy = -1350; g.flash("#7fe9ff", 0.4); g.shake = 8; g.pop("SAVED!", p.x, p.y - 60, "#7fe9ff", 14);
      g.ring(p.x + 11, p.y, "#7fe9ff", 140); g.beep(300, 0.4, "triangle", 0.06, 1200);
    }
    if (p.y > camY + g.H + 40) g.end("You fell from " + height + " m. Geyser ledges (with the steam vent) launch you highest.");
  }

  function draw(g, ctx) {
    var rgb = function (c) { return "rgb(" + c.map(Math.round).join(",") + ")"; };
    var grad = ctx.createLinearGradient(0, 0, 0, g.H);
    grad.addColorStop(0, rgb(sky[0])); grad.addColorStop(1, rgb(sky[1]));
    ctx.fillStyle = grad; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // stars and far hills (parallax)
    ctx.fillStyle = "rgba(255,255,255,.7)";
    for (var i = 0; i < 40; i++) {
      var sx = A.hash(i, 3) * g.W, sy = ((A.hash(i, 9) * 900 - camY * 0.1) % 900 + 900) % 900 - 150;
      ctx.fillRect(sx, sy, 2, 2);
    }
    // moon, then clouds, then the aurora as you climb
    var my = 90 - camY * 0.02;
    if (my < g.H + 60) {
      ctx.fillStyle = "#f6ecd2"; ctx.beginPath(); ctx.arc(280, my, 26, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(160,140,110,.4)"; ctx.beginPath(); ctx.arc(272, my - 6, 5, 0, 7); ctx.arc(288, my + 9, 7, 0, 7); ctx.fill();
    }
    var au = A.clamp((height - 330) / 120, 0, 1) * (zone === 3 ? 0.6 : 1);
    if (au > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (var b0 = 0; b0 < 3; b0++) {
        for (var ax = -10; ax < g.W + 10; ax += 6) {
          var ay = 120 + b0 * 70 + Math.sin(ax / 50 + g.t * 0.5 + b0 * 2) * 34 + Math.sin(ax / 21 - g.t * 0.8) * 9;
          ctx.globalAlpha = au * (0.1 + 0.08 * Math.sin(ax / 13 + g.t * 2 + b0));
          ctx.fillStyle = ["#3dffa8", "#3dd6ff", "#b46bff"][b0]; ctx.fillRect(ax, ay, 6, 90); ctx.fillRect(ax, ay + 45, 6, 80);
        }
      }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    for (var q = 0; q < 26; q++) {
      var cy = 300 + camY * -0.5 - 700 - q * 95;
      if (cy < -60 || cy > g.H + 60) continue;
      var cx = (A.hash(q, 21) * 460 + g.t * (6 + q % 5 * 3)) % 480 - 60;
      ctx.fillStyle = "rgba(255,255,255,.2)";
      ctx.beginPath(); ctx.ellipse(cx, cy, 52, 13, 0, 0, 7); ctx.ellipse(cx + 18, cy - 11, 26, 14, 0, 0, 7); ctx.ellipse(cx - 16, cy - 7, 20, 11, 0, 0, 7); ctx.fill();
    }
    var hy = 520 - camY * 0.25;
    if (hy < g.H + 200) {
      ctx.fillStyle = "#2d2448";
      ctx.beginPath(); ctx.moveTo(0, hy);
      for (var x = 0; x <= g.W; x += 30) ctx.lineTo(x, hy - 40 - Math.sin(x / 40) * 30 - A.hash(x, 1) * 20);
      ctx.lineTo(g.W, g.H + 300); ctx.lineTo(0, g.H + 300); ctx.fill();
      // a big geyser goes off in the distance every few seconds
      var e = Math.max(0, Math.sin(g.t * 0.7)) * 150;
      for (var w = 0; w < e; w += 7) { ctx.fillStyle = "rgba(255,255,255," + 0.28 * (1 - w / (e + 1)) + ")"; ctx.beginPath(); ctx.arc(76 + Math.sin(w / 9 + g.t * 5) * (2 + w / 22), hy - 50 - w, 4 + w / 9, 0, 7); ctx.fill(); }
    }
    ctx.save(); ctx.translate(0, -camY);
    plats.forEach(function (pl) {
      if (pl.gone) return;
      if (pl.kind === "ground") {
        ctx.fillStyle = "#e7dcc2"; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        ctx.fillStyle = "#4ad0d8"; ctx.beginPath(); ctx.ellipse(180, pl.y + 18, 70, 10, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#f3a63b"; ctx.beginPath(); ctx.ellipse(180, pl.y + 18, 82, 13, 0, 0, 7); ctx.globalAlpha = .35; ctx.fill(); ctx.globalAlpha = 1;
        return;
      }
      var col = { sinter: "#efe6cf", move: "#b8e1e6", crumble: "#a5794f", geyser: "#f2d8a7" }[pl.kind];
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(pl.x + 3, pl.y + 4, pl.w, pl.h);
      ctx.fillStyle = col; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = pl.kind === "crumble" ? "#6e4e31" : "rgba(214,140,60,.55)";
      ctx.fillRect(pl.x, pl.y + pl.h - 4, pl.w, 4);
      if (pl.kind === "crumble") { ctx.fillStyle = "#3c2a1b"; ctx.fillRect(pl.x + pl.w * 0.3, pl.y, 2, pl.h); ctx.fillRect(pl.x + pl.w * 0.65, pl.y + 3, 2, pl.h - 3); }
      if (pl.kind === "geyser") {
        ctx.fillStyle = "#3aa7c4"; ctx.beginPath(); ctx.ellipse(pl.x + pl.w / 2, pl.y + 2, 10, 4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.6)";
        var t = g.t * 3 + pl.x;
        for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(pl.x + pl.w / 2 + Math.sin(t + j) * 4, pl.y - 6 - j * 7 - (t * 6 % 7), 3 + j, 0, 7); ctx.fill(); }
        if (pl.erupt > 0) {
          var hgt = 160 * pl.erupt;
          var gr = ctx.createLinearGradient(0, pl.y - hgt, 0, pl.y);
          gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(220,245,255,.85)");
          ctx.fillStyle = gr; ctx.fillRect(pl.x + pl.w / 2 - 9, pl.y - hgt, 18, hgt);
        }
      }
    });
    gems.forEach(function (gm) {
      if (gm.got) return;
      var bob = Math.sin(g.t * 4 + gm.x) * 3;
      ctx.fillStyle = gm.c;
      ctx.beginPath(); ctx.moveTo(gm.x + 7, gm.y + bob); ctx.lineTo(gm.x + 14, gm.y + 7 + bob); ctx.lineTo(gm.x + 7, gm.y + 14 + bob); ctx.lineTo(gm.x, gm.y + 7 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(gm.x + 5, gm.y + 4 + bob, 3, 3);
    });
    steam.forEach(function (s) {
      ctx.globalAlpha = Math.min(1, s.t); ctx.fillStyle = s.rock ? "#6e4e31" : "#eaf6ff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.rock ? 3 : 6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    });
    items.forEach(function (it) {
      var by = it.y + Math.sin(g.t * 4) * 3;
      ctx.fillStyle = "rgba(127,233,255,.22)"; ctx.beginPath(); ctx.arc(it.x + 11, by + 12, 19, 0, 7); ctx.fill();
      if (it.kind === "pack") {
        ctx.fillStyle = "#cfd6dd"; ctx.fillRect(it.x + 3, by + 3, 7, 16); ctx.fillRect(it.x + 12, by + 3, 7, 16);
        ctx.fillStyle = "#ff5d2e"; ctx.fillRect(it.x + 3, by, 7, 4); ctx.fillRect(it.x + 12, by, 7, 4);
        ctx.fillStyle = "#fff"; ctx.fillRect(it.x + 5, by + 20, 3, 5); ctx.fillRect(it.x + 14, by + 20, 3, 5);
      } else {
        ctx.strokeStyle = "#7fe9ff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(it.x + 11, by + 12, 11, 0, 7); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.fillRect(it.x + 6, by + 6, 4, 4);
      }
    });
    birds.forEach(function (b) {
      var fl = b.dead ? 0 : Math.sin(g.t * 14 + b.y) * 9, d = b.vx > 0 ? 1 : -1, mx = b.x + 15, by = b.y + 8;
      ctx.fillStyle = "#14141f"; ctx.strokeStyle = "#7d74a8"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mx - 3, by); ctx.lineTo(mx - 15, by - fl - 3); ctx.lineTo(mx - 9, by + 3); ctx.lineTo(mx + 9, by + 3); ctx.lineTo(mx + 15, by - fl - 3); ctx.lineTo(mx + 3, by); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(mx, by + 1, 11, 5, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(mx + d * 10, by - 2, 4.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffb627"; ctx.fillRect(mx + d * 15 - 3, by - 2, 6, 2); ctx.fillStyle = "#fff"; ctx.fillRect(mx + d * 10, by - 4, 2, 2);
    });
    ghosts.forEach(function (q) { ctx.globalAlpha = q.t; ctx.fillStyle = "#7fe9ff"; ctx.fillRect(q.x + 4, q.y + 3, 14, 22); ctx.globalAlpha = 1; });
    // rockhound: body, hard hat, rock hammer
    var x = p.x, y = p.y;
    if (p.pack > 0) { ctx.fillStyle = "#cfd6dd"; ctx.fillRect(x + (p.face > 0 ? -2 : 17), y + 10, 7, 14); }
    if (p.bubble) { ctx.strokeStyle = "rgba(127,233,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 11, y + 14, 21 + Math.sin(g.t * 6), 0, 7); ctx.stroke(); }
    ctx.save(); ctx.translate(x + 11, y + 27); // squash on landing, stretch on the way up
    ctx.scale(1 + p.land * 0.22, 1 - p.land * 0.22 + A.clamp(-p.vy / 6000, 0, 0.16)); ctx.translate(-x - 11, -y - 27);
    if (p.hurt > 0 && Math.floor(g.t * 16) % 2) ctx.globalAlpha = 0.4;
    ctx.fillStyle = "#3b6fb6"; ctx.fillRect(x + 4, y + 12, 14, 12);
    ctx.fillStyle = "#f1c6a0"; ctx.fillRect(x + 5, y + 4, 12, 10);
    ctx.fillStyle = "#ffb627"; ctx.fillRect(x + 3, y + 1, 16, 5); ctx.fillRect(x + (p.face > 0 ? 15 : 0), y + 4, 7, 2);
    ctx.fillStyle = "#1b1b1b"; ctx.fillRect(x + (p.face > 0 ? 13 : 7), y + 8, 2, 2);
    ctx.fillStyle = "#2b2b2b"; ctx.fillRect(x + 5, y + 24, 4, 3); ctx.fillRect(x + 13, y + 24, 4, 3);
    ctx.fillStyle = "#8a8f96"; ctx.fillRect(x + (p.face > 0 ? 18 : -2), y + 12, 6, 3);
    ctx.restore();
    ctx.restore();
  }

  Arcade.run({
    id: "geyser-hop", title: "Geyser Hop", w: 360, h: 600,
    how: "Bounce up the sinter terraces. Steer with ← → (or hold the left or right side of the screen). Land on a steaming vent to ride a geyser. Brown ledges crumble, blue ones slide. Hop on ravens, and grab agates fast to chain them.",
    music: { bpm: 126, root: 48, scale: [0, 2, 4, 7, 9], chords: [0, 3, 1, 2], bass: "0..0.0..0..0.2..", lead: "4.2.5.4.2...4...7.5.4.2.4......." },
    badges: [
      { id: "geyser", n: "Thar she blows", d: "Ride a geyser." },
      { id: "raven", n: "Raven hop", d: "Bounce off a raven's back." },
      { id: "agates", n: "Agate hound", d: "Chain five agates." },
      { id: "aurora", n: "Northern lights", d: "Climb to 400 m." },
      { id: "space", n: "Edge of space", d: "Climb to 800 m." }
    ],
    init: init, update: update, draw: draw
  });
})();
