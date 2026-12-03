/* Core Driller: drill down through Wyoming's rock column for ore before the fuel runs out. */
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
  var AIR = 0, DIRT = 1, ROCK = 2, GAS = 3, HE = 4, ORE = 10;
  var ORES = [
    { n: "Copper", v: 10, c: "#d9824b", minBand: 0 },
    { n: "Silver", v: 25, c: "#dfe6ee", minBand: 2 },
    { n: "Gold", v: 50, c: "#ffd34d", minBand: 4 },
    { n: "Uranium", v: 80, c: "#9dff5a", minBand: 6 },
    { n: "Rare earths", v: 120, c: "#e07bff", minBand: 9 }
  ];
  var world, p, cam, pops, maxDepth, moveT, oreCount;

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
    cam = 0; pops = []; maxDepth = 0; moveT = 0; oreCount = 0;
    g.hud = "Fuel 100 · Depth 0 m";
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
      pops.push({ x: nc * T + 20, y: nr * T, s: "Gas kick! −18 fuel", c: "#ff5d73", t: 1.2 });
      g.beep(80, 0.35, "sawtooth", 0.06, 40);
    } else if (k === HE) {
      p.fuel = Math.min(100, p.fuel + 30);
      pops.push({ x: nc * T + 20, y: nr * T, s: "Helium +30 fuel", c: "#7fe9ff", t: 1 });
      g.beep(880, 0.12, "triangle", 0.05, 1320);
    } else if (k >= ORE) {
      var o = ORES[k - ORE];
      g.score += o.v; oreCount++;
      pops.push({ x: nc * T + 20, y: nr * T, s: o.n + " +" + o.v, c: o.c, t: 1 });
      g.beep(520 + (k - ORE) * 160, 0.1, "square", 0.04, 1040 + (k - ORE) * 200);
    } else if (k === DIRT) g.beep(140 + Math.random() * 40, 0.03, "triangle", 0.02);
    world[nr][nc] = AIR;
    p.c = nc; p.r = nr;
    var depth = (p.r - 2) * 3;
    if (depth > maxDepth) { g.score += (depth - maxDepth) * 2; maxDepth = depth; }
    moveT = 0.11;
    if (p.fuel <= 0) { p.fuel = 0; g.end("Out of fuel at " + depth + " m, in the " + FORMATIONS[band(p.r)][0] + ". " + oreCount + " ore samples."); }
  }

  function update(g, dt) {
    moveT -= dt; p.spin += dt * 20;
    var tap = g.taps[0];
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
    pops.forEach(function (q) { q.t -= dt; q.y -= dt * 30; });
    pops = pops.filter(function (q) { return q.t > 0; });
    if (g.state === "play") g.hud = "Fuel " + Math.ceil(p.fuel) + " · Depth " + maxDepth + " m · " + FORMATIONS[band(Math.max(3, p.r))][0];
  }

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
    } else if (k >= ORE) {
      var o = ORES[k - ORE];
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x + 7, y + 8, 26, 24);
      ctx.fillStyle = o.c;
      ctx.beginPath(); ctx.moveTo(x + 20, y + 7); ctx.lineTo(x + 32, y + 18); ctx.lineTo(x + 26, y + 33); ctx.lineTo(x + 13, y + 33); ctx.lineTo(x + 8, y + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath(); ctx.moveTo(x + 20, y + 9); ctx.lineTo(x + 26, y + 17); ctx.lineTo(x + 17, y + 17); ctx.closePath(); ctx.fill();
    }
  }

  function draw(g, ctx) {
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
    // drill
    var x = p.x, y = p.y - cam;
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
    pops.forEach(function (q) {
      ctx.globalAlpha = Math.min(1, q.t * 2); ctx.fillStyle = q.c; ctx.textAlign = "center";
      ctx.font = "9px 'Press Start 2P', monospace"; ctx.fillText(q.s, A.clamp(q.x, 80, g.W - 80), q.y - cam);
      ctx.globalAlpha = 1;
    });
  }

  Arcade.run({
    id: "core-driller", title: "Core Driller", w: 400, h: 600,
    how: "Drill down through Wyoming's rock column. Grab ore for points and helium for fuel. Gray boulders can't be drilled, and purple gas pockets cost fuel. Deeper rock pays more.",
    init: init, update: update, draw: draw
  });
})();
