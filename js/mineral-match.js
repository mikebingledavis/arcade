/* Mineral Match: a memory game with real mineral facts. Clear the tray before the clock runs out.
   A UV lamp shows every card for a moment, and some minerals really do glow under it. */
(function () {
  var A = Arcade;
  var MINERALS = [
    { n: "Quartz", c: "#e9e4f5", s: "prism", f: "Hardness 7. Scratches glass." },
    { n: "Talc", c: "#cfe3c4", s: "flake", f: "Hardness 1. The softest mineral." },
    { n: "Galena", c: "#8d97a3", s: "cube", f: "Lead ore. Breaks into perfect cubes." },
    { n: "Pyrite", c: "#e2c044", s: "cube", f: "Fool's gold. Harder than real gold." },
    { n: "Calcite", c: "#f4d9a8", s: "rhomb", uv: "#ff7a4a", f: "Fizzes in acid. Hardness 3." },
    { n: "Malachite", c: "#2fa56a", s: "blob", f: "Green copper carbonate." },
    { n: "Azurite", c: "#2f5fd0", s: "blob", f: "Blue copper carbonate." },
    { n: "Jade", c: "#5bbf7a", s: "blob", f: "Nephrite jade is Wyoming's state gem." },
    { n: "Fluorite", c: "#a66bff", s: "octa", uv: "#6a7bff", f: "Hardness 4. Often glows under UV." },
    { n: "Gypsum", c: "#f2efe6", s: "flake", f: "Hardness 2. You can scratch it with a fingernail." },
    { n: "Uraninite", c: "#3a3a33", s: "cube", f: "Uranium ore, mined in Wyoming." },
    { n: "Trona", c: "#efe7d2", s: "prism", f: "Soda ash. Wyoming has the world's largest deposit." },
    { n: "Agate", c: "#d86b4a", s: "band", uv: "#5dff6a", f: "Banded chalcedony. Sweetwater agates glow under UV." },
    { n: "Garnet", c: "#9c1f34", s: "octa", f: "Wyoming has garnets in Precambrian gneiss." },
    { n: "Bentonite", c: "#c8c19c", s: "blob", f: "Swelling clay. Wyoming leads U.S. production." },
    { n: "Feldspar", c: "#f0b8a0", s: "rhomb", f: "Hardness 6. The most common mineral in Earth's crust." }
  ];
  var cards, cols, rows, first, second, wait, round, clock, matched, cursor, fact, moves, deal, kb = false, streak, lamps, uv, clear, twinkle;

  function layout(g) {
    var sizes = [[4, 3], [4, 4], [4, 5], [5, 6]];
    var s = sizes[Math.min(round - 1, sizes.length - 1)];
    cols = s[0]; rows = s[1];
    var pairs = cols * rows / 2;
    var pool = MINERALS.slice().sort(function () { return Math.random() - 0.5; }).slice(0, pairs);
    var deck = pool.concat(pool).sort(function () { return Math.random() - 0.5; });
    cards = deck.map(function (m, i) { return { m: m, up: false, done: false, flip: 0, i: i }; });
    first = second = null; wait = 0; matched = 0; cursor = 0; deal = 0.6;
    clock = 30 + pairs * 4.5; clear = 0; lamps = Math.min(3, lamps + 1); uv = 0;
  }
  function init(g) { round = 1; moves = 0; fact = null; streak = 0; lamps = 0; twinkle = 0; layout(g); }

  function geom(g) {
    var top = 40, pad = 8, cw = (g.W - pad * (cols + 1)) / cols, ch = (g.H - top - 50 - pad * (rows + 1)) / rows;
    return { top: top, pad: pad, cw: cw, ch: ch };
  }
  function cardAt(g, x, y) {
    var G = geom(g);
    for (var i = 0; i < cards.length; i++) {
      var c = i % cols, r = Math.floor(i / cols);
      var cx = G.pad + c * (G.cw + G.pad), cy = G.top + G.pad + r * (G.ch + G.pad);
      if (x >= cx && x <= cx + G.cw && y >= cy && y <= cy + G.ch) return i;
    }
    return -1;
  }
  function centre(g, i) {
    var G = geom(g);
    return { x: G.pad + (i % cols) * (G.cw + G.pad) + G.cw / 2, y: G.top + G.pad + Math.floor(i / cols) * (G.ch + G.pad) + G.ch / 2 };
  }
  function lamp(g) {
    if (uv > 0 || deal > 0 || clear > 0) return;
    if (lamps <= 0) { g.beep(110, 0.08, "square", 0.03); return; }
    lamps--; uv = 1.5; g.flash("#7a3dff", 0.35); g.beep(180, 0.5, "sawtooth", 0.05, 900);
  }
  function flip(g, i) {
    if (i < 0 || wait > 0 || deal > 0 || clear > 0 || uv > 0) return;
    var cd = cards[i];
    if (cd.up || cd.done) return;
    cd.up = true;
    g.beep(600, 0.04, "triangle", 0.03);
    if (!first) { first = cd; return; }
    second = cd; moves++;
    if (first.m === second.m) {
      first.done = second.done = true; matched++;
      streak++;
      var x = Math.min(5, streak), won = (50 + Math.round(clock) + (first.m.uv ? 50 : 0)) * x;
      g.score += won; clock += 2;
      [first, second].forEach(function (q) { var o = centre(g, q.i); g.burst(o.x, o.y, { c: [q.m.uv || q.m.c, "#fff"], n: 16 + x * 4, spd: 200 }); g.ring(o.x, o.y, q.m.uv || q.m.c, 60); });
      var at = centre(g, second.i);
      g.pop("+" + won + (x > 1 ? " ×" + x : "") + (first.m.uv ? " GLOWS!" : ""), at.x, at.y - 20, first.m.uv || "#ffd34d", 9 + x);
      if (first.m.uv) g.badge("glow");
      if (streak === 3) { lamps = Math.min(3, lamps + 1); g.pop("+1 UV LAMP", g.W - 60, 50, "#b98aff"); g.badge("streak"); }
      fact = { m: first.m, t: 2.6 };
      g.beep(700, 0.08, "square", 0.04, 1400);
      first = second = null;
      if (matched === cards.length / 2) {
        g.score += Math.round(clock) * 5;
        clear = 1.5; g.flash("#ffd34d", 0.35);
        g.banner("TRAY CLEARED!", "Time bonus +" + Math.round(clock) * 5, "#6bff8f");
        if (round === 1 && moves <= 10) g.badge("sharp");
        if (round >= 3) g.badge("curator");
        g.beep(880, 0.3, "triangle", 0.05, 1760);
      }
    } else { wait = 0.8; streak = 0; g.beep(200, 0.1, "square", 0.03, 160); }
  }

  function update(g, dt) {
    twinkle += dt; if (uv > 0) uv -= dt;
    if (clear > 0) { clear -= dt; if (clear <= 0) { round++; layout(g); g.heat((round - 1) / 4); } }
    if (deal > 0) deal -= dt;
    else if (clear <= 0 && uv <= 0) clock -= dt;
    if (g.pressed("u")) lamp(g);
    if (wait > 0) { wait -= dt; if (wait <= 0) { first.up = second.up = false; first = second = null; } }
    if (fact) { fact.t -= dt; if (fact.t <= 0) fact = null; }
    cards.forEach(function (c) { c.flip += ((c.up || c.done ? 1 : 0) - c.flip) * Math.min(1, dt * 14); });
    if (g.taps.length) kb = false;
    if (g.pressed("ArrowLeft", "a", "ArrowRight", "d", "ArrowUp", "w", "ArrowDown", "s")) kb = true;
    g.taps.forEach(function (t) { if (t.y < 40 && t.x > g.W - 84) lamp(g); else flip(g, cardAt(g, t.x, t.y)); });
    if (g.pressed("ArrowLeft", "a")) cursor = (cursor + cards.length - 1) % cards.length;
    if (g.pressed("ArrowRight", "d")) cursor = (cursor + 1) % cards.length;
    if (g.pressed("ArrowUp", "w")) cursor = (cursor - cols + cards.length) % cards.length;
    if (g.pressed("ArrowDown", "s")) cursor = (cursor + cols) % cards.length;
    if (g.pressed(" ", "Enter")) flip(g, cursor);
    g.hud = "Round " + round + " · Pairs " + matched + "/" + cards.length / 2 + " · Streak ×" + Math.max(1, Math.min(5, streak)) + " · UV lamp " + lamps;
    if (clock <= 0) { clock = 0; g.end("Time ran out in round " + round + ". You matched " + matched + " pairs this round."); }
  }

  function crystal(ctx, m, x, y, s) {
    ctx.fillStyle = m.c; ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (m.s === "cube") { ctx.rect(x - s * .5, y - s * .35, s * .8, s * .8); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - s * .5, y - s * .35); ctx.lineTo(x - s * .2, y - s * .6); ctx.lineTo(x + s * .6, y - s * .6); ctx.lineTo(x + s * .3, y - s * .35); ctx.closePath(); ctx.globalAlpha = .8; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + s * .3, y - s * .35); ctx.lineTo(x + s * .6, y - s * .6); ctx.lineTo(x + s * .6, y + s * .2); ctx.lineTo(x + s * .3, y + s * .45); ctx.closePath(); ctx.globalAlpha = .6; ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; return; }
    if (m.s === "prism") { ctx.moveTo(x, y - s * .75); ctx.lineTo(x + s * .3, y - s * .4); ctx.lineTo(x + s * .3, y + s * .6); ctx.lineTo(x - s * .3, y + s * .6); ctx.lineTo(x - s * .3, y - s * .4); }
    else if (m.s === "octa") { ctx.moveTo(x, y - s * .7); ctx.lineTo(x + s * .55, y); ctx.lineTo(x, y + s * .7); ctx.lineTo(x - s * .55, y); }
    else if (m.s === "rhomb") { ctx.moveTo(x - s * .2, y - s * .55); ctx.lineTo(x + s * .65, y - s * .55); ctx.lineTo(x + s * .2, y + s * .55); ctx.lineTo(x - s * .65, y + s * .55); }
    else if (m.s === "flake") { ctx.ellipse(x, y, s * .6, s * .4, -0.3, 0, 7); }
    else if (m.s === "band") { ctx.ellipse(x, y, s * .6, s * .5, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(255,240,220,.8)"; for (var k = 1; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x, y, s * .6 - k * s * .13, s * .5 - k * s * .11, 0, 0, 7); ctx.stroke(); } return; }
    else { ctx.moveTo(x - s * .5, y); ctx.bezierCurveTo(x - s * .6, y - s * .6, x + s * .2, y - s * .7, x + s * .5, y - s * .2); ctx.bezierCurveTo(x + s * .8, y + s * .3, x + s * .1, y + s * .7, x - s * .3, y + s * .5); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.arc(x - s * .12, y - s * .2, s * .08, 0, 7); ctx.fill();
  }

  function draw(g, ctx) {
    ctx.fillStyle = "#1a1410"; ctx.fillRect(-10, -10, g.W + 20, g.H + 20);
    ctx.fillStyle = "#2a1f17"; for (var i = 0; i < g.H; i += 18) ctx.fillRect(0, i, g.W, 1);
    // timer bar
    var G = geom(g), full = 30 + cards.length / 2 * 4.5;
    ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(8, 12, g.W - 98, 16);
    ctx.fillStyle = clock / full > .3 ? "#6bff8f" : "#ff3d81"; ctx.fillRect(10, 14, (g.W - 102) * A.clamp(clock / full, 0, 1), 12);
    ctx.fillStyle = "#fff"; ctx.font = "8px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("ROUND " + round + "  ·  " + Math.ceil(clock) + "s", (g.W - 82) / 2, 21);
    // UV lamp button
    ctx.fillStyle = lamps ? "#2a1450" : "#1d1726"; ctx.fillRect(g.W - 82, 6, 74, 28);
    ctx.strokeStyle = lamps ? "#b98aff" : "#4a3b5c"; ctx.lineWidth = 2; ctx.strokeRect(g.W - 82, 6, 74, 28);
    ctx.fillStyle = lamps ? "#e3d1ff" : "#6e6080"; ctx.fillText("UV ×" + lamps, g.W - 45, 21);
    cards.forEach(function (cd, idx) {
      var c = idx % cols, r = Math.floor(idx / cols);
      var x = G.pad + c * (G.cw + G.pad), y = G.top + G.pad + r * (G.ch + G.pad);
      var d = deal > 0 ? Math.max(0, deal - 0.6 + idx * 0.02) : 0;
      y += d * 300;
      var sc = Math.abs(Math.cos(cd.flip * Math.PI)), showFace = cd.flip > 0.5;
      var w = G.cw * Math.max(0.04, sc);
      var cx = x + (G.cw - w) / 2;
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(cx + 3, y + 4, w, G.ch);
      if (uv > 0 && !showFace) { // fluorescence: every card shows through, and the real glowers blaze
        var glow = cd.m.uv || "#5a3d8f", k = Math.min(1, uv * 3, (1.5 - uv) * 6);
        ctx.fillStyle = "#120726"; ctx.fillRect(cx, y, w, G.ch);
        ctx.globalAlpha = k; ctx.shadowColor = glow; ctx.shadowBlur = cd.m.uv ? 24 : 6;
        crystal(ctx, { c: cd.m.uv || "#8f7ab8", s: cd.m.s }, x + G.cw / 2, y + G.ch * 0.42, Math.min(G.cw, G.ch) * 0.48);
        ctx.shadowBlur = 0; ctx.fillStyle = cd.m.uv || "#c9b6ea"; ctx.font = (G.cw < 70 ? 6 : 7) + "px 'Press Start 2P', monospace"; ctx.fillText(cd.m.n.toUpperCase(), x + G.cw / 2, y + G.ch - 10, G.cw - 4);
        ctx.globalAlpha = 1; ctx.strokeStyle = glow; ctx.lineWidth = 2; ctx.strokeRect(cx + 1, y + 1, w - 2, G.ch - 2);
      } else if (showFace) {
        ctx.fillStyle = cd.done ? "#2b3a2a" : "#f3ecdf"; ctx.fillRect(cx, y, w, G.ch);
        if (sc > 0.3) {
          ctx.save(); ctx.beginPath(); ctx.rect(cx, y, w, G.ch); ctx.clip();
          crystal(ctx, cd.m, x + G.cw / 2, y + G.ch * 0.42, Math.min(G.cw, G.ch) * 0.48);
          ctx.fillStyle = cd.done ? "#b6ffb0" : "#2a1f17"; ctx.font = (G.cw < 70 ? 6 : 7) + "px 'Press Start 2P', monospace";
          ctx.fillText(cd.m.n.toUpperCase(), x + G.cw / 2, y + G.ch - 10);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#6e3b26"; ctx.fillRect(cx, y, w, G.ch);
        ctx.strokeStyle = "#ffb627"; ctx.lineWidth = 2; ctx.strokeRect(cx + 4, y + 4, Math.max(0, w - 8), G.ch - 8);
        var sh = ((twinkle * 150 + (c + r) * -46) % 900 + 900) % 900 - 60; // a glint sweeps across the tray
        if (sh < G.cw && sc > 0.9) { ctx.save(); ctx.beginPath(); ctx.rect(cx, y, w, G.ch); ctx.clip(); ctx.fillStyle = "rgba(255,226,168,.22)"; ctx.beginPath(); ctx.moveTo(x + sh, y); ctx.lineTo(x + sh + 18, y); ctx.lineTo(x + sh + 2, y + G.ch); ctx.lineTo(x + sh - 16, y + G.ch); ctx.fill(); ctx.restore(); }
        if (sc > 0.4) { ctx.fillStyle = "#ffb627"; ctx.font = "14px 'Press Start 2P', monospace"; ctx.fillText("?", x + G.cw / 2, y + G.ch / 2); }
      }
      if (idx === cursor && g.state === "play" && kb) {
        ctx.strokeStyle = "#29e0ff"; ctx.lineWidth = 3; ctx.strokeRect(x - 3, y - 3, G.cw + 6, G.ch + 6);
      }
    });
    if (fact) {
      ctx.globalAlpha = Math.min(1, fact.t * 2);
      ctx.fillStyle = "rgba(0,0,0,.8)"; ctx.fillRect(0, g.H - 46, g.W, 46);
      ctx.fillStyle = fact.m.c; ctx.font = "8px 'Press Start 2P', monospace"; ctx.fillText(fact.m.n.toUpperCase(), g.W / 2, g.H - 33);
      ctx.fillStyle = "#fff"; ctx.font = "12px 'IBM Plex Mono', monospace"; ctx.fillText(fact.m.f, g.W / 2, g.H - 15);
      ctx.globalAlpha = 1;
    }
  }

  Arcade.run({
    id: "mineral-match", title: "Mineral Match", w: 420, h: 600,
    how: "Flip two cards at a time to find matching minerals, and learn a fact about each one. Clear the tray before the clock runs out. Each round adds more cards. Tap cards, or use the arrow keys and Space. Stuck? Switch on the UV lamp (U) to see every card for a moment.",
    music: { bpm: 96, root: 50, scale: [0, 2, 4, 7, 9], chords: [0, 2, 3, 1], bass: "0.....2...0.....", lead: "0.2.4.5.7.5.4.2.0...4...7......." , wave: "triangle" },
    badges: [
      { id: "streak", n: "Good eye", d: "Match three pairs in a row." },
      { id: "glow", n: "Night collector", d: "Match a mineral that glows under UV." },
      { id: "sharp", n: "Hand sample ace", d: "Clear round one in ten moves or fewer." },
      { id: "curator", n: "Museum curator", d: "Clear round three." }
    ],
    init: init, update: update, draw: draw
  });
})();
