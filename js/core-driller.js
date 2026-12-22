/* Core Driller: drill down through Wyoming's rock column for ore before the fuel runs out.
   Dynamite clears boulders, fossils hide in the formations that really hold them. */
(function () {
  var A = Arcade, T = 40, COLS = 10, BAND = 12;
  var FORMATIONS = [
    ["Quaternary alluvium", "#8a6f4e"], ["Wind River Fm.", "#a0573a"], ["Fort Union Fm.", "#7d7461"],
    ["Lance Fm.", "#86795c"], ["Lewis Shale", "#4f555c"], ["Mesaverde Gp.", "#a68b5b"],
    ["Cody Shale", "#555a5f"], ["Frontier Fm.", "#94845f"], ["Mowry Shale", "#3e4247"],
    ["Morrison Fm.", "#8f6d73"], ["Sundance Fm.", "#7f8a6e"], ["Chugwater Gp.", "#9c3f2c"],
    ["Tensleep Ss.", "#c4a06a"], ["Madison Ls.", "#8d989b"], ["Precambrian granite", "#7a5a5f"]
  ];
  // tile kinds
  var AIR = 0, DIRT = 1, ROCK = 2, GAS = 3, HE = 4, TNT = 5, FOSSIL = 6, ORE = 10;
  var ORES = [
    { n: "Copper", v: 10, c: "#d9824b", minBand: 0 },
    { n: "Silver", v: 25, c: "#dfe6ee", minBand: 2 },
    { n: "Gold", v: 50, c: "#ffd34d", minBand: 4 },
    { n: "Uranium", v: 80, c: "#9dff5a", minBand: 6 },
    { n: "Rare earths", v: 120, c: "#e07bff", minBand: 9 }
  ];
  // One fossil hides in each of these bands (index into FORMATIONS).
  var FOSSILS = {
    1: ["Dawn horse", "Eocene horse the size of a dog"], 3: ["Triceratops horn", "The Lance is famous for them"],
    6: ["Ammonite", "Coiled swimmer of the seaway"], 8: ["Fish scales", "The Mowry Shale is full of them"],
    9: ["Sauropod bone", "Giants of the Jurassic floodplain"], 10: ["Belemnite", "Squid-like Jurassic swimmer"],
    13: ["Crinoid stem", "Sea lily from a warm shallow sea"]
  };
  var world, p, cam, maxDepth, moveT, oreCount, chain, chainT, tnt, bones, lastBand;

  function band(r) { return A.clamp(Math.floor((r - 3) / BAND), 0, FORMATIONS.length - 1); }
  function gen(r) {
    var row = [];
    for (var c = 0; c < COLS; c++) {
      if (r < 3) { row.push(AIR); continue; }
      var b = band(r), x = Math.random();
      if (x < 0.04 + b * 0.012) row.push(GAS);
      else if (x < 0.10 + b * 0.022) row.push(ROCK);
      else if (x < 0.135 + b * 0.004) row.push(HE);
      else if (x < 0.22 + b * 0.006) {
        var ok = ORES.filter(function (o) { return o.minBand <= b; });
        var i = ok.length - 1;
        while (i > 0 && Math.random() < 0.55) i--;
        row.push(ORE + ORES.indexOf(ok[i]));
      } else row.push(DIRT);
    }
    if (r >= 3) {
      var into = (r - 3) % BAND;
      if (FOSSILS[band(r)] && into === 6 && r < 3 + BAND * FORMATIONS.length) row[A.irand(0, COLS - 1)] = FOSSIL;
      if (into === 10 && Math.random() < 0.6) row[A.irand(0, COLS - 1)] = TNT;
    }
    if (r === 3) row[4] = DIRT; // spud-in spot
    return row;
  }
  function tile(c, r) {
    while (world.length <= r) world.push(gen(world.length));
    return world[r][c];
  }

  function init(g) {
    world = []; for (var r = 0; r < 30; r++) world.push(gen(r));
    p = { c: 4, r: 2, x: 4 * T, y: 2 * T, dir: 2, fuel: 100, spin: 0 };
    cam = 0; maxDepth = 0; moveT = 0; oreCount = 0;
    chain = 0; chainT = 0; tnt = 3; bones = 0; lastBand = 0;
    g.hud = "Fuel 100 · Depth 0 m";
  }

  function collect(g, k, c, r) {
    var x = c * T + 20, y = r * T + 20;
    if (k >= ORE) {
      var o = ORES[k - ORE];
      chain = chainT > 0 ? Math.min(5, chain + 1) : 1; chainT = 2.5;
      g.score += o.v * chain; oreCount++;
      g.pop(o.n + " +" + o.v * chain + (chain > 1 ? " ×" + chain : ""), x, y - 14, o.c, 9 + chain);
      g.burst(x, y, { c: [o.c, "#fff"], n: 10 + chain * 3, spd: 190 });
      g.beep(520 + (k - ORE) * 160 + chain * 60, 0.1, "square", 0.04, 1040 + (k - ORE) * 200 + chain * 90);
      if (chain === 5) g.badge("vein");
    } else if (k === FOSSIL) {
      var f = FOSSILS[band(r)];
      bones++; g.score += 200;
      g.banner(f[0].toUpperCase() + " +200", f[1], "#f3e3c0");
      g.burst(x, y, { c: ["#f3e3c0", "#ffb627"], n: 30, spd: 240 }); g.ring(x, y, "#f3e3c0", 80);
      [523, 659, 784].forEach(function (n, i) { setTimeout(function () { g.beep(n, 0.14, "triangle", 0.06); }, i * 90); });
      if (bones === 3) g.badge("bones");
    } else if (k === TNT) {
      tnt = Math.min(5, tnt + 1);
      g.pop("Dynamite +1", x, y - 14, "#ff5d5d"); g.beep(440, 0.1, "square", 0.04, 880);
    } else if (k === HE) {
      p.fuel = Math.min(100, p.fuel + 30);
      g.pop("Helium +30 fuel", x, y - 14, "#7fe9ff"); g.burst(x, y, { c: "#7fe9ff", n: 12, g: -200 });
      g.beep(880, 0.12, "triangle", 0.05, 1320);
    }
  }

  // Blast a circle two tiles out. Gas pockets caught in it go off too, for points instead of a kick.
  function blast(g) {
    if (tnt <= 0) { g.beep(110, 0.08, "square", 0.03); g.pop("No dynamite", p.x + 20, p.y - 8, "#ff5d5d"); return; }
    tnt--;
    var queue = [[p.c, p.r, 2]], done = {}, gas = 0;
    while (queue.length) {
      var q = queue.shift();
      for (var r = Math.max(3, q[1] - q[2]); r <= q[1] + q[2]; r++) for (var c = Math.max(0, q[0] - q[2]); c <= Math.min(COLS - 1, q[0] + q[2]); c++) {
        if ((c - q[0]) * (c - q[0]) + (r - q[1]) * (r - q[1]) > q[2] * q[2] + 1 || done[c + "," + r]) continue;
        done[c + "," + r] = 1;
        var k = tile(c, r);
        if (k === AIR) continue;
        world[r][c] = AIR;
        g.burst(c * T + 20, r * T + 20, { c: FORMATIONS[band(r)][1], n: 4, spd: 260, size: 6, glow: false });
        if (k === GAS) { gas++; g.score += 40; g.pop("BOOM +40", c * T + 20, r * T, "#d7a6ff"); queue.push([c, r, 1]); }
        else collect(g, k, c, r);
      }
    }
    if (gas >= 2) g.badge("boom");
    g.shake = 14; g.freeze = 0.07; g.flash("#ffd98a", 0.45);
    g.ring(p.x + 20, p.y + 20, "#ffb627", 130);
    g.burst(p.x + 20, p.y + 20, { c: ["#fff4c2", "#ffb627", "#ff5d2e"], n: 50, spd: 420, size: 7 });
    g.beep(70, 0.6, "sawtooth", 0.1, 25);
  }

  function tryMove(g, dc, dr) {
    var nc = p.c + dc, nr = p.r + dr;
    if (nc < 0 || nc >= COLS || nr < 2) return;
    var k = tile(nc, nr);
    p.dir = dc < 0 ? 3 : dc > 0 ? 1 : dr < 0 ? 0 : 2;
    if (k === ROCK) { g.beep(90, 0.06, "square", 0.03); moveT = 0.12; return; }
    if (dr < 0 && k !== AIR) return; // can only climb back up open hole
    var b = band(nr);
    if (k === AIR) p.fuel -= 0.25;
    else p.fuel -= 0.7 + b * 0.12;
    if (k === GAS) {
      p.fuel -= 18; g.shake = 9;
      g.pop("Gas kick! −18 fuel", nc * T + 20, nr * T, "#ff5d73");
      g.burst(nc * T + 20, nr * T + 20, { c: ["#d7a6ff", "#ff5d73"], n: 26, g: -120 });
      g.beep(80, 0.35, "sawtooth", 0.06, 40);
    } else if (k !== DIRT && k !== AIR) collect(g, k, nc, nr);
    else if (k === DIRT) g.beep(140 + Math.random() * 40, 0.03, "triangle", 0.02);
    if (k !== AIR) g.burst(nc * T + 20, nr * T + 20, { c: FORMATIONS[band(nr)][1], n: 6, spd: 120, dir: Math.atan2(-dr, -dc), spread: 0.8, glow: false, life: 0.45 });
    world[nr][nc] = AIR;
    p.c = nc; p.r = nr;
    var depth = (p.r - 2) * 3;
    if (depth > maxDepth) { g.score += (depth - maxDepth) * 2; maxDepth = depth; }
    var nb = band(Math.max(3, p.r));
    if (nb > lastBand) {
      lastBand = nb; g.heat(nb / 11);
      if (nb >= 8) g.badge("mowry");
      if (nb === FORMATIONS.length - 1) {
        g.score += 1000; g.badge("basement");
        g.banner("BASEMENT ROCK! +1000", "You drilled the whole column", "#ff9db0");
        g.flash("#ff9db0", 0.4); g.shake = 8;
      }
    }
    moveT = 0.11;
    if (p.fuel <= 0) { p.fuel = 0; g.end("Out of fuel at " + depth + " m, in the " + FORMATIONS[band(p.r)][0] + ". " + oreCount + " ore samples."); }
  }

  function update(g, dt) {
    moveT -= dt; p.spin += dt * 20; chainT -= dt;
    var tap = g.taps[0];
    if (tap && tap.y > g.H - 76 && tap.x < 90) { blast(g); tap = null; g.pointer.down = false; }
    if (g.pressed(" ", "x")) blast(g);
    if (tap) { // tap relative to drill
      var dx = tap.x - (p.x + 20), dy = tap.y - (p.y - cam + 20);
      if (Math.abs(dx) > Math.abs(dy)) tryMove(g, dx < 0 ? -1 : 1, 0); else tryMove(g, 0, dy < 0 ? -1 : 1);
    } else if (moveT <= 0) {
      if (g.down("ArrowLeft", "a")) tryMove(g, -1, 0);
      else if (g.down("ArrowRight", "d")) tryMove(g, 1, 0);
      else if (g.down("ArrowDown", "s")) tryMove(g, 0, 1);
      else if (g.down("ArrowUp", "w")) tryMove(g, 0, -1);
    }
    if (g.pointer.down && moveT <= 0 && !tap) {
      var px = g.pointer.x - (p.x + 20), py = g.pointer.y - (p.y - cam + 20);
      if (Math.abs(px) > 24 || Math.abs(py) > 24) {
        if (Math.abs(px) > Math.abs(py)) tryMove(g, px < 0 ? -1 : 1, 0); else tryMove(g, 0, py < 0 ? -1 : 1);
      }
    }
    p.x += (p.c * T - p.x) * Math.min(1, dt * 18);
    p.y += (p.r * T - p.y) * Math.min(1, dt * 18);
    var target = Math.max(0, p.y - g.H * 0.42);
    cam += (target - cam) * Math.min(1, dt * 6);
    g.camY = cam;
    if (g.state === "play") g.hud = "Fuel " + Math.ceil(p.fuel) + " · Depth " + maxDepth + " m · Dynamite " + tnt + " · " + FORMATIONS[band(Math.max(3, p.r))][0];
  }

  var clock = 0;
  function drawTile(ctx, k, c, r, x, y) {
    if (k === AIR) {
      if (r >= 3) { ctx.fillStyle = "#120d0b"; ctx.fillRect(x, y, T, T); }
      return;
    }
    var col = FORMATIONS[band(r)][1];
    ctx.fillStyle = col; ctx.fillRect(x, y, T, T);
    // speckle texture
    for (var i = 0; i < 6; i++) {
      var hx = A.hash(c * 7 + i, r * 13), hy = A.hash(r * 5 + i, c * 11);
      ctx.fillStyle = i % 2 ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.12)";
      ctx.fillRect(x + hx * 36, y + hy * 36, 3, 3);
    }
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(x, y + T - 2, T, 2);
    if (k === ROCK) {
      ctx.fillStyle = "#3a3d42"; ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
      ctx.fillStyle = "#555a61"; ctx.fillRect(x + 6, y + 6, 14, 10); ctx.fillRect(x + 20, y + 20, 13, 12);
      ctx.fillStyle = "#24262a"; ctx.fillRect(x + 3, y + T - 6, T - 6, 3);
    } else if (k === GAS) {
      ctx.fillStyle = "rgba(120,60,140,.55)"; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
      ctx.fillStyle = "#d7a6ff";
      [[12, 14, 4], [26, 22, 5], [16, 28, 3]].forEach(function (b) {
        ctx.beginPath(); ctx.arc(x + b[0], y + b[1], b[2], 0, 7); ctx.fill();
      });
    } else if (k === HE) {
      ctx.fillStyle = "#0e3946"; ctx.fillRect(x + 6, y + 6, T - 12, T - 12);
      ctx.fillStyle = "#7fe9ff"; ctx.font = "bold 13px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("He", x + 20, y + 21);
    } else if (k === TNT) {
      ctx.fillStyle = "#c8323c"; ctx.fillRect(x + 8, y + 12, 7, 20); ctx.fillRect(x + 17, y + 12, 7, 20); ctx.fillRect(x + 26, y + 12, 7, 20);
      ctx.fillStyle = "#f3ecdf"; ctx.fillRect(x + 7, y + 19, 27, 5);
      ctx.strokeStyle = "#f3ecdf"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 20, y + 12); ctx.quadraticCurveTo(x + 22, y + 4, x + 30, y + 6); ctx.stroke();
    } else if (k === FOSSIL) {
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x + 4, y + 4, T - 8, T - 8);
      ctx.strokeStyle = "#f3e3c0"; ctx.lineWidth = 3.5; ctx.beginPath();
      for (var a = 0; a < 15; a += 0.4) ctx.lineTo(x + 20 + Math.cos(a) * a * 0.95, y + 20 + Math.sin(a) * a * 0.95);
      ctx.stroke();
    } else if (k >= ORE) {
      var o = ORES[k - ORE];
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x + 7, y + 8, 26, 24);
      ctx.fillStyle = o.c;
      ctx.beginPath(); ctx.moveTo(x + 20, y + 7); ctx.lineTo(x + 32, y + 18); ctx.lineTo(x + 26, y + 33); ctx.lineTo(x + 13, y + 33); ctx.lineTo(x + 8, y + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath(); ctx.moveTo(x + 20, y + 9); ctx.lineTo(x + 26, y + 17); ctx.lineTo(x + 17, y + 17); ctx.closePath(); ctx.fill();
      var tw = Math.sin(clock * 3 + c * 2.1 + r * 1.3);
      if (tw > 0.75) { ctx.fillStyle = "#fff"; var z = (tw - 0.75) * 24; ctx.fillRect(x + 28 - z, y + 11, z * 2, 1.5); ctx.fillRect(x + 27.2, y + 11.7 - z, 1.5, z * 2); }
    }
  }

  function draw(g, ctx) {
    clock = g.t;
    var sky = ctx.createLinearGradient(0, 0, 0, 3 * T - cam);
    sky.addColorStop(0, "#1a1f4a"); sky.addColorStop(1, "#e07a4b");
    ctx.fillStyle = "#120d0b"; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, g.W + 20, Math.max(0, 3 * T - cam) + 10);
    // mountains on the horizon
    if (cam < 3 * T) {
      ctx.fillStyle = "#2b2140";
      ctx.beginPath(); ctx.moveTo(0, 3 * T - cam);
      [[40, 70], [90, 40], [150, 80], [220, 30], [290, 75], [350, 45], [400, 70]].forEach(function (m) { ctx.lineTo(m[0], m[1] - cam); });
      ctx.lineTo(400, 3 * T - cam); ctx.fill();
      // rig
      ctx.strokeStyle = "#ffb627"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(150, 3 * T - cam); ctx.lineTo(172, 1.2 * T - cam); ctx.lineTo(194, 3 * T - cam);
      ctx.moveTo(156, 2.6 * T - cam); ctx.lineTo(188, 2.6 * T - cam); ctx.moveTo(162, 2.2 * T - cam); ctx.lineTo(182, 2.2 * T - cam); ctx.stroke();
    }
    var r0 = Math.floor(cam / T), r1 = r0 + Math.ceil(g.H / T) + 1;
    for (var r = r0; r <= r1; r++) {
      for (var c = 0; c < COLS; c++) drawTile(ctx, tile(c, r), c, r, c * T, r * T - cam);
      if (r >= 3 && (r - 3) % BAND === 0) {
        ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, r * T - cam, g.W, 16);
        ctx.fillStyle = "#ffe2a8"; ctx.font = "10px 'Press Start 2P', monospace"; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText(FORMATIONS[band(r)][0].toUpperCase(), 6, r * T - cam + 3);
      }
    }
    var x = p.x, y = p.y - cam;
    // the deeper you go, the more you rely on the headlamp
    var dark = A.clamp((cam - 200) / 2600, 0, 0.86);
    if (dark > 0) {
      var reach = 230 - dark * 60 + Math.sin(g.t * 9) * 3;
      var lamp = ctx.createRadialGradient(x + 20, y + 20, 40, x + 20, y + 20, reach);
      lamp.addColorStop(0, "rgba(6,3,10,0)"); lamp.addColorStop(1, "rgba(6,3,10," + dark + ")");
      ctx.fillStyle = lamp; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    }
    // drill
    ctx.save(); ctx.translate(x + 20, y + 20); ctx.rotate([ -Math.PI / 2, 0, Math.PI / 2, Math.PI ][p.dir]);
    ctx.fillStyle = "#ffb627"; ctx.fillRect(-14, -11, 20, 22);
    ctx.fillStyle = "#5b3c00"; ctx.fillRect(-10, -6, 8, 12);
    ctx.fillStyle = "#cfd6dd";
    ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(19, 0); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#6e7780"; ctx.lineWidth = 2;
    var s = (p.spin % 6) - 3;
    ctx.beginPath(); ctx.moveTo(8 + s, -7); ctx.lineTo(12 + s, 7); ctx.stroke();
    ctx.restore();
    // fuel gauge
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(8, g.H - 22, g.W - 16, 14);
    ctx.fillStyle = p.fuel > 30 ? "#6bff8f" : p.fuel > 15 ? "#ffb627" : "#ff3d81";
    ctx.fillRect(10, g.H - 20, (g.W - 20) * p.fuel / 100, 10);
    ctx.fillStyle = "#fff"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillText("FUEL", g.W - 14, g.H - 15);
    // dynamite button
    ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(8, g.H - 66, 74, 36);
    ctx.strokeStyle = tnt ? "#ff5d5d" : "#4a3b44"; ctx.lineWidth = 2; ctx.strokeRect(8, g.H - 66, 74, 36);
    for (var d = 0; d < 5; d++) { ctx.fillStyle = d < tnt ? "#ff5d5d" : "#3a2a30"; ctx.fillRect(16 + d * 12, g.H - 60, 7, 14); }
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "7px 'Press Start 2P', monospace"; ctx.fillText("SPACE", 45, g.H - 38);
    if (chain > 1 && chainT > 0) {
      ctx.fillStyle = "#ffb627"; ctx.font = "12px 'Press Start 2P', monospace"; ctx.textAlign = "right"; ctx.fillText("×" + chain, g.W - 12, g.H - 46);
      ctx.fillRect(g.W - 12 - 50 * chainT / 2.5, g.H - 34, 50 * chainT / 2.5, 4);
    }
    if (p.fuel < 20 && g.state === "play" && Math.floor(g.t * 5) % 2) {
      ctx.fillStyle = "#ff3d81"; ctx.font = "11px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.fillText("LOW FUEL", g.W / 2, g.H - 40);
    }
  }

  Arcade.run({
    id: "core-driller", title: "Core Driller", w: 400, h: 600,
    how: "Drill down through Wyoming's rock column. Grab ore for points and helium for fuel. Blast boulders and gas pockets with dynamite (Space). Grab ore quickly to chain up to ×5, and dig for fossils.",
    music: { bpm: 104, root: 45, scale: [0, 3, 5, 7, 10], chords: [0, 0, 3, 1], bass: "0..0..2.0..0.32.", lead: "4...2..3....2...5...4..2...." + "...." },
    badges: [
      { id: "vein", n: "Mother lode", d: "Chain five ores in a row for a ×5." },
      { id: "bones", n: "Bone hunter", d: "Dig up three fossils in one run." },
      { id: "boom", n: "Fire in the hole", d: "Set off two gas pockets with one stick of dynamite." },
      { id: "mowry", n: "Mowry or bust", d: "Reach the Mowry Shale." },
      { id: "basement", n: "Basement tenant", d: "Drill all the way to Precambrian granite." }
    ],
    init: init, update: update, draw: draw
  });
})();
