/* Geyser Hop: bounce up sinter ledges; geysers launch you sky-high. */
(function () {
  var A = Arcade, GRAV = 1500, JUMP = -640, BOOST = -1180;
  var p, plats, gems, steam, camY, topY, height, bonus;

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
  }

  function init(g) {
    p = { x: 170, y: 480, w: 22, h: 26, vx: 0, vy: JUMP, face: 1 };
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
    p.vy += GRAV * dt;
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
          p.vy = BOOST; pl.erupt = 0.9;
          for (var i = 0; i < 24; i++) steam.push({ x: pl.x + pl.w / 2 + A.rand(-8, 8), y: pl.y, vx: A.rand(-40, 40), vy: A.rand(-520, -220), t: A.rand(0.6, 1.2) });
          g.beep(200, 0.45, "sawtooth", 0.04, 1200);
        } else {
          p.vy = JUMP;
          g.beep(380, 0.06, "square", 0.03, 560);
        }
        if (pl.kind === "crumble") { pl.gone = true; for (var j = 0; j < 8; j++) steam.push({ x: pl.x + Math.random() * pl.w, y: pl.y, vx: A.rand(-30, 30), vy: A.rand(40, 160), t: 0.7, rock: true }); }
      }
    });
    gems.forEach(function (gm) {
      if (!gm.got && A.hit(p, gm)) { gm.got = true; bonus += 50; g.beep(1200, 0.08, "triangle", 0.05, 1800); }
    });
    // camera follows upward
    var want = p.y - g.H * 0.42;
    if (want < camY) camY = want;
    height = Math.max(height, Math.round((480 - p.y) / 10));
    g.score = height + bonus;
    while (topY > camY - 120) { topY -= A.rand(64, 96 + Math.min(40, height / 60)); addPlat(topY); }
    plats = plats.filter(function (pl) { return pl.y < camY + g.H + 80; });
    gems = gems.filter(function (gm) { return gm.y < camY + g.H + 80 && !gm.got; });
    steam.forEach(function (s) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.rock ? 600 : 260) * dt; });
    steam = steam.filter(function (s) { return s.t > 0; });
    g.hud = "Height " + height + " m";
    if (p.y > camY + g.H + 40) g.end("You fell from " + height + " m. Geyser ledges (with the steam vent) launch you highest.");
  }

  function draw(g, ctx) {
    var k = A.clamp(-camY / 12000, 0, 1);
    var sky = ctx.createLinearGradient(0, 0, 0, g.H);
    sky.addColorStop(0, k > 0.5 ? "#05061a" : "#2a2f6e");
    sky.addColorStop(1, k > 0.5 ? "#1b1446" : "#d98a5c");
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    // stars and far hills (parallax)
    ctx.fillStyle = "rgba(255,255,255,.7)";
    for (var i = 0; i < 40; i++) {
      var sx = A.hash(i, 3) * g.W, sy = ((A.hash(i, 9) * 900 - camY * 0.1) % 900 + 900) % 900 - 150;
      ctx.fillRect(sx, sy, 2, 2);
    }
    var hy = 520 - camY * 0.25;
    if (hy < g.H + 200) {
      ctx.fillStyle = "#2d2448";
      ctx.beginPath(); ctx.moveTo(0, hy);
      for (var x = 0; x <= g.W; x += 30) ctx.lineTo(x, hy - 40 - Math.sin(x / 40) * 30 - A.hash(x, 1) * 20);
      ctx.lineTo(g.W, g.H + 300); ctx.lineTo(0, g.H + 300); ctx.fill();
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
    // rockhound: body, hard hat, rock hammer
    var x = p.x, y = p.y;
    ctx.fillStyle = "#3b6fb6"; ctx.fillRect(x + 4, y + 12, 14, 12);
    ctx.fillStyle = "#f1c6a0"; ctx.fillRect(x + 5, y + 4, 12, 10);
    ctx.fillStyle = "#ffb627"; ctx.fillRect(x + 3, y + 1, 16, 5); ctx.fillRect(x + (p.face > 0 ? 15 : 0), y + 4, 7, 2);
    ctx.fillStyle = "#1b1b1b"; ctx.fillRect(x + (p.face > 0 ? 13 : 7), y + 8, 2, 2);
    ctx.fillStyle = "#2b2b2b"; ctx.fillRect(x + 5, y + 24, 4, 3); ctx.fillRect(x + 13, y + 24, 4, 3);
    ctx.fillStyle = "#8a8f96"; ctx.fillRect(x + (p.face > 0 ? 18 : -2), y + 12, 6, 3);
    ctx.restore();
  }

  Arcade.run({
    id: "geyser-hop", title: "Geyser Hop", w: 360, h: 600,
    how: "Bounce up the sinter terraces. Steer with ← → (or hold the left or right side of the screen). Land on a steaming vent to ride a geyser. Brown ledges crumble, blue ones slide. Grab agates for +50.",
    init: init, update: update, draw: draw
  });
})();
