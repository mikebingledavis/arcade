/* Strata Stack: lay down Wyoming's rock column one bed at a time. Drop each layer on the one below. */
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
  var stack, cur, cam, chips, perfect, dirSpeed, flash;

  function bed(i) { return COLUMN[i % COLUMN.length]; }
  function init(g) {
    stack = [{ x: 90, w: 180, y: 560, i: 0 }];
    cam = 0; chips = []; perfect = 0; flash = 0;
    next(g);
  }
  function next(g) {
    var top = stack[stack.length - 1], i = stack.length;
    dirSpeed = Math.min(380, 150 + i * 9);
    cur = { x: i % 2 ? -top.w : g.W, w: top.w, y: top.y - LH, i: i, v: i % 2 ? dirSpeed : -dirSpeed };
  }
  function drop(g) {
    var top = stack[stack.length - 1];
    var l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
    if (r - l <= 0) {
      chips.push({ x: cur.x, y: cur.y, w: cur.w, i: cur.i, vy: 0, vx: 0 });
      g.end("That bed missed the stack. You laid down " + (stack.length - 1) + " layers, up to the " + bed(stack.length - 1)[0] + ".");
      return;
    }
    if (Math.abs(cur.x - top.x) <= 5) {
      cur.x = top.x; perfect++; flash = 0.35;
      if (perfect >= 3) { cur.w = Math.min(200, cur.w + 8); cur.x = Math.max(0, cur.x - 4); }
      g.score += 2 + Math.min(perfect, 8);
      g.beep(520 + perfect * 70, 0.12, "triangle", 0.05, 900 + perfect * 70);
    } else {
      perfect = 0;
      if (cur.x < l) chips.push({ x: cur.x, y: cur.y, w: l - cur.x, i: cur.i, vy: 0, vx: -40 });
      if (cur.x + cur.w > r) chips.push({ x: r, y: cur.y, w: cur.x + cur.w - r, i: cur.i, vy: 0, vx: 40 });
      cur.x = l; cur.w = r - l;
      g.score += 1;
      g.beep(300, 0.08, "square", 0.035, 240);
    }
    stack.push({ x: cur.x, w: cur.w, y: cur.y, i: cur.i });
    next(g);
  }

  function update(g, dt) {
    if (g.pressed(" ", "ArrowDown", "Enter", "s") || g.taps.length) drop(g);
    if (g.state !== "play") return;
    cur.x += cur.v * dt;
    if (cur.x < -cur.w * 0.6 && cur.v < 0) cur.v = dirSpeed;
    if (cur.x > g.W - cur.w * 0.4 && cur.v > 0) cur.v = -dirSpeed;
    var want = Math.min(0, cur.y - 260);
    cam += (want - cam) * Math.min(1, dt * 5);
    chips.forEach(function (c) { c.vy += 900 * dt; c.y += c.vy * dt; c.x += c.vx * dt; });
    chips = chips.filter(function (c) { return c.y - cam < g.H + 60; });
    if (flash > 0) flash -= dt;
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

  function draw(g, ctx) {
    var sky = ctx.createLinearGradient(0, 0, 0, g.H);
    sky.addColorStop(0, "#1b1640"); sky.addColorStop(1, "#5c2b4f");
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    ctx.fillStyle = "rgba(255,255,255,.6)";
    for (var s = 0; s < 30; s++) ctx.fillRect(A.hash(s, 1) * g.W, ((A.hash(s, 4) * 700 - cam * 0.2) % 700 + 700) % 700 - 100, 2, 2);
    ctx.save(); ctx.translate(0, -cam);
    ctx.fillStyle = "#120d0b"; ctx.fillRect(-10, 586, g.W + 20, 400);
    stack.forEach(function (s) { drawBed(ctx, s.x, s.y, s.w, s.i); });
    if (g.state === "play" || g.state === "pause") drawBed(ctx, cur.x, cur.y, cur.w, cur.i);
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
    }
  }

  Arcade.run({
    id: "strata-stack", title: "Strata Stack", w: 360, h: 600,
    how: "Build the Bighorn Basin's rock column from Precambrian granite up. Each bed slides across: press Space or tap to drop it. Anything hanging over the edge erodes away. Line up 3 perfect drops in a row and the bed grows back.",
    init: init, update: update, draw: draw
  });
})();
