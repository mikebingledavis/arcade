/* Strata Stack: lay down Wyoming's rock column one bed at a time. Drop each layer on the one below.
   The world behind the stack changes to match the age of the bed you're laying. */
(function () {
  var A = Arcade, LH = 26;
  // Oldest at the bottom, roughly the Bighorn Basin column.
  var COLUMN = [
    ["Precambrian granite", "#a2737a", "x"], ["Flathead Sandstone", "#c9a36a", "dots"], ["Gros Ventre Fm.", "#6f7a6a", "lines"],
    ["Gallatin Limestone", "#9aa3a6", "brick"], ["Bighorn Dolomite", "#b9b2a0", "brick"], ["Madison Limestone", "#8d989b", "brick"],
    ["Amsden Fm.", "#a5584a", "lines"], ["Tensleep Sandstone", "#dcc08a", "dots"], ["Phosphoria Fm.", "#4c4f4a", "lines"],
    ["Chugwater Group", "#b8502e", "lines"], ["Gypsum Spring Fm.", "#e7e2d6", "lines"], ["Sundance Fm.", "#8a9a7a", "dots"],
    ["Morrison Fm.", "#a1798a", "lines"], ["Cloverly Fm.", "#c2a77e", "dots"], ["Thermopolis Shale", "#4f555c", "lines"],
    ["Mowry Shale", "#3e4247", "lines"], ["Frontier Fm.", "#a6936a", "dots"], ["Cody Shale", "#5a5f64", "lines"],
    ["Mesaverde Group", "#b59a68", "dots"], ["Meeteetse Fm.", "#7f8573", "lines"], ["Lance Fm.", "#8c7d5e", "dots"],
    ["Fort Union Fm.", "#7d7461", "lines"], ["Willwood Fm.", "#c8644a", "lines"], ["Tatman Fm.", "#9e9a82", "lines"],
    ["Quaternary gravels", "#9c8a6e", "x"]
  ];
  // Scene behind each bed: [first bed, sky top, sky bottom, land or water, creature, caption]
  var SCENES = [
    [0, "#1c0710", "#8a2f18", "#3a120c", "volcano", "Precambrian: a molten, restless crust"],
    [1, "#123a5c", "#2f8f9a", "#14606e", "trilobite", "Paleozoic: warm, shallow seas"],
    [7, "#7a4a2c", "#f0c27a", "#c98f4c", "dunes", "Tensleep: coastal dune fields"],
    [8, "#123f52", "#3f9a94", "#17606a", "trilobite", "Phosphoria: a rich, deep sea"],
    [9, "#6a2a22", "#f09a62", "#a5432a", "dunes", "Chugwater: red tidal flats"],
    [11, "#164a74", "#5fb6c8", "#1d6f88", "ichthyosaur", "Sundance Sea: marine reptiles"],
    [12, "#2f5a6a", "#f2c98a", "#4f6b35", "sauropod", "Morrison: land of the giants"],
    [14, "#16365e", "#5a9ab8", "#1c587c", "plesiosaur", "Cretaceous: the Western Interior Seaway"],
    [20, "#3a4a6a", "#f0a878", "#46582c", "rex", "Lance: T. rex country"],
    [21, "#1d1420", "#7a5a4a", "#2f4030", "swamp", "Fort Union: life after the asteroid"],
    [22, "#4a6aa0", "#ffd9a0", "#6b8a3e", "horse", "Willwood: tiny early horses"],
    [24, "#5a7a9c", "#dfeaf2", "#dfe6ea", "mammoth", "Ice Age: mammoths on the gravel bars"]
  ];
  var stack, cur, cam, chips, perfect, dirSpeed, flash, scene, pal, meteor, sceneT;
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function rgb(c) { return "rgb(" + c.map(Math.round).join(",") + ")"; }
  function sceneFor(i) {
    var k = 0; i %= COLUMN.length;
    while (k + 1 < SCENES.length && SCENES[k + 1][0] <= i) k++;
    return k;
  }

  function bed(i) { return COLUMN[i % COLUMN.length]; }
  function init(g) {
    stack = [{ x: 90, w: 180, y: 560, i: 0 }];
    cam = 0; chips = []; perfect = 0; flash = 0; scene = 0; meteor = 0; sceneT = 9;
    pal = [1, 2, 3].map(function (k) { return hex(SCENES[0][k]); });
    next(g);
  }
  function next(g) {
    var top = stack[stack.length - 1], i = stack.length;
    dirSpeed = Math.min(380, 150 + i * 9);
    var ash = i > 4 && i % 7 === 0; // volcanic ash falls fast and pays triple
    if (ash) dirSpeed *= 1.3;
    cur = { x: i % 2 ? -top.w : g.W, w: top.w, y: top.y - LH, i: i, v: i % 2 ? dirSpeed : -dirSpeed, ash: ash };
    if (ash) g.pop("ASH FALL · TRIPLE POINTS", g.W / 2, cur.y - 60, "#ffd34d", 9);
    var sc = sceneFor(i);
    if (sc !== scene) { scene = sc; sceneT = 0; }
    g.heat(i / 22);
  }
  function drop(g) {
    var top = stack[stack.length - 1];
    var l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
    if (r - l <= 0 && !cur.over) return; // still sliding in: an early press doesn't count
    if (r - l <= 0) {
      chips.push({ x: cur.x, y: cur.y, w: cur.w, i: cur.i, vy: 0, vx: 0 });
      g.end("That bed missed the stack. You laid down " + (stack.length - 1) + " layers, up to the " + bed(stack.length - 1)[0] + ".");
      return;
    }
    if (Math.abs(cur.x - top.x) <= 5) {
      cur.x = top.x; perfect++; flash = 0.35;
      if (perfect >= 3) { cur.w = Math.min(200, cur.w + 8); cur.x = Math.max(0, cur.x - 4); }
      var pp = (2 + Math.min(perfect, 8)) * (cur.ash ? 3 : 1);
      g.score += pp;
      g.pop((perfect > 1 ? "PERFECT ×" + perfect : "PERFECT") + " +" + pp, cur.x + cur.w / 2, cur.y - 14, "#ffd34d", 9 + Math.min(perfect, 6));
      g.ring(cur.x + cur.w / 2, cur.y + LH / 2, "#ffd34d", 60 + perfect * 14); g.freeze = 0.04;
      for (var q = 0; q <= 6; q++) g.burst(cur.x + cur.w * q / 6, cur.y + LH, { c: ["#ffd34d", "#fff", bed(cur.i)[1]], n: 4 + Math.min(perfect, 5), spd: 170 });
      if (perfect === 3) g.badge("three"); if (perfect === 7) g.badge("seven");
      if (cur.ash) g.badge("ash");
      g.beep(520 + perfect * 70, 0.12, "triangle", 0.05, 900 + perfect * 70);
    } else {
      perfect = 0;
      if (cur.x < l) chips.push({ x: cur.x, y: cur.y, w: l - cur.x, i: cur.i, vy: 0, vx: -40 });
      if (cur.x + cur.w > r) chips.push({ x: r, y: cur.y, w: cur.x + cur.w - r, i: cur.i, vy: 0, vx: 40 });
      cur.x = l; cur.w = r - l;
      g.score += cur.ash ? 3 : 1; g.shake = 2;
      g.burst(cur.x < l + 1 ? r : l, cur.y + LH / 2, { c: bed(cur.i)[1], n: 10, spd: 150, glow: false });
      g.beep(300, 0.08, "square", 0.035, 240);
    }
    stack.push({ x: cur.x, w: cur.w, y: cur.y, i: cur.i, ash: cur.ash, drop: 1 });
    var laid = cur.i % COLUMN.length;
    if (laid === 21) { // the Cretaceous-Paleogene boundary sits just below the Fort Union
      meteor = 1; g.score += 25; g.badge("impact");
      setTimeout(function () { g.shake = 16; g.flash("#fff1c8", 0.75); g.beep(60, 1, "sawtooth", 0.1, 25); g.banner("ASTEROID IMPACT! +25", "66 million years ago. Goodbye, dinosaurs", "#ff7a2f"); }, 620);
    }
    if (laid === 24) {
      g.score += 100; g.badge("column"); g.flash("#ffd34d", 0.5);
      g.banner("COLUMN COMPLETE! +100", "2.5 billion years of Wyoming. Go again!", "#6bff8f");
      for (var n = 0; n < 6; n++) (function (n) { setTimeout(function () { if (g.state !== "play") return; g.burst(A.rand(40, g.W - 40), g.camY + A.rand(80, 300), { c: ["#ff3d81", "#29e0ff", "#ffb627", "#6bff8f"], n: 40, spd: 300, life: 1.1 }); g.beep(400 + n * 140, 0.2, "triangle", 0.05, 900 + n * 140); }, n * 220); })(n);
    }
    next(g);
  }

  function update(g, dt) {
    if (g.pressed(" ", "ArrowDown", "Enter", "s") || g.taps.length) drop(g);
    if (g.state !== "play") return;
    cur.x += cur.v * dt;
    var under = stack[stack.length - 1];
    if (cur.x < under.x + under.w && cur.x + cur.w > under.x) cur.over = true;
    if (cur.x < -cur.w * 0.6 && cur.v < 0) cur.v = dirSpeed;
    if (cur.x > g.W - cur.w * 0.4 && cur.v > 0) cur.v = -dirSpeed;
    var want = Math.min(0, cur.y - 260);
    cam += (want - cam) * Math.min(1, dt * 5);
    chips.forEach(function (c) { c.vy += 900 * dt; c.y += c.vy * dt; c.x += c.vx * dt; });
    chips = chips.filter(function (c) { return c.y - cam < g.H + 60; });
    if (flash > 0) flash -= dt;
    g.camY = cam; sceneT += dt; if (meteor > 0) meteor = Math.max(0, meteor - dt * 1.6);
    for (var k = 0; k < 3; k++) { var to = hex(SCENES[scene][k + 1]); for (var z = 0; z < 3; z++) pal[k][z] += (to[z] - pal[k][z]) * Math.min(1, dt * 1.5); }
    stack.forEach(function (s) { if (s.drop > 0) s.drop = Math.max(0, s.drop - dt * 6); });
    g.hud = "Layers " + (stack.length - 1) + " · Now: " + bed(cur.i)[0] + (perfect >= 2 ? " · Perfect x" + perfect : "");
  }

  function drawBed(ctx, x, y, w, i) {
    var b = bed(i);
    ctx.fillStyle = b[1]; ctx.fillRect(x, y, w, LH);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, LH); ctx.clip();
    ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 1;
    var p = b[2];
    if (p === "dots") for (var k = 0; k < w / 6; k++) ctx.fillRect(x + k * 6 + (k % 2) * 2, y + 6 + (k % 3) * 6, 2, 2);
    else if (p === "lines") for (var j = 5; j < LH; j += 6) { ctx.beginPath(); ctx.moveTo(x, y + j); ctx.lineTo(x + w, y + j); ctx.stroke(); }
    else if (p === "brick") {
      for (var r = 0; r < 3; r++) {
        ctx.beginPath(); ctx.moveTo(x, y + r * 9); ctx.lineTo(x + w, y + r * 9); ctx.stroke();
        for (var c = (r % 2) * 10; c < w + 20; c += 20) { ctx.beginPath(); ctx.moveTo(x + c, y + r * 9); ctx.lineTo(x + c, y + r * 9 + 9); ctx.stroke(); }
      }
    } else for (var q = 0; q < w; q += 12) { ctx.beginPath(); ctx.moveTo(x + q, y + 6); ctx.lineTo(x + q + 6, y + 14); ctx.moveTo(x + q + 6, y + 6); ctx.lineTo(x + q, y + 14); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x, y + LH - 2, w, 2);
  }

  // Background creatures, drawn as silhouettes walking or swimming past. All face right.
  function creature(ctx, kind, x, y, t) {
    var i, leg = Math.sin(t * 3) * 6;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = ctx.strokeStyle = "rgba(8,6,14,.62)"; ctx.lineCap = ctx.lineJoin = "round";
    function line(w, pts) { ctx.lineWidth = w; ctx.beginPath(); pts.forEach(function (p, k) { if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }
    function curve(w, a) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(a[2], a[3], a[4], a[5]); ctx.stroke(); }
    function blob(a, b, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(a, b, rx, ry, rot || 0, 0, 7); ctx.fill(); }
    if (kind === "sauropod") {
      blob(0, -50, 46, 23); curve(15, [34, -58, 66, -78, 74, -122]); curve(9, [72, -118, 78, -132, 92, -128]); curve(11, [-40, -54, -82, -52, -122, -26]);
      line(11, [[-26, -38], [-26 + leg, 0]]); line(11, [[-12, -38], [-12 - leg, 0]]); line(11, [[20, -38], [20 + leg, 0]]); line(11, [[32, -38], [32 - leg, 0]]);
    } else if (kind === "rex") {
      blob(0, -52, 32, 17, -0.25); curve(15, [22, -60, 34, -74, 40, -82]); blob(52, -86, 19, 10, 0.05); line(5, [[42, -76], [64, -73 + Math.abs(leg) / 3]]); curve(12, [-26, -48, -56, -46, -88, -58]);
      line(12, [[-4, -42], [6 + leg, -20], [-2 + leg, 0], [8 + leg, 0]]); line(12, [[4, -42], [12 - leg, -20], [4 - leg, 0], [14 - leg, 0]]); line(4, [[26, -54], [34, -46], [38, -49]]);
    } else if (kind === "horse") {
      blob(0, -26, 20, 9); curve(8, [14, -28, 22, -36, 26, -42]); blob(32, -43, 9, 4.5, 0.4); curve(4, [-18, -28, -28, -24, -30, -14]);
      line(4, [[-14, -22], [-14 + leg, 0]]); line(4, [[-8, -22], [-8 - leg, 0]]); line(4, [[10, -22], [10 + leg, 0]]); line(4, [[15, -22], [15 - leg, 0]]);
    } else if (kind === "mammoth") {
      blob(0, -50, 38, 25, 0.08); blob(36, -66, 18, 18); blob(16, -72, 14, 10); curve(8, [48, -58, 58, -28, 50, -8]); ctx.strokeStyle = "rgba(255,250,235,.8)"; curve(4, [46, -50, 74, -26, 76, -52]); ctx.strokeStyle = "rgba(8,6,14,.62)";
      line(13, [[-24, -34], [-24 + leg / 2, 0]]); line(13, [[-8, -34], [-8 - leg / 2, 0]]); line(13, [[16, -34], [16 + leg / 2, 0]]); line(13, [[28, -34], [28 - leg / 2, 0]]);
    } else if (kind === "ichthyosaur") {
      blob(0, 0, 44, 13); line(6, [[36, 0], [66, 3]]); line(5, [[-38, 0], [-58, -18 + leg], [-52, 0], [-58, 18 + leg]]); line(9, [[2, -10], [-6, -24]]); line(8, [[16, 8], [6, 24 + leg]]);
    } else if (kind === "plesiosaur") {
      blob(0, 0, 34, 14); curve(10, [28, -4, 60, -10, 88, -26 + leg]); blob(93, -27 + leg, 9, 5, 0.1); curve(7, [-30, 0, -46, 2, -58, 8]); line(9, [[16, 8], [4, 32 + leg]]); line(8, [[-16, 8], [-32, 26 - leg]]);
    } else if (kind === "trilobite") {
      for (i = 0; i < 3; i++) { blob(-i * 50, i * 26, 15, 9); blob(12 - i * 50, i * 26, 8, 7); line(2, [[18 - i * 50, i * 26 - 2], [30 - i * 50, i * 26 - 8 + leg / 2]]); }
    } else if (kind === "swamp") {
      for (i = 0; i < 5; i++) { var sx = (i * 90 - x) % 450; line(6, [[sx, 0], [sx + 4, -90 - i * 9]]); for (var k = -3; k <= 3; k++) curve(4, [sx + 4, -90 - i * 9, sx + 4 + k * 11, -108 - i * 9, sx + 4 + k * 15, -84 - i * 9 + Math.sin(t + k) * 3]); }
    }
    ctx.restore();
  }

  function backdrop(g, ctx) {
    var S = SCENES[scene], t = g.t, hz = 300, i, kind = S[4], sea = /trilobite|ichthyosaur|plesiosaur/.test(kind);
    var sky = ctx.createLinearGradient(0, 0, 0, g.H);
    sky.addColorStop(0, rgb(pal[0])); sky.addColorStop(1, rgb(pal[1]));
    ctx.fillStyle = sky; ctx.fillRect(-20, -20, g.W + 40, g.H + 40);
    if (sea) {
      ctx.fillStyle = "rgba(255,255,255,.06)";
      for (i = 0; i < 4; i++) { var rx = ((i * 130 + t * 8) % 520) - 100; ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 40, 0); ctx.lineTo(rx + 130, g.H); ctx.lineTo(rx + 60, g.H); ctx.fill(); }
      ctx.fillStyle = "rgba(220,245,255,.35)";
      for (i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(A.hash(i, 3) * g.W + Math.sin(t + i) * 5, g.H - ((A.hash(i, 8) * 700 + t * (20 + i)) % 700), 1.5 + i % 3, 0, 7); ctx.fill(); }
      hz = 520;
    } else {
      ctx.fillStyle = kind === "volcano" || kind === "swamp" ? "rgba(255,150,90,.35)" : "rgba(255,246,214,.75)";
      ctx.beginPath(); ctx.arc(292, 130, 26, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(20,12,30,.28)"; ctx.beginPath(); ctx.moveTo(0, hz);
      for (i = 0; i <= g.W; i += 20) ctx.lineTo(i, hz - 40 - A.hash(i, scene) * (kind === "dunes" ? 14 : 70) - Math.sin(i / 60) * 18);
      ctx.lineTo(g.W, hz); ctx.fill();
    }
    ctx.fillStyle = rgb(pal[2]); ctx.beginPath(); ctx.moveTo(-10, g.H + 20);
    for (i = -10; i <= g.W + 10; i += 14) ctx.lineTo(i, hz + Math.sin(i / 50 + scene) * 9);
    ctx.lineTo(g.W + 10, g.H + 20); ctx.fill();
    if (kind === "volcano") {
      ctx.fillStyle = "#1c0a0c"; ctx.beginPath(); ctx.moveTo(200, hz + 10); ctx.lineTo(272, hz - 120); ctx.lineTo(300, hz - 120); ctx.lineTo(372, hz + 10); ctx.fill();
      ctx.fillStyle = "#ff7a2f"; ctx.fillRect(274, hz - 122, 24, 5);
      for (i = 0; i < 22; i++) { var a = (t * 0.7 + i / 22) % 1, vx = (A.hash(i, 5) - 0.5) * 130; ctx.globalAlpha = 1 - a; ctx.fillStyle = i % 2 ? "#ffb627" : "#ff5d2e"; ctx.fillRect(286 + vx * a, hz - 124 - 230 * a + 260 * a * a, 4, 4); }
      ctx.globalAlpha = 1;
    } else if (kind === "swamp") creature(ctx, kind, 0, hz + 10, t);
    else if (kind !== "dunes") {
      var span = g.W + 300, cx = (t * (sea ? 26 : 16) + 60) % span - 130;
      creature(ctx, kind, cx, sea ? 250 + Math.sin(t * 0.8) * 24 : hz + 16, t);
    }
    if (kind === "mammoth") { ctx.fillStyle = "rgba(255,255,255,.8)"; for (i = 0; i < 40; i++) ctx.fillRect((A.hash(i, 2) * 400 + t * 20) % 400 - 10, (A.hash(i, 6) * 600 + t * (40 + i)) % 600, 2, 2); }
    if (meteor > 0) {
      var m = 1 - meteor, mx = 380 - m * 330, my = -30 + m * 450;
      var tr = ctx.createLinearGradient(mx, my, mx + 130, my - 178); tr.addColorStop(0, "#fff"); tr.addColorStop(0.2, "#ffb627"); tr.addColorStop(1, "rgba(255,90,40,0)");
      ctx.strokeStyle = tr; ctx.lineWidth = 16; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 130, my - 178); ctx.stroke();
    }
    ctx.fillStyle = "rgba(6,4,12,.14)"; ctx.fillRect(-20, -20, g.W + 40, g.H + 40); // keep the stack readable
  }

  function draw(g, ctx) {
    backdrop(g, ctx);
    ctx.save(); ctx.translate(0, -cam);
    ctx.fillStyle = "#120d0b"; ctx.fillRect(-10, 586, g.W + 20, 400);
    stack.forEach(function (s) {
      drawBed(ctx, s.x, s.y + (s.drop || 0) * 3, s.w, s.i);
      if (s.ash) { ctx.fillStyle = "rgba(255,236,190,.85)"; ctx.fillRect(s.x, s.y + 1, s.w, 5); }
    });
    if (g.state === "play" || g.state === "pause") {
      if (cur.ash) { ctx.fillStyle = "rgba(255,211,77," + (0.25 + 0.15 * Math.sin(g.t * 14)) + ")"; ctx.fillRect(cur.x - 6, cur.y - 6, cur.w + 12, LH + 12); }
      drawBed(ctx, cur.x, cur.y, cur.w, cur.i);
      if (cur.ash) { ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 2; ctx.strokeRect(cur.x, cur.y, cur.w, LH); }
    }
    chips.forEach(function (c) { drawBed(ctx, c.x, c.y, c.w, c.i); });
    // formation labels on the right
    ctx.font = "7px 'Press Start 2P', monospace"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    stack.forEach(function (s, idx) {
      if (idx === 0 || idx > stack.length - 7) {
        ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillText(bed(s.i)[0].toUpperCase(), g.W - 6, s.y + LH / 2);
      }
    });
    ctx.restore();
    if (flash > 0) { ctx.fillStyle = "rgba(255,255,255," + flash * 0.4 + ")"; ctx.fillRect(0, 0, g.W, g.H); }
    if (g.state === "play" && cur) {
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 0, g.W, 26);
      ctx.fillStyle = bed(cur.i)[1]; ctx.fillRect(8, 8, 10, 10);
      ctx.fillStyle = "#fff"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(bed(cur.i)[0].toUpperCase(), 24, 13);
      if (sceneT < 5) {
        ctx.globalAlpha = Math.min(1, sceneT * 2, 5 - sceneT); ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, g.H - 30, g.W, 30);
        ctx.fillStyle = "#fff"; ctx.font = "13px 'IBM Plex Mono', monospace"; ctx.textAlign = "center"; ctx.fillText(SCENES[scene][5], g.W / 2, g.H - 14, g.W - 16); ctx.globalAlpha = 1;
      }
    }
  }

  Arcade.run({
    id: "strata-stack", title: "Strata Stack", w: 360, h: 600,
    how: "Build the Bighorn Basin's rock column from Precambrian granite up. Each bed slides across: press Space or tap to drop it. Anything hanging over the edge erodes away. Line up 3 perfect drops in a row and the bed grows back. Glowing ash falls pay triple.",
    music: { bpm: 112, root: 41, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 3, 4], bass: "0...4...0...4.2.", lead: "7.4.2.4.7...9...7.4.2.0.4......." , wave: "triangle" },
    badges: [
      { id: "three", n: "Conformable", d: "Lay three perfect beds in a row." },
      { id: "seven", n: "Laser level", d: "Lay seven perfect beds in a row." },
      { id: "ash", n: "Datable ash", d: "Land an ash fall perfectly." },
      { id: "impact", n: "K-Pg boundary", d: "Build past the asteroid impact." },
      { id: "column", n: "Full column", d: "Lay all 24 beds above the granite." }
    ],
    init: init, update: update, draw: draw
  });
})();
