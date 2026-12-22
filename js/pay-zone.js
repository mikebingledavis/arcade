/* Pay Zone: you are the wellsite geologist geosteering a horizontal oil well.
   Read the gamma-ray log, the cuttings and the mud gas, and keep the bit inside
   a thin reservoir you can't see ahead of you. Then frac it and count the oil. */
(function () {
  "use strict";
  var A = Arcade, R = A.rand, CL = A.clamp, HS = A.hash;
  var W = 960, H = 540, SW = 680, SH = 372, GRY = 376, GRH = 80, MLY = 460, MLH = 42, TKY = 506, PX = 690;
  var PXX = 0.46, D2R = Math.PI / 180, LAG = 150, KICK = 3.2;
  var PIX = '"Press Start 2P", monospace', MONO = '"IBM Plex Mono", Consolas, monospace';

  var WELLS = [
    { name: "Turner Sandstone", short: "Turner", basin: "Powder River Basin", county: "Converse County, WY", lith: "Sandstone",
      th: 30, len: 5000, faults: 0, und: 6, dip: 0.8, drift: 0.25, err: 3, need: 60, speed: 95, tvd: 10400,
      fact: "The Turner is a Cretaceous sandstone inside the Carlile Shale. Horizontal Turner wells helped drive the Powder River Basin's oil revival in the 2010s." },
    { name: "Parkman Sandstone", short: "Parkman", basin: "Powder River Basin", county: "Campbell County, WY", lith: "Sandstone",
      th: 26, len: 6000, faults: 1, und: 9, dip: 1.2, drift: 0.3, err: 4, need: 62, speed: 104, tvd: 7600,
      fact: "The Parkman is a Late Cretaceous shoreface sandstone in the Mesaverde Formation, one of several stacked sandstone targets in the basin." },
    { name: "Niobrara Chalk", short: "Niobrara", basin: "Powder River Basin", county: "Converse County, WY", lith: "Chalk",
      th: 22, len: 7000, faults: 2, und: 11, dip: 1.4, drift: 0.35, err: 5, need: 65, speed: 112, tvd: 11200,
      fact: "The Niobrara is chalk and marl laid down in the Western Interior Seaway. Operators steer for the cleaner chalk benches, which show up as low gamma." },
    { name: "Codell Sandstone", short: "Codell", basin: "DJ Basin", county: "Laramie County, WY", lith: "Sandstone",
      th: 17, len: 7500, faults: 2, und: 11, dip: 1.4, drift: 0.4, err: 6, need: 65, speed: 118, tvd: 8100,
      fact: "The Codell is a thin sandstone just below the Fort Hays Limestone at the base of the Niobrara. The steering window is often under 20 feet." },
    { name: "Frontier Formation", short: "Frontier", basin: "Powder River Basin", county: "Natrona County, WY", lith: "Sandstone",
      th: 18, len: 8500, faults: 3, und: 13, dip: 1.8, drift: 0.45, err: 6, need: 68, speed: 124, tvd: 9800,
      fact: "The Frontier's Wall Creek sandstones were deposited by deltas building into the Cretaceous seaway. Wyoming's Salt Creek field has produced from them for over a century." },
    { name: "Shannon Sandstone", short: "Shannon", basin: "Powder River Basin", county: "Johnson County, WY", lith: "Sandstone",
      th: 15, len: 9000, faults: 3, und: 14, dip: 2, drift: 0.5, err: 7, need: 70, speed: 130, tvd: 8900,
      fact: "The Shannon formed as sand ridges on an ancient shelf, wrapped in marine shale. Thin, patchy sand bodies make it a classic geosteering test." }
  ];
  var FLAVOR = [
    "Company man: \"Where are we in the zone, geo?\"",
    "Directional driller: \"Ready for your call.\"",
    "3:12 AM. Coffee number six.",
    "Toolpusher: \"Rig's running smooth. Keep it in the pay.\"",
    "MWD hand: \"Survey's in.\"",
    "A pronghorn wanders past the pad.",
    "Wind gusting 45 mph on location. Classic Wyoming.",
    "Mud logger: \"Next sample tray is up.\"",
    "Geology office on the phone: \"Send the updated cross-section.\"",
    "Night crew change. The new driller wants to know where the zone is.",
    "Somebody microwaved fish in the doghouse again."
  ];

  var s, G;

  function wellFor(n) {
    var b = WELLS[n % WELLS.length], loop = Math.floor(n / WELLS.length), w = {}, k, i;
    for (k in b) w[k] = b[k];
    if (loop) {
      w.th = Math.max(11, b.th - 3 * loop); w.faults += loop; w.err += 2 * loop; w.und += 2 * loop;
      w.drift += 0.1 * loop; w.speed += 8 * loop; w.need = Math.min(80, b.need + 4 * loop); w.infill = loop;
    }
    w.p = [R(0, 6.3), R(0, 6.3), R(0, 6.3), R(0, 6.3)];
    w.l1 = R(260, 380); w.l2 = R(115, 170);
    w.dipS = (Math.random() < 0.5 ? -1 : 1) * Math.tan(w.dip * D2R);
    w.fx = []; w.ft = []; w.sfx = [];
    var a = 1800, span = w.len - 500 - a;
    for (i = 0; i < w.faults; i++) {
      var fx = a + span * (i + R(0.2, 0.8)) / w.faults;
      w.fx.push(fx); w.ft.push((Math.random() < 0.5 ? -1 : 1) * w.th * R(0.4, 0.85)); w.sfx.push(fx + R(-90, 90));
    }
    if (w.lith === "Chalk") { w.zc = "#a9a290"; w.zc2 = "#cfc7b0"; } else { w.zc = "#a8772f"; w.zc2 = "#cf9a45"; }
    return w;
  }

  // ---------- the hidden earth ----------
  function struct(x) {
    var w = s.w;
    return w.dipS * x + w.und * (0.62 * Math.sin(x / w.l1 + w.p[0]) + 0.38 * Math.sin(x / w.l2 + w.p[1]));
  }
  function top(x) {
    var v = struct(x), w = s.w;
    for (var i = 0; i < w.fx.length; i++) if (x >= w.fx[i]) v += w.ft[i];
    return v;
  }
  function thick(x) { return s.w.th * (1 + 0.14 * Math.sin(x / 520 + s.w.p[2])); }
  function smooth(e) { e = CL(e, 0, 1); return e * e * (3 - 2 * e); }
  // What seismic thinks: smeared faults and a wandering depth error.
  function seisTop(x) {
    var w = s.w, v = struct(x) + w.err * (0.6 * Math.sin(x / 610 + w.p[3]) + 0.4 * Math.sin(x / 233 + w.p[0] * 2));
    for (var i = 0; i < w.fx.length; i++) v += w.ft[i] * smooth((x - w.sfx[i] + 170) / 340);
    return v;
  }
  function zoneAt(x, y) {
    var t = top(x), b = t + thick(x), r = (y - t) / (b - t);
    return { z: y < t ? -1 : y > b ? 1 : 0, r: r, t: t, b: b };
  }
  function grAt(x, y) {
    var q = zoneAt(x, y), n = (HS(Math.floor(x / 8), 7) - 0.5) * 12;
    if (q.z < 0) {
      var d = q.t - y, v = 118 + 34 * Math.exp(-d / 6);
      if (Math.abs(d - 30) < 2) v = 192;
      return v + n;
    }
    if (q.z > 0) return 98 + 9 * Math.sin((y - q.b) * 0.7) + n;
    var c = 2 * q.r - 1;
    return 34 + 42 * c * c + n * 0.6;
  }

  // ---------- setup ----------
  function startWell() {
    var w = s.w = wellFor(s.n);
    s.pxY = CL(100 / w.th, 3, 6);
    s.x = 0; s.inc = 78 + R(-1, 1); s.y = top(0) - 88;
    s.samples = []; s.nextSample = 0;
    s.landed = false; s.landX = 0; s.tot = 0; s.inZ = 0; s.sweet = 0; s.slide = 0; s.fi = 0; s.faultsHit = 0;
    s.camY = s.y; s.tick = 0; s.sparks = []; s.gas = 30; s.gr = grAt(0, s.y); s.z = -1; s.sw = false;
    s.msg = null; s.log = []; s.flavorT = 9; s.outT = 0; s.asked = false; s.lastZ = -1; s.mode = "ROTATING";
    s.phase = "brief"; s.pt = 0; s.stages = null;
    s.run = 0; s.runBonus = 0; s.bonus = 0; s.kick = null; s.kicks = []; s.kickOk = 0;
    var nk = Math.min(3, 1 + Math.floor(s.n / 2));
    for (var k = 0; k < nk; k++) s.kicks.push(2200 + (w.len - 2900) * (k + R(0.15, 0.85)) / nk);
    G.hud = "Well " + (s.n + 1) + " · " + w.name + " · " + w.basin;
  }
  function init(g) {
    G = g;
    s = { n: 0, total: 0 };
    startWell();
  }
  function say(t, col, quiet) {
    if (!quiet) s.msg = { t: t, c: col || "#ffb627", age: 0 };
    s.log.push({ t: t, c: col || "#b3a9b9" });
    if (s.log.length > 4) s.log.shift();
  }

  // ---------- update ----------
  function advanceKey(g) { return g.pressed(" ", "Enter") || g.taps.length > 0; }

  function update(g, dt) {
    s.pt += dt;
    if (s.msg) s.msg.age += dt;
    if (s.phase === "brief") {
      if (s.pt > 0.4 && advanceKey(g)) {
        s.phase = "drill"; s.pt = 0;
        g.hud = "Well " + (s.n + 1) + " · " + s.w.name + " · keep " + s.w.need + "% of the lateral in zone";
        say("Drilling the curve at " + s.inc.toFixed(0) + "°. Watch for the hot marker bed, then land in the " + s.w.short + ".", "#29e0ff");
        g.beep(196, 0.25, "sawtooth", 0.05, 392);
      }
      return;
    }
    if (s.phase === "drill") return drill(g, dt);
    if (s.phase === "frac") return frac(g, dt);
    if (s.phase === "report" && s.pt > 0.6 && advanceKey(g)) {
      if (s.pass) { s.n++; startWell(); }
      else g.end("You kept " + s.pct + "% of the " + s.w.short + " lateral in zone, and the operator needed " + s.w.need +
        "%. Wells completed: " + s.n + ". Total oil: " + g.score.toLocaleString() + " barrels.");
    }
  }

  function drill(g, dt) {
    var w = s.w;
    var bsy = (s.y - s.camY) * s.pxY + SH / 2;
    var pu = g.pointer.down && g.pointer.x < SW && g.pointer.y < SH;
    var up = g.down("ArrowUp", "w") || (pu && g.pointer.y < bsy - 4);
    var dn = g.down("ArrowDown", "s") || (pu && g.pointer.y > bsy + 4);
    var sliding = up !== dn;
    var dx = w.speed * (sliding ? 0.7 : 1) * dt;
    if (sliding) { s.inc += (up ? 1 : -1) * 5 * dx / 100; s.slide += dx; s.mode = up ? "SLIDING ▲" : "SLIDING ▼"; }
    else s.mode = "ROTATING";
    // The bottom-hole assembly wanders on its own while rotating.
    s.inc += w.drift * Math.sin(s.x / 650 + w.p[3]) * dx / 100;
    s.inc = CL(s.inc, 70, 110);
    s.x += dx;
    s.y += dx * Math.cos(s.inc * D2R) / Math.sin(s.inc * D2R);

    // Gas kick: shut the well in before the bubble reaches the surface.
    if (!s.kick && s.kicks.length && s.x >= s.kicks[0]) {
      s.kicks.shift(); s.kick = { t: KICK };
      say("GAS KICK! The pits are gaining. Shut the well in!", "#ff3d81");
    }
    if (s.kick) {
      var was = s.kick.t; s.kick.t -= dt; s.gas = Math.min(320, s.gas + 420 * dt);
      if (Math.floor(was * 5) !== Math.floor(s.kick.t * 5)) g.beep(Math.floor(was * 5) % 2 ? 880 : 620, 0.12, "square", 0.05);
      if (g.pressed(" ", "Enter") || g.taps.some(function (t) { return Math.abs(t.x - SW / 2) < 150 && Math.abs(t.y - 318) < 32; })) {
        var fast = s.kick.t > KICK - 1.2, got = fast ? 400 : 250;
        s.kick = null; s.bonus += got; g.score += got; s.kickOk++;
        g.pop("WELL SHUT IN +" + got + " BBL", SW / 2, 290, "#6bff8f", 13); g.flash("#6bff8f", 0.25); g.ring(SW * 0.6, bsy, "#6bff8f", 90);
        say(fast ? "Shut in fast. Textbook well control." : "Kick circulated out. Drill ahead.", "#6bff8f");
        g.beep(523, 0.2, "square", 0.05, 1047); g.badge("kick");
      } else if (s.kick.t <= 0) {
        s.kick = null; g.shake = 18; g.flash("#ff7a2f", 0.7); g.freeze = 0.1;
        var lost = Math.min(g.score, 300); g.score -= lost; s.bonus -= lost;
        s.inc += (Math.random() < 0.5 ? -1 : 1) * 3;
        g.burst(SW * 0.6, bsy, { c: ["#ff5d2e", "#ffb627", "#fff4c2"], n: 60, spd: 420, life: 0.9 });
        say("Too slow! The kick knocked your angle off and cost " + lost + " barrels.", "#ff3d81"); g.beep(60, 0.7, "sawtooth", 0.1, 25);
      }
    }
    while (s.fi < w.fx.length && s.x >= w.fx[s.fi]) {
      s.fi++; s.faultsHit++; g.shake = 9; g.flash("#fff", 0.2);
      g.beep(90, 0.4, "sawtooth", 0.08, 40);
      say("FAULT! The gamma just jumped. Are you high or low now? Read the log.", "#ff3d81");
    }
    var q = zoneAt(s.x, s.y);
    s.gr = grAt(s.x, s.y); s.z = q.z; s.sw = q.z === 0 && q.r > 0.25 && q.r < 0.75;
    var gasT = q.z === 0 ? (s.sw ? 260 : 140) : (q.z < 0 ? 38 : 24);
    s.gas += (gasT + (HS(Math.floor(s.x / 20), 3) - 0.5) * 70 - s.gas) * Math.min(1, dt * 2);

    if (!s.landed) {
      if (q.z === 0 || s.x > 2000) {
        s.landed = true; s.landX = s.x;
        if (q.z === 0) {
          g.burst(SW * 0.6, bsy, { c: ["#6bff8f", "#fff"], n: 34 }); g.ring(SW * 0.6, bsy, "#6bff8f", 100); g.badge("land");
          say("LANDED in the " + w.short + "! The lateral starts now. Stay in zone.", "#6bff8f");
          [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { g.beep(f, 0.12, "square", 0.05); }, i * 90); });
        } else say("Missed the landing. The lateral clock is running. Find the zone!", "#ffb627");
      }
    } else {
      s.tot += dx;
      if (q.z === 0) s.inZ += dx;
      if (s.sw) s.sweet += dx;
      if (q.z === 0) {
        s.run += dx;
        if (s.run >= (s.runBonus + 1) * 1000) {
          s.runBonus++; var rb = 100 * s.runBonus; s.bonus += rb; g.score += rb;
          g.pop((s.runBonus * 1000).toLocaleString() + " FT STREAK +" + rb, SW * 0.5, bsy - 46, "#ffd34d", 11);
          g.burst(SW * 0.6, bsy, { c: ["#ffd34d", "#6bff8f"], n: 22 }); g.beep(700 + s.runBonus * 90, 0.15, "triangle", 0.05, 1400);
          if (s.runBonus === 3) g.badge("streak");
        }
      } else { s.run = 0; s.runBonus = 0; }
      g.heat(q.z === 0 ? 0.4 + Math.min(0.5, s.run / 5000) : 0.2);
      if (q.z !== s.lastZ) {
        if (q.z === 0) { g.beep(880, 0.08, "triangle", 0.05); setTimeout(function () { g.beep(1320, 0.1, "triangle", 0.05); }, 80); if (s.outT > 1.2) say("Back in zone. Nice steering.", "#6bff8f"); }
        else { g.beep(300, 0.18, "triangle", 0.06, 200); }
      }
      if (q.z !== 0) {
        s.outT += dt;
        if (s.outT > 2.5 && !s.asked) { s.asked = true; say("Company man: \"Geo, are we high or LOW?!\"", "#ff3d81"); }
      } else { s.outT = 0; s.asked = false; }
    }
    s.lastZ = q.z;

    while (s.x >= s.nextSample) {
      s.samples.push({ x: s.nextSample, y: s.y, gr: s.gr, gas: s.gas, z: q.z, sw: s.sw });
      s.nextSample += 10;
    }

    // Geiger-style clicks: more gamma, more clicks.
    s.tick += dt * Math.max(0, s.gr - 30) / 5.5;
    var n = 0;
    while (s.tick >= 1) { s.tick -= 1; if (n++ < 3) g.beep(1500 + R(0, 700), 0.01, "square", 0.012); }

    if (!sliding || Math.random() < 0.5) {
      var bx = SW * 0.6;
      s.sparks.push({ x: bx, y: bsy, vx: R(-160, -40), vy: R(-90, 90), life: R(0.2, 0.5) });
    }
    for (var i = s.sparks.length - 1; i >= 0; i--) {
      var p = s.sparks[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) s.sparks.splice(i, 1);
    }

    s.flavorT -= dt;
    if (s.flavorT <= 0) {
      s.flavorT = R(9, 15);
      var line = (s.sw && Math.random() < 0.4) ? "Mud logger: \"Great oil stain in the samples. Bright fluorescence.\"" : A.pick(FLAVOR);
      say(line, "#b3a9b9", true);
    }
    s.camY += (s.y - s.camY) * Math.min(1, dt * 2.5);
    if (s.x >= w.len) beginFrac(g);
  }

  function beginFrac(g) {
    s.phase = "frac"; s.pt = 0;
    var lat = s.x - s.landX, n = Math.max(8, Math.round(lat / 380)), L = lat / n, i, j;
    s.stages = [];
    for (i = 0; i < n; i++) {
      var x1 = s.x - i * L, x0 = x1 - L, cin = 0, csw = 0, c = 0;
      for (j = Math.floor(x0 / 10); j < Math.floor(x1 / 10) && j < s.samples.length; j++) {
        c++; if (s.samples[j].z === 0) cin++; if (s.samples[j].sw) csw++;
      }
      var inF = c ? cin / c : 0, swF = c ? csw / c : 0;
      s.stages.push({ x0: x0, x1: x1, inF: inF, swF: swF, bbl: Math.round(L * (inF * 2.2 + swF * 1.6) * (1 + 0.12 * s.n)), t: -1 });
    }
    s.fired = 0; s.wellBbl = 0;
    var y0 = 1e9, y1 = -1e9;
    for (i = 0; i < s.samples.length; i += 5) {
      var sm = s.samples[i], t = top(sm.x);
      y0 = Math.min(y0, sm.y, t); y1 = Math.max(y1, sm.y, t + thick(sm.x));
    }
    var pad = Math.max(12, (60 - (y1 - y0)) / 2);
    s.fy0 = y0 - pad; s.fy1 = y1 + pad;
    s.pct = s.tot ? Math.round(s.inZ / s.tot * 100) : 0;
    s.swPct = s.tot ? Math.round(s.sweet / s.tot * 100) : 0;
    s.pass = s.pct >= s.w.need;
    g.hud = "Completion crew on location: " + n + "-stage frac, toe to heel";
    say("TD! " + Math.round(lat).toLocaleString() + " ft lateral. Rigging up the frac crew.", "#ffb627");
    g.beep(392, 0.3, "triangle", 0.06, 784);
  }

  function frac(g, dt) {
    var skip = advanceKey(g) && s.pt > 0.3;
    for (var i = 0; i < s.stages.length; i++) {
      var st = s.stages[i];
      if (st.t >= 0) st.t += dt;
      else if (skip || s.pt > 0.9 + i * 0.28) {
        st.t = 0; s.fired++; s.wellBbl += st.bbl; g.score += st.bbl;
        if (st.inF > 0.5) {
          var mid = s.samples[Math.min(s.samples.length - 1, Math.floor((st.x0 + st.x1) / 20))];
          g.burst(30 + mid.x / s.x * (W - 60), 80 + (mid.y - s.fy0) / (s.fy1 - s.fy0) * 300, { c: ["#ffb627", "#ff7a2f", "#fff4c2"], n: 14, spd: 260 });
          g.beep(140 + st.inF * 300, 0.25, "sawtooth", 0.05, 900); g.shake = Math.max(g.shake, 2 + st.inF * 3); }
        else g.beep(120, 0.2, "triangle", 0.04, 70);
      }
    }
    if (s.fired === s.stages.length) {
      if (s.doneT === undefined) s.doneT = s.pt;
      if (s.pt - s.doneT > 1.4 || (skip && s.pt - s.doneT > 0.2)) {
        s.phase = "report"; s.pt = 0; s.doneT = undefined;
        g.hud = s.pass ? "Well " + (s.n + 1) + " complete. On to the next pad." : "Well " + (s.n + 1) + " came in under target.";
        if (s.pass) {
          g.badge("well"); if (s.pct >= 95) g.badge("ace"); if (s.n >= 2) g.badge("pad");
          for (var b = 0; b < 4; b++) g.burst(160 + b * 215, 130, { c: ["#6bff8f", "#ffb627", "#29e0ff"], n: 26, spd: 300, life: 1.2 });
        }
        if (s.pass) [659, 784, 988, 1319].forEach(function (f, k) { setTimeout(function () { g.beep(f, 0.14, "square", 0.05); }, k * 110); });
        else g.beep(220, 0.6, "sawtooth", 0.05, 110);
      }
    }
  }

  // ---------- drawing helpers ----------
  function txt(c, t, x, y, font, col, align) {
    c.font = font; c.fillStyle = col; c.textAlign = align || "left"; c.fillText(t, x, y);
  }
  function wrap(c, t, x, y, maxW, lh, font, col) {
    c.font = font; c.fillStyle = col; c.textAlign = "left";
    var words = t.split(" "), line = "", yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (c.measureText(test).width > maxW && line) { c.fillText(line, x, yy); line = words[i]; yy += lh; }
      else line = test;
    }
    if (line) c.fillText(line, x, yy);
    return yy + lh;
  }
  function grColor(v) { return v < 65 ? "#e8b64a" : v < 100 ? "#8a9a5b" : "#5d776c"; }
  function camX() { return s.x - SW * 0.6 / PXX; }
  function sx(x) { return (x - camX()) * PXX; }
  function sy(y) { return (y - s.camY) * s.pxY + SH / 2; }

  function earthColumn(c, px, wx, wpx, fy, h, scale) {
    var w = s.w, t = top(wx), th = thick(wx), b = t + th, yt = fy(t), yb = fy(b);
    c.fillStyle = "#2a2438"; c.fillRect(px, 0, wpx, yt);
    c.fillStyle = "#6e3f85"; c.fillRect(px, fy(t - 31.5), wpx, 3 * scale);
    c.fillStyle = w.zc; c.fillRect(px, yt, wpx, yb - yt);
    c.fillStyle = w.zc2; c.fillRect(px, fy(t + th * 0.25), wpx, th * 0.5 * scale);
    c.fillStyle = "#313b45"; c.fillRect(px, yb, wpx, h - yb);
    // texture: sand grains in the zone, flakes in the shale
    var hx = Math.floor(wx / 9);
    for (var k = 0; k < 4; k++) {
      var hv = HS(hx, k * 31 + 5), yy = t - 45 + hv * (th + 90), Y = fy(yy);
      var inz = yy > t && yy < b;
      c.fillStyle = inz ? "rgba(60,35,10,.45)" : "rgba(255,255,255,.07)";
      if (inz) c.fillRect(px + HS(hx, k) * wpx, Y, 1.5, 1.5);
      else c.fillRect(px, Y, wpx, 1);
    }
  }

  // ---------- drill screen ----------
  function drawSection(c) {
    var w = s.w, cx = camX(), bx = sx(s.x), by = sy(s.y), i;
    c.save(); c.beginPath(); c.rect(0, 0, SW, SH); c.clip();
    c.fillStyle = "#07060c"; c.fillRect(0, 0, SW, SH);
    for (var px = 0; px < bx; px += 3) earthColumn(c, px, cx + px / PXX, 3, sy, SH, s.pxY);

    // revealed faults
    c.setLineDash([5, 5]); c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 1.5;
    for (i = 0; i < s.fi; i++) {
      var fxs = sx(w.fx[i]);
      if (fxs > -10 && fxs < bx) { c.beginPath(); c.moveTo(fxs + 8, 0); c.lineTo(fxs - 8, SH); c.stroke(); txt(c, "F", fxs + 4, 14, "10px " + PIX, "#fff"); }
    }
    c.setLineDash([]);

    // seismic ahead of the bit
    c.fillStyle = "#0b0912"; c.fillRect(bx, 0, SW - bx, SH);
    var refl = [
      { o: -52, a: 0.25, col: "80,140,255" }, { o: -42, a: 0.3, col: "255,70,90" }, { o: -31, a: 0.7, col: "255,70,90" },
      { o: -20, a: 0.25, col: "80,140,255" }, { o: -10, a: 0.3, col: "255,70,90" }, { o: 0, a: 1, col: "255,70,90" },
      { base: 1, o: 0, a: 1, col: "80,140,255" }, { base: 1, o: 9, a: 0.35, col: "255,70,90" },
      { base: 1, o: 19, a: 0.3, col: "80,140,255" }, { base: 1, o: 31, a: 0.25, col: "255,70,90" }, { base: 1, o: 44, a: 0.2, col: "80,140,255" }
    ];
    for (i = 0; i < refl.length; i++) {
      var r = refl[i];
      c.beginPath();
      for (var qx = bx; qx <= SW + 5; qx += 5) {
        var x = cx + qx / PXX, st = seisTop(x), yy = st + (r.base ? thick(x) : 0) + r.o + (HS(Math.floor(x / 45), i) - 0.5) * 1.6;
        if (qx === bx) c.moveTo(qx, sy(yy)); else c.lineTo(qx, sy(yy));
      }
      c.strokeStyle = "rgba(" + r.col + "," + (r.a * 0.25) + ")"; c.lineWidth = 7 * r.a + 2; c.stroke();
      c.strokeStyle = "rgba(" + r.col + "," + r.a * 0.85 + ")"; c.lineWidth = 1.6 + r.a; c.stroke();
    }
    c.setLineDash([3, 6]); c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1;
    for (i = s.fi; i < w.sfx.length; i++) {
      var sfs = sx(w.sfx[i]);
      if (sfs > bx && sfs < SW + 20) { c.beginPath(); c.moveTo(sfs + 10, 0); c.lineTo(sfs - 10, SH); c.stroke(); txt(c, "fault?", sfs + 6, 28, "11px " + MONO, "rgba(255,255,255,.6)"); }
    }
    c.setLineDash([]);
    var gr = c.createLinearGradient(bx - 30, 0, bx + 4, 0);
    gr.addColorStop(0, "rgba(41,224,255,0)"); gr.addColorStop(1, "rgba(41,224,255,.22)");
    c.fillStyle = gr; c.fillRect(bx - 30, 0, 34, SH);

    // planned projection
    var cot = Math.cos(s.inc * D2R) / Math.sin(s.inc * D2R);
    c.setLineDash([6, 6]); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 500 * PXX, by + 500 * cot * s.pxY); c.stroke(); c.setLineDash([]);

    // wellbore
    var i0 = Math.max(0, Math.floor((cx - 20) / 10));
    c.lineCap = "round";
    c.strokeStyle = "#000"; c.lineWidth = 6; c.beginPath();
    for (i = i0; i < s.samples.length; i++) { var sm = s.samples[i]; if (i === i0) c.moveTo(sx(sm.x), sy(sm.y)); else c.lineTo(sx(sm.x), sy(sm.y)); }
    c.lineTo(bx, by); c.stroke();
    c.lineWidth = 3;
    for (i = Math.max(i0, 1); i < s.samples.length; i++) {
      var a = s.samples[i - 1], b2 = s.samples[i];
      c.strokeStyle = !s.landed || a.x < s.landX ? "#8fa3b0" : b2.z === 0 ? (b2.sw ? "#6bff8f" : "#3fcf6a") : "#ff3d81";
      c.beginPath(); c.moveTo(sx(a.x), sy(a.y)); c.lineTo(sx(b2.x), sy(b2.y)); c.stroke();
    }

    // sparks + bit
    for (i = 0; i < s.sparks.length; i++) {
      var p = s.sparks[i]; c.fillStyle = "rgba(255," + (180 + Math.floor(p.life * 150)) + ",80," + Math.min(1, p.life * 3) + ")";
      c.fillRect(p.x, p.y, 2, 2);
    }
    c.save(); c.translate(bx, by); c.rotate(Math.atan2(cot * s.pxY, PXX));
    c.fillStyle = "rgba(255,182,39,.25)"; c.beginPath(); c.arc(4, 0, 15, 0, 6.3); c.fill();
    c.fillStyle = "#9aa4ad"; c.fillRect(-30, -4, 26, 8);
    c.fillStyle = "#29e0ff"; c.fillRect(-22, -4, 4, 8);
    c.fillStyle = "#ffb627"; c.beginPath(); c.moveTo(-5, -8); c.lineTo(10, 0); c.lineTo(-5, 8); c.closePath(); c.fill();
    var sp = G.t * 30;
    c.fillStyle = "#3a2a10";
    for (i = 0; i < 3; i++) c.fillRect(-2, Math.sin(sp + i * 2.1) * 5 - 1, 3, 2);
    c.restore();

    // labels
    c.fillStyle = "rgba(7,6,12,.7)"; c.fillRect(0, 0, 300, 20);
    txt(c, "CROSS-SECTION · " + Math.round(s.pxY / PXX) + "× VERTICAL EXAGGERATION", 6, 14, "11px " + MONO, "#b3a9b9");
    if (SW - bx > 120) { c.fillStyle = "rgba(7,6,12,.7)"; c.fillRect(SW - 200, SH - 20, 200, 20); txt(c, "SEISMIC · DEPTH ±" + w.err + " FT", SW - 6, SH - 6, "11px " + MONO, "#ff8aa6", "right"); }
    if (bx > 120) {
      var lt = sy(top(cx + 40 / PXX)), lb = sy(top(cx + 40 / PXX) + thick(cx + 40 / PXX));
      txt(c, w.short.toUpperCase() + " " + w.lith.toUpperCase(), 8, CL((lt + lb) / 2 + 4, 34, SH - 8), "10px " + PIX, "rgba(20,12,4,.85)");
      if (lt > 40) txt(c, "SHALE", 8, lt - 8, "10px " + PIX, "rgba(255,255,255,.35)");
      if (lb < SH - 14) txt(c, "SHALE", 8, lb + 18, "10px " + PIX, "rgba(255,255,255,.35)");
    }
    if (s.msg && s.msg.age < 4) {
      var al = Math.min(1, (4 - s.msg.age) * 2);
      c.globalAlpha = al; c.font = "bold 14px " + MONO;
      var mw = Math.min(SW - 30, c.measureText(s.msg.t).width + 30);
      c.fillStyle = "rgba(7,6,12,.85)"; c.fillRect(SW / 2 - mw / 2, 30, mw, 30);
      c.strokeStyle = s.msg.c; c.lineWidth = 2; c.strokeRect(SW / 2 - mw / 2, 30, mw, 30);
      txt(c, s.msg.t, SW / 2, 50, "bold 14px " + MONO, s.msg.c, "center");
      c.globalAlpha = 1;
    }
    c.restore();
  }

  function drawLogs(c) {
    var cx = camX(), i0 = Math.max(0, Math.floor((cx - 20) / 10)), i, sm, px;
    c.fillStyle = "#0e0c15"; c.fillRect(0, GRY, SW, GRH);
    c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1;
    for (i = 50; i < 200; i += 50) { var gy = GRY + GRH - i / 200 * (GRH - 4); c.beginPath(); c.moveTo(0, gy); c.lineTo(SW, gy); c.stroke(); }
    for (i = i0; i < s.samples.length; i++) {
      sm = s.samples[i]; px = sx(sm.x); var v = CL(sm.gr, 0, 200), h = v / 200 * (GRH - 4);
      c.fillStyle = grColor(v); c.fillRect(px, GRY + GRH - h, 10 * PXX + 0.6, h);
    }
    c.strokeStyle = "#fff"; c.lineWidth = 1.3; c.beginPath();
    for (i = i0; i < s.samples.length; i++) {
      sm = s.samples[i]; px = sx(sm.x); var yy = GRY + GRH - CL(sm.gr, 0, 200) / 200 * (GRH - 4);
      if (i === i0) c.moveTo(px, yy); else c.lineTo(px, yy);
    }
    c.stroke();
    var cy = GRY + GRH - 75 / 200 * (GRH - 4);
    c.setLineDash([4, 4]); c.strokeStyle = "rgba(255,182,39,.6)"; c.beginPath(); c.moveTo(0, cy); c.lineTo(SW, cy); c.stroke(); c.setLineDash([]);
    txt(c, "GAMMA RAY · API (0–200)", 6, GRY + 13, "11px " + MONO, "#b3a9b9");
    txt(c, "sand cutoff 75", SW - 6, cy - 4, "10px " + MONO, "rgba(255,182,39,.8)", "right");

    c.fillStyle = "#0c0a12"; c.fillRect(0, MLY, SW, MLH);
    for (i = i0; i < s.samples.length; i++) {
      sm = s.samples[i]; px = sx(sm.x);
      c.fillStyle = sm.z === 0 ? (s.w.lith === "Chalk" ? "#cfc7b0" : "#d9a64a") : sm.z < 0 ? "#3a3350" : "#4d5a66";
      c.fillRect(px, MLY, 10 * PXX + 0.6, 7);
      var gh = CL(sm.gas, 0, 320) / 320 * (MLH - 10);
      c.fillStyle = "rgba(107,255,143,.75)"; c.fillRect(px, MLY + MLH - gh, 10 * PXX + 0.6, gh);
    }
    txt(c, "MUD LOG · LITHOLOGY + GAS", 6, MLY + 20, "11px " + MONO, "#b3a9b9");

    c.fillStyle = "#09080e"; c.fillRect(0, TKY, SW, H - TKY);
    for (i = 0; i < Math.min(2, s.log.length); i++) {
      var L = s.log[s.log.length - 1 - i];
      c.globalAlpha = i ? 0.45 : 1;
      txt(c, "▸ " + L.t, 8, TKY + 26 - i * 0 + (i ? -14 : 0), "12px " + MONO, i ? "#b3a9b9" : L.c);
    }
    c.globalAlpha = 1;
  }

  function cuttingsSample() {
    var j = Math.floor((s.x - LAG) / 10);
    return j >= 0 && j < s.samples.length ? s.samples[j] : null;
  }
  function cuttingsText(sm) {
    if (!sm) return "Waiting for bottoms-up. The first samples take time to reach the surface.";
    var L = s.w.lith;
    if (sm.z < 0) return "Shale, dark gray to black, fissile. No fluorescence.";
    if (sm.z > 0) return "Shale, medium gray, calcareous, firm. No fluorescence.";
    if (sm.sw) return L + (L === "Chalk" ? ", white, soft" : ", fine grained, clean") + ". Oil stain, bright yellow-green fluorescence!";
    return L + ", shaly. Spotty stain, dull fluorescence.";
  }

  function drawPanel(c) {
    var w = s.w, x0 = PX, i;
    c.fillStyle = "#120f1a"; c.fillRect(SW, 0, W - SW, H);
    c.fillStyle = "#2e2838"; c.fillRect(SW, 0, 3, H);
    txt(c, "WELLSITE GEOLOGIST", x0 + 4, 20, "10px " + PIX, "#ffb627");

    // attitude dial
    var cx = x0 + 54, cy = 80, r = 44, pitch = s.inc - 90;
    c.fillStyle = "#0b0912"; c.beginPath(); c.arc(cx, cy, r, 0, 6.3); c.fill();
    c.strokeStyle = "#2e2838"; c.lineWidth = 3; c.stroke();
    c.save(); c.beginPath(); c.arc(cx, cy, r - 2, 0, 6.3); c.clip();
    c.fillStyle = "rgba(110,63,133,.35)"; c.fillRect(cx - r, cy - r, 2 * r, r);
    c.fillStyle = "rgba(49,59,69,.6)"; c.fillRect(cx - r, cy, 2 * r, r);
    c.restore();
    c.strokeStyle = "rgba(255,255,255,.3)"; c.lineWidth = 1;
    for (i = -10; i <= 10; i += 5) {
      var an = -i * 3 * D2R;
      c.beginPath(); c.moveTo(cx + Math.cos(an) * (r - 8), cy + Math.sin(an) * (r - 8)); c.lineTo(cx + Math.cos(an) * (r - 2), cy + Math.sin(an) * (r - 2)); c.stroke();
    }
    var ang = -CL(pitch, -14, 14) * 3 * D2R;
    c.save(); c.translate(cx, cy); c.rotate(ang);
    c.strokeStyle = "#ffb627"; c.lineWidth = 3; c.beginPath(); c.moveTo(-r + 10, 0); c.lineTo(r - 12, 0); c.stroke();
    c.fillStyle = "#ffb627"; c.beginPath(); c.moveTo(r - 4, 0); c.lineTo(r - 14, -6); c.lineTo(r - 14, 6); c.fill();
    c.restore();
    txt(c, "INCLINATION", x0 + 112, 46, "10px " + MONO, "#b3a9b9");
    txt(c, s.inc.toFixed(1) + "°", x0 + 112, 70, "16px " + PIX, "#f3ecdf");
    txt(c, Math.abs(pitch) < 0.3 ? "LEVEL" : (pitch > 0 ? "▲ " : "▼ ") + Math.abs(pitch).toFixed(1) + "° " + (pitch > 0 ? "UP" : "DOWN"), x0 + 112, 90, "12px " + MONO, pitch > 0 ? "#c9a0ff" : "#9fb4c4");
    txt(c, s.mode, x0 + 112, 110, "11px " + MONO, s.mode === "ROTATING" ? "#6bff8f" : "#ffb627");

    // gamma
    txt(c, "GAMMA @ BIT", x0 + 4, 146, "10px " + MONO, "#b3a9b9");
    var g = Math.round(CL(s.gr, 0, 220));
    txt(c, String(g), x0 + 4, 176, "22px " + PIX, grColor(g));
    txt(c, "API", x0 + 90, 176, "11px " + MONO, "#b3a9b9");
    var bw = W - x0 - 24;
    var lg = c.createLinearGradient(x0 + 4, 0, x0 + 4 + bw, 0);
    lg.addColorStop(0, "#e8b64a"); lg.addColorStop(0.37, "#e8b64a"); lg.addColorStop(0.5, "#8a9a5b"); lg.addColorStop(1, "#5d776c");
    c.fillStyle = lg; c.fillRect(x0 + 4, 184, bw, 8);
    c.fillStyle = "#fff"; c.fillRect(x0 + 4 + CL(g, 0, 200) / 200 * bw - 1, 180, 3, 16);

    // zone light
    var inz = s.z === 0, blink = inz || Math.floor(G.t * 4) % 2 === 0;
    c.fillStyle = inz ? "rgba(107,255,143,.15)" : "rgba(255,61,129,.15)"; c.fillRect(x0 + 4, 204, bw, 26);
    c.strokeStyle = inz ? "#6bff8f" : "#ff3d81"; c.lineWidth = 2; c.strokeRect(x0 + 4, 204, bw, 26);
    if (blink) txt(c, !s.landed ? "CURVE · NOT LANDED" : inz ? (s.sw ? "IN ZONE · SWEET SPOT" : "IN ZONE") : "OUT OF ZONE", x0 + 4 + bw / 2, 222, "10px " + PIX, inz ? "#6bff8f" : "#ff3d81", "center");

    // cuttings under the microscope
    txt(c, "CUTTINGS UNDER UV · LAG " + LAG + " FT", x0 + 4, 248, "10px " + MONO, "#b3a9b9");
    var cs = cuttingsSample(), mx = x0 + 38, my = 288, mr = 32;
    c.fillStyle = "#050408"; c.beginPath(); c.arc(mx, my, mr, 0, 6.3); c.fill();
    if (cs) {
      var seed = Math.floor(cs.x / 150);
      c.save(); c.beginPath(); c.arc(mx, my, mr - 2, 0, 6.3); c.clip();
      for (i = 0; i < 30; i++) {
        var gx = mx - mr + HS(seed, i) * 2 * mr, gy2 = my - mr + HS(seed, i + 50) * 2 * mr;
        if (cs.z === 0) {
          c.fillStyle = cs.sw ? "#d8ff5a" : (HS(seed, i + 9) < 0.35 ? "#a9c94a" : "#5a4a2a");
          if (cs.sw) { c.shadowColor = "#d8ff5a"; c.shadowBlur = 6; }
          c.beginPath(); c.arc(gx, gy2, 2 + HS(seed, i + 3) * 1.5, 0, 6.3); c.fill();
          c.shadowBlur = 0;
        } else {
          c.fillStyle = cs.z < 0 ? "#2b2735" : "#5a6672";
          c.fillRect(gx, gy2, 5 + HS(seed, i + 7) * 5, 2 + HS(seed, i + 8) * 2);
        }
      }
      c.restore();
    }
    c.strokeStyle = "#4b4258"; c.lineWidth = 3; c.beginPath(); c.arc(mx, my, mr, 0, 6.3); c.stroke();
    wrap(c, cuttingsText(cs), x0 + 78, 268, W - x0 - 88, 14, "11px " + MONO, cs && cs.sw ? "#d8ff5a" : "#f3ecdf");

    // gas
    txt(c, "MUD GAS", x0 + 4, 340, "10px " + MONO, "#b3a9b9");
    c.fillStyle = "#0b0912"; c.fillRect(x0 + 64, 331, bw - 100, 10);
    c.fillStyle = "#6bff8f"; c.fillRect(x0 + 64, 331, CL(s.gas, 0, 320) / 320 * (bw - 100), 10);
    txt(c, Math.round(s.gas) + " u", W - 18, 340, "11px " + MONO, "#6bff8f", "right");

    // stats
    var lat = s.landed ? s.x - s.landX : 0, toGo = Math.max(0, w.len - s.x);
    var pct = s.tot ? Math.round(s.inZ / s.tot * 100) : 0, swp = s.tot ? Math.round(s.sweet / s.tot * 100) : 0;
    var rows = [
      ["TVD", Math.round(w.tvd + s.y).toLocaleString() + " ft", "#f3ecdf"],
      ["LATERAL", Math.round(lat).toLocaleString() + " ft", "#f3ecdf"],
      ["TO TD", Math.round(toGo).toLocaleString() + " ft", "#f3ecdf"],
      ["IN ZONE", s.tot ? pct + "%" : "–", !s.tot ? "#b3a9b9" : pct >= w.need ? "#6bff8f" : "#ff3d81"],
      ["SWEET SPOT", s.tot ? swp + "%" : "–", "#d8ff5a"],
      ["TARGET", "≥ " + w.need + "% in zone", "#ffb627"],
      ["FAULTS", s.faultsHit + " crossed", "#f3ecdf"]
    ];
    for (i = 0; i < rows.length; i++) {
      var ry = 368 + i * 19;
      txt(c, rows[i][0], x0 + 4, ry, "11px " + MONO, "#b3a9b9");
      txt(c, rows[i][1], W - 18, ry, "12px " + MONO, rows[i][2], "right");
    }
    c.fillStyle = "#2e2838"; c.fillRect(x0 + 4, 504, bw, 1);
    txt(c, "▲▼ / W S to steer (slide)", x0 + 4, 520, "11px " + MONO, "#b3a9b9");
    txt(c, "or hold above / below the bit", x0 + 4, 534, "11px " + MONO, "#b3a9b9");
  }

  // ---------- briefing ----------
  function drawBrief(c) {
    var w = s.w, i;
    c.fillStyle = "#0b0912"; c.fillRect(0, 0, W, H);
    for (i = 0; i < 14; i++) {
      c.strokeStyle = i % 2 ? "rgba(80,140,255,.07)" : "rgba(255,70,90,.07)"; c.lineWidth = 6;
      c.beginPath();
      for (var x = 0; x <= W; x += 20) { var y = 30 + i * 38 + Math.sin(x / 140 + i) * 10 + Math.sin(x / 47 + i * 3) * 3; if (!x) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
    }
    txt(c, (w.infill ? "INFILL " : "") + "WELL #" + (s.n + 1), 40, 58, "12px " + PIX, "#29e0ff");
    txt(c, w.name.toUpperCase(), 40, 92, "20px " + PIX, "#ffb627");
    txt(c, w.basin + " · " + w.county, 40, 120, "14px " + MONO, "#b3a9b9");
    var y2 = wrap(c, w.fact, 40, 156, 560, 21, "15px " + MONO, "#f3ecdf");
    var info = [
      ["Target thickness", "about " + w.th + " ft"],
      ["Well length", w.len.toLocaleString() + " ft"],
      ["Faults on seismic", w.faults ? String(w.faults) : "none mapped"],
      ["Seismic depth error", "± " + w.err + " ft"],
      ["Keep the job", "≥ " + w.need + "% of the lateral in zone"]
    ];
    y2 += 8;
    for (i = 0; i < info.length; i++) {
      txt(c, info[i][0], 40, y2 + i * 24, "14px " + MONO, "#b3a9b9");
      txt(c, info[i][1], 270, y2 + i * 24, "14px " + MONO, i === 4 ? "#6bff8f" : "#f3ecdf");
    }
    y2 += info.length * 24 + 10;
    wrap(c, "Gamma is low in the reservoir, hot in the shale above, and medium in the shale below. Cuttings arrive late, but they tell you which shale you're in.",
      40, y2, 560, 19, "13px " + MONO, "#c9a0ff");
    if (Math.floor(G.t * 2) % 2 === 0 || G.state !== "play") txt(c, "SPACE OR TAP TO SPUD ▶", 40, H - 30, "12px " + PIX, "#6bff8f");

    // type log
    var lx = 690, ly = 60, lw = 220, lh = 430;
    c.fillStyle = "rgba(14,12,21,.92)"; c.fillRect(lx, ly, lw, lh); c.strokeStyle = "#2e2838"; c.strokeRect(lx, ly, lw, lh);
    txt(c, "TYPE LOG · OFFSET WELL", lx + lw / 2, ly + 18, "11px " + MONO, "#b3a9b9", "center");
    var d0 = -60, d1 = 40, z0 = ly + 30, zs = (lh - 40) / (d1 - d0), gx0 = lx + 20, gw = lw - 40;
    for (var d = d0; d < d1; d += 1) {
      var v, rr;
      if (d < 0) { v = 118 + 34 * Math.exp(d / 6); if (Math.abs(-d - 30) < 2) v = 192; }
      else if (d > w.th) v = 98 + 9 * Math.sin((d - w.th) * 0.7);
      else { rr = 2 * d / w.th - 1; v = 34 + 42 * rr * rr; }
      v += (HS(d + 100, 3) - 0.5) * 10;
      var yy = z0 + (d - d0) * zs;
      c.fillStyle = grColor(v); c.fillRect(gx0, yy, v / 200 * gw, zs + 0.5);
    }
    c.strokeStyle = "rgba(255,182,39,.6)"; c.setLineDash([4, 4]);
    c.beginPath(); c.moveTo(gx0 + 75 / 200 * gw, z0); c.lineTo(gx0 + 75 / 200 * gw, z0 + (d1 - d0) * zs); c.stroke(); c.setLineDash([]);
    var zt = z0 + (0 - d0) * zs, zb = z0 + (w.th - d0) * zs;
    c.strokeStyle = "#6bff8f"; c.lineWidth = 2; c.strokeRect(gx0 - 6, zt, gw + 12, zb - zt);
    txt(c, w.short.toUpperCase(), gx0 + gw, (zt + zb) / 2 + 4, "10px " + PIX, "#6bff8f", "right");
    txt(c, "hot marker bed", gx0 + gw, z0 + (-30 - d0) * zs + 4, "11px " + MONO, "#c9a0ff", "right");
    txt(c, "HOT SHALE", gx0 + gw, zt - 8, "10px " + MONO, "#9fb4c4", "right");
    txt(c, "MEDIUM SHALE", gx0 + gw, zb + 16, "10px " + MONO, "#9fb4c4", "right");
  }

  // ---------- frac + report ----------
  function drawFrac(c) {
    var w = s.w, TD = s.x, i, k;
    var fxs = function (x) { return 30 + x / TD * (W - 60); };
    var fys = function (y) { return 80 + (y - s.fy0) / (s.fy1 - s.fy0) * 300; };
    var sc = 300 / (s.fy1 - s.fy0);
    c.fillStyle = "#07060c"; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(30, 80, W - 60, 300); c.clip();
    c.translate(0, 0);
    for (var px = 30; px < W - 30; px += 3) {
      c.save(); c.translate(0, 80); c.beginPath(); c.rect(px, 0, 3, 300); c.clip();
      earthColumn(c, px, (px - 30) / (W - 60) * TD, 3, function (y) { return fys(y) - 80; }, 300, sc);
      c.restore();
    }
    c.strokeStyle = "#000"; c.lineWidth = 5; c.beginPath();
    for (i = 0; i < s.samples.length; i += 3) { var sm = s.samples[i]; if (!i) c.moveTo(fxs(sm.x), fys(sm.y)); else c.lineTo(fxs(sm.x), fys(sm.y)); }
    c.stroke();
    c.lineWidth = 2.5;
    for (i = 3; i < s.samples.length; i += 3) {
      var a = s.samples[i - 3], b = s.samples[i];
      c.strokeStyle = a.x < s.landX ? "#8fa3b0" : b.z === 0 ? "#6bff8f" : "#ff3d81";
      c.beginPath(); c.moveTo(fxs(a.x), fys(a.y)); c.lineTo(fxs(b.x), fys(b.y)); c.stroke();
    }
    if (s.stages) for (i = 0; i < s.stages.length; i++) {
      var st = s.stages[i]; if (st.t < 0) continue;
      var grow = Math.min(1, st.t / 0.5);
      for (var xx = st.x0 + 20; xx < st.x1; xx += 45) {
        var smp = s.samples[Math.min(s.samples.length - 1, Math.floor(xx / 10))];
        var X = fxs(xx), Y = fys(smp.y);
        if (smp.z === 0) {
          var q = zoneAt(xx, smp.y), upL = (smp.y - q.t + 3) * sc * grow, dnL = (q.b - smp.y + 3) * sc * grow;
          c.strokeStyle = "rgba(255,150,40," + (0.5 + 0.5 * grow) + ")"; c.lineWidth = 2;
          c.beginPath(); c.moveTo(X, Y - upL); c.lineTo(X, Y + dnL); c.stroke();
          for (k = -1; k <= 1; k += 2) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + k * 5 * grow, Y - upL * 0.7); c.moveTo(X, Y); c.lineTo(X - k * 5 * grow, Y + dnL * 0.7); c.stroke(); }
          if (st.t < 0.6) { c.fillStyle = "rgba(255,220,120," + (0.6 - st.t) + ")"; c.beginPath(); c.arc(X, Y, 10 + st.t * 30, 0, 6.3); c.fill(); }
        } else {
          c.fillStyle = "rgba(160,160,170," + Math.max(0, 0.5 - st.t * 0.4) + ")"; c.beginPath(); c.arc(X, Y, 3 + grow * 4, 0, 6.3); c.fill();
        }
      }
    }
    c.restore();
    c.strokeStyle = "#2e2838"; c.lineWidth = 2; c.strokeRect(30, 80, W - 60, 300);
    var n = s.stages ? s.stages.length : 0;
    txt(c, "COMPLETION · " + n + "-STAGE HYDRAULIC FRACTURE", W / 2, 40, "14px " + PIX, "#ffb627", "center");
    txt(c, "Fractures only pay where the lateral stayed in the " + w.short + ". Stages in shale screen out.", W / 2, 64, "13px " + MONO, "#b3a9b9", "center");
    txt(c, "HEEL", 34, 398, "11px " + MONO, "#b3a9b9"); txt(c, "TOE", W - 34, 398, "11px " + MONO, "#b3a9b9", "right");
    txt(c, "STAGES " + s.fired + " / " + n, 40, 440, "12px " + PIX, "#f3ecdf");
    txt(c, "FIRST-YEAR OIL", W - 40, 430, "11px " + MONO, "#b3a9b9", "right");
    txt(c, s.wellBbl.toLocaleString() + " BBL", W - 40, 462, "20px " + PIX, "#6bff8f", "right");
    if (s.phase === "frac" && s.fired < n) txt(c, "SPACE / TAP to frac faster", W / 2, 510, "11px " + MONO, "#b3a9b9", "center");
  }

  function grade(p) { return p >= 95 ? "A+" : p >= 90 ? "A" : p >= 80 ? "B" : p >= 70 ? "C" : p >= 60 ? "D" : "F"; }
  // A pumpjack nodding away, with a gas flare behind it.
  function pumpjack(c, x, y, k, t) {
    var a = Math.sin(t * 1.8) * 0.22, i;
    c.save(); c.translate(x, y); c.scale(k, k);
    for (i = 0; i < 12; i++) { var f = (t * 1.6 + i / 12) % 1; c.globalAlpha = 1 - f; c.fillStyle = f < 0.35 ? "#fff4c2" : f < 0.65 ? "#ffb627" : "#ff5d2e"; c.beginPath(); c.arc(-64 + Math.sin(t * 9 + i) * 5 * f, -84 - f * 46, 7 * (1 - f) + 2, 0, 6.3); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = "#6e6678"; c.lineWidth = 4; c.beginPath(); c.moveTo(-64, 0); c.lineTo(-64, -80); c.stroke();
    c.strokeStyle = "#c8453a"; c.lineCap = "round"; c.lineWidth = 6; c.beginPath(); c.moveTo(-22, 0); c.lineTo(0, -62); c.lineTo(22, 0); c.moveTo(-13, -26); c.lineTo(13, -26); c.stroke();
    c.save(); c.translate(0, -62); c.rotate(a); c.fillStyle = "#c8453a"; c.fillRect(-46, -5, 92, 9);
    c.beginPath(); c.moveTo(42, -20); c.quadraticCurveTo(66, 0, 50, 24); c.lineTo(40, 18); c.lineTo(42, -20); c.fill(); c.fillStyle = "#3a2c36"; c.fillRect(-58, -11, 20, 22); c.restore();
    c.strokeStyle = "#d9cbb7"; c.lineWidth = 2; c.beginPath(); c.moveTo(55, -52 + a * 50); c.lineTo(55, 0); c.stroke(); c.fillStyle = "#4b4258"; c.fillRect(47, -14, 16, 14); c.fillRect(-90, 0, 170, 6);
    c.restore();
  }
  function drawReport(c) {
    var w = s.w, bx = 220, by = 96, bw = 520, bh = 360;
    c.fillStyle = "rgba(7,6,12,.82)"; c.fillRect(0, 0, W, H);
    if (s.pass) { pumpjack(c, 112, 470, 1, G.t); pumpjack(c, 862, 470, 1, G.t + 1.3); }
    c.fillStyle = "#17141f"; c.fillRect(bx, by, bw, bh);
    c.strokeStyle = s.pass ? "#6bff8f" : "#ff3d81"; c.lineWidth = 3; c.strokeRect(bx, by, bw, bh);
    txt(c, "WELL #" + (s.n + 1) + " · " + w.short.toUpperCase(), bx + 24, by + 36, "13px " + PIX, "#ffb627");
    txt(c, grade(s.pct), bx + bw - 30, by + 86, "44px " + PIX, s.pass ? "#6bff8f" : "#ff3d81", "right");
    var rows = [
      ["Lateral length", Math.round(s.tot).toLocaleString() + " ft"],
      ["In zone", s.pct + "%  (needed " + w.need + "%)"],
      ["Sweet spot", s.swPct + "%"],
      ["Footage slid", Math.round(s.slide).toLocaleString() + " ft"],
      ["Faults crossed", String(s.faultsHit)],
      ["First-year oil", s.wellBbl.toLocaleString() + " bbl"],
      ["Streaks and kicks", (s.bonus < 0 ? "−" : "+") + Math.abs(s.bonus).toLocaleString() + " bbl"],
      ["Career total", G.score.toLocaleString() + " bbl"]
    ];
    for (var i = 0; i < rows.length; i++) {
      txt(c, rows[i][0], bx + 24, by + 74 + i * 26, "14px " + MONO, "#b3a9b9");
      txt(c, rows[i][1], bx + 200, by + 74 + i * 26, "14px " + MONO, i === 1 ? (s.pass ? "#6bff8f" : "#ff3d81") : "#f3ecdf");
    }
    wrap(c, s.pass ? "Company man: \"Good steering, geo. They want you on the next pad.\"" :
      "Company man: \"Too much of that lateral is in shale. The office is going to call.\"", bx + 24, by + 296, bw - 48, 19, "14px " + MONO, s.pass ? "#6bff8f" : "#ff3d81");
    if (s.pt > 0.6) txt(c, s.pass ? "SPACE / TAP · NEXT WELL ▶" : "SPACE / TAP · CONTINUE", bx + bw / 2, by + bh - 16, "11px " + PIX, "#f3ecdf", "center");
  }

  function draw(g, c) {
    if (s.phase === "brief") return drawBrief(c);
    if (s.phase === "frac") return drawFrac(c);
    if (s.phase === "report") { drawFrac(c); return drawReport(c); }
    c.fillStyle = "#07060c"; c.fillRect(0, 0, W, H);
    drawSection(c); drawLogs(c); drawPanel(c);
    if (s.kick) {
      var on = Math.floor(s.kick.t * 6) % 2;
      c.fillStyle = "rgba(255,61,129," + (on ? 0.2 : 0.08) + ")"; c.fillRect(0, 0, SW, SH);
      c.strokeStyle = "#ff3d81"; c.lineWidth = 6; c.strokeRect(3, 3, SW - 6, SH - 6);
      c.fillStyle = on ? "#ff3d81" : "#a81c4e"; c.fillRect(SW / 2 - 150, 286, 300, 64);
      c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(SW / 2 - 150, 286, 300, 64);
      txt(c, "SHUT IN THE WELL", SW / 2, 314, "14px " + PIX, "#fff", "center");
      txt(c, "SPACE OR TAP HERE", SW / 2, 334, "9px " + PIX, "#ffd6e3", "center");
      c.fillStyle = "#fff"; c.fillRect(SW / 2 - 150, 354, 300 * Math.max(0, s.kick.t / KICK), 6);
    } else if (s.landed && s.run > 200) {
      txt(c, "STREAK " + Math.floor(s.run).toLocaleString() + " FT", 8, SH - 8, "9px " + PIX, "#ffd34d");
    }
  }

  A.run({
    id: "pay-zone", title: "Pay Zone", w: W, h: H, reserve: 250,
    how: "You're the wellsite geologist on a horizontal oil well. Steer the drill bit up and down to keep it inside a thin reservoir you can only see behind you. Low gamma means you're in the pay zone. Watch out for faults, and hit Space to shut in the well when it kicks.",
    music: { bpm: 100, root: 40, scale: [0, 3, 5, 6, 7, 10], chords: [0, 0, 2, 0], bass: "0..0..5.0..0.32.", lead: "4...3.2.0.......5.4.2.0........." , wave: "triangle" },
    badges: [
      { id: "land", n: "Stuck the landing", d: "Land a curve in the reservoir." },
      { id: "well", n: "Producer", d: "Complete a well above the operator's target." },
      { id: "streak", n: "In the groove", d: "Stay in zone for 3,000 feet straight." },
      { id: "kick", n: "Well control", d: "Shut in a gas kick in time." },
      { id: "ace", n: "A+ geosteerer", d: "Keep 95% of a lateral in zone." },
      { id: "pad", n: "Pad drilling", d: "Complete three wells in one career." }
    ],
    init: init, update: update, draw: draw
  });
})();
