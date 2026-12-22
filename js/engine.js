/* Rocky Mountain Arcade: tiny shared game engine.
   Each game page calls Arcade.run({...}) with init/update/draw.
   Shared extras: g.burst / g.ring / g.pop / g.banner / g.flash (effects),
   g.freeze (hit-stop), g.badge (achievements), cfg.music (chiptune loop). */
(function () {
  "use strict";
  var A = (window.Arcade = {});

  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, String(v));
    } catch (e) { return null; }
  }

  A.rand = function (a, b) { return a + Math.random() * (b - a); };
  A.irand = function (a, b) { return Math.floor(A.rand(a, b + 1)); };
  A.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  A.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  A.hit = function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  };
  // Deterministic hash noise for textures: same tile always looks the same.
  A.hash = function (x, y) {
    var h = (x * 374761393 + y * 668265263) | 0;
    h = ((h ^ (h >>> 13)) * 1274126177) | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // ---------- chiptune loop ----------
  // m: { bpm, root (MIDI note), scale, chords, bass, lead, wave }. bass and lead are 16-step
  // strings: a digit is a step up the scale from the bar's chord, "." is a rest.
  function Tune(m) {
    var ac, out, timer = null, next = 0, step = 0, self = this;
    self.heat = 0; // 0 to 1: how busy the arrangement gets
    function hz(deg, oct) {
      var n = m.scale.length, o = Math.floor(deg / n);
      return 440 * Math.pow(2, (m.root + m.scale[deg - o * n] + 12 * (o + oct) - 69) / 12);
    }
    function note(f, t, d, type, v) {
      var o = ac.createOscillator(), a = ac.createGain();
      o.type = type; o.frequency.value = f;
      a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(a); a.connect(out); o.start(t); o.stop(t + d + 0.02);
    }
    function kick(t) {
      var o = ac.createOscillator(), a = ac.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      a.gain.setValueAtTime(0.5, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(a); a.connect(out); o.start(t); o.stop(t + 0.16);
    }
    var hiss = null;
    function noise(t, d, v) {
      if (!hiss) {
        hiss = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
        var data = hiss.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      var b = ac.createBufferSource(), a = ac.createGain(), f = ac.createBiquadFilter();
      b.buffer = hiss; f.type = "highpass"; f.frequency.value = 5000;
      a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      b.connect(f); f.connect(a); a.connect(out); b.start(t); b.stop(t + d + 0.02);
    }
    function tick() {
      if (ac.state !== "running") { next = ac.currentTime + 0.05; return; }
      if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05; // tab was asleep
      while (next < ac.currentTime + 0.18) {
        var i = step % 16, bar = Math.floor(step / 16), chord = m.chords[bar % m.chords.length];
        var len = 60 / m.bpm / 4, b = m.bass[i], l = m.lead[(step % (m.lead.length))];
        if (b !== ".") note(hz(chord + +b, -1), next, len * 1.8, "triangle", 0.34);
        if (l !== "." && (self.heat > 0.15 || bar % 4 > 1)) note(hz(chord + +l, 1), next, len * 1.5, m.wave || "square", 0.07);
        if (self.heat > 0.55 && i % 2 === 0) note(hz(chord + [0, 2, 4, 2][(i / 2) % 4], 2), next, len, "square", 0.028);
        if (i % 8 === 0 || (self.heat > 0.4 && i % 4 === 0)) kick(next);
        if (i % 8 === 4) noise(next, 0.1, 0.1);
        if (i % 4 === 2 || self.heat > 0.7) noise(next, 0.03, 0.045);
        next += len; step++;
      }
    }
    self.start = function (ctx) {
      if (timer) return;
      if (!ac) { ac = ctx; out = ac.createGain(); out.connect(ac.destination); }
      out.gain.cancelScheduledValues(0); out.gain.setValueAtTime(0.2, ac.currentTime);
      next = ac.currentTime + 0.06;
      timer = setInterval(tick, 50);
    };
    self.stop = function () {
      if (!timer) return;
      clearInterval(timer); timer = null;
      out.gain.setTargetAtTime(0, ac.currentTime, 0.04);
    };
    self.rewind = function () { step = 0; self.heat = 0; };
  }

  A.run = function (cfg) {
    var W = cfg.w, H = cfg.h;
    var stage = document.getElementById("stage");
    var cv = document.getElementById("screen");
    var ctx = cv.getContext("2d");
    var overlay = document.getElementById("overlay");
    var scoreEl = document.getElementById("score");
    var bestEl = document.getElementById("best");
    var hudEl = document.getElementById("hud");
    var muteBtn = document.getElementById("mute");
    var pauseBtn = document.getElementById("pause");
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    stage.style.aspectRatio = W + " / " + H;
    stage.style.maxWidth = "calc((100svh - " + (cfg.reserve || 230) + "px) * " + (W / H).toFixed(4) + ")";

    var bestKey = "rmg-arcade-best-" + cfg.id;
    var g = {
      W: W, H: H, ctx: ctx, t: 0, score: 0, hud: "",
      best: parseInt(store(bestKey) || "0", 10) || 0,
      state: "title", held: {}, just: {}, taps: [],
      pointer: { x: 0, y: 0, down: false },
      shake: 0, freeze: 0,
      camY: 0 // effects are drawn in world space, scrolled by this
    };
    var calm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

    // ---- effects ----
    var parts = [], pops = [], rings = [], banner = null, flash = null;
    g.burst = function (x, y, o) {
      o = o || {};
      var n = o.n || 14, sp = o.spd || 180, cs = [].concat(o.c || "#ffb627");
      if (calm) n = Math.ceil(n / 3);
      for (var i = 0; i < n && parts.length < 420; i++) {
        var a = o.dir === undefined ? A.rand(0, 6.283) : o.dir + A.rand(-1, 1) * (o.spread || 0.5);
        var v = sp * A.rand(0.25, 1), t = (o.life || 0.6) * A.rand(0.6, 1);
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: t, t0: t, r: (o.size || 4) * A.rand(0.6, 1.2), g: o.g === undefined ? 300 : o.g, c: A.pick(cs), glow: o.glow !== false });
      }
    };
    g.ring = function (x, y, c, r) { rings.push({ x: x, y: y, c: c || "#fff", r: r || 60, t: 0 }); };
    g.pop = function (s, x, y, c, size) { pops.push({ s: s, x: x, y: y, c: c || "#fff", t: 1.1, z: size || 9 }); };
    g.banner = function (title, sub, c) { banner = { a: title, b: sub || "", c: c || "#ffb627", t: 0 }; };
    g.flash = function (c, amt) { if (!calm) flash = { c: c || "#fff", a: amt || 0.5 }; };
    function clearFx() { parts = []; pops = []; rings = []; banner = flash = null; g.freeze = 0; }
    function stepFx(dt) {
      parts.forEach(function (p) { p.t -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
      parts = parts.filter(function (p) { return p.t > 0; });
      pops.forEach(function (p) { p.t -= dt; p.y -= 38 * dt; });
      pops = pops.filter(function (p) { return p.t > 0; });
      rings.forEach(function (p) { p.t += dt * 2.4; });
      rings = rings.filter(function (p) { return p.t < 1; });
      if (banner && (banner.t += dt) > 2.4) banner = null;
      if (flash && (flash.a -= dt * 1.6) <= 0) flash = null;
    }
    var PIX = "px 'Press Start 2P', monospace";
    function fitText(s, size, max) {
      ctx.font = size + PIX;
      var w = ctx.measureText(s).width;
      if (w > max) ctx.font = Math.max(5, size * max / w) + PIX;
    }
    function drawFx() {
      ctx.save(); ctx.translate(0, -g.camY);
      parts.forEach(function (p) {
        var k = p.t / p.t0, z = p.r * (0.4 + 0.6 * k);
        ctx.globalCompositeOperation = p.glow ? "lighter" : "source-over";
        ctx.fillStyle = p.c;
        if (p.glow) { ctx.globalAlpha = k * 0.25; ctx.fillRect(p.x - z * 1.5, p.y - z * 1.5, z * 3, z * 3); }
        ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillRect(p.x - z / 2, p.y - z / 2, z, z);
      });
      ctx.globalCompositeOperation = "source-over";
      rings.forEach(function (p) {
        ctx.globalAlpha = 1 - p.t; ctx.strokeStyle = p.c; ctx.lineWidth = 5 * (1 - p.t) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.15 + 0.85 * Math.sqrt(p.t)), 0, 6.3); ctx.stroke();
      });
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      pops.forEach(function (p) {
        fitText(p.s, p.z, W - 20);
        var half = ctx.measureText(p.s).width / 2 + 6, x = A.clamp(p.x, half, W - half);
        ctx.globalAlpha = Math.min(1, p.t * 2.5);
        ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 4; ctx.strokeText(p.s, x, p.y);
        ctx.fillStyle = p.c; ctx.fillText(p.s, x, p.y);
      });
      ctx.restore();
      if (flash) { ctx.globalAlpha = Math.min(0.8, flash.a); ctx.fillStyle = flash.c; ctx.fillRect(-20, -20, W + 40, H + 40); }
      if (banner) {
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var bt = banner.t, inn = Math.min(1, bt * 5), out = Math.min(1, (2.4 - bt) * 4), y = H * 0.27;
        ctx.globalAlpha = Math.min(inn, out);
        ctx.fillStyle = "rgba(8,6,12,.82)"; ctx.fillRect(-20, y - 30, W + 40, 60);
        ctx.fillStyle = banner.c; ctx.fillRect(-20, y - 32, (W + 40) * inn, 3); ctx.fillRect(W + 20 - (W + 40) * inn, y + 29, (W + 40) * inn, 3);
        var dx = calm ? 0 : (1 - inn) * -60;
        fitText(banner.a, 15, W - 24); ctx.fillText(banner.a, W / 2 + dx, y - (banner.b ? 8 : 0));
        if (banner.b) {
          ctx.fillStyle = "#f3ecdf"; ctx.font = "12px 'IBM Plex Mono', monospace";
          ctx.fillText(banner.b, W / 2 - dx, y + 15, W - 20);
        }
      }
      ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    }

    // ---- badges and the high-score table (kept in this browser only) ----
    var badges = cfg.badges || [], badgeKey = "rmg-arcade-badges-" + cfg.id, topKey = "rmg-arcade-top-" + cfg.id;
    var earned = (store(badgeKey) || "").split(",").filter(Boolean), fresh = [];
    var top = [];
    try { top = JSON.parse(store(topKey) || "[]"); } catch (e) {}
    if (!Array.isArray(top)) top = [];
    if (!top.length && g.best > 0) top = [{ n: "---", s: g.best }];
    var toastBox = document.createElement("div");
    toastBox.className = "toasts"; toastBox.setAttribute("aria-live", "polite");
    stage.appendChild(toastBox);
    g.badge = function (id) {
      if (g.state !== "play" || earned.indexOf(id) >= 0) return;
      var b = badges.filter(function (q) { return q.id === id; })[0];
      if (!b) return;
      earned.push(id); fresh.push(b.n); store(badgeKey, earned.join(","));
      var el = document.createElement("div");
      el.className = "toast"; el.innerHTML = "<b>★ Badge</b> " + b.n;
      toastBox.appendChild(el);
      setTimeout(function () { el.remove(); }, 3200);
      [784, 988, 1319].forEach(function (f, i) { setTimeout(function () { g.beep(f, 0.14, "triangle", 0.06); }, i * 80); });
      renderTrophies();
    };
    var trophies = document.createElement("section");
    trophies.className = "trophies";
    var howto = document.querySelector(".howto");
    if (howto) howto.parentNode.insertBefore(trophies, howto);
    function esc(v) { return String(v).replace(/[^A-Za-z0-9\-]/g, "").slice(0, 3) || "---"; }
    function renderTrophies() {
      var rows = "";
      for (var i = 0; i < 5; i++) rows += "<li><span>" + (i + 1) + "</span><b>" + (top[i] ? esc(top[i].n) : "···") + "</b><em>" + (top[i] ? (+top[i].s || 0).toLocaleString() : "0") + "</em></li>";
      trophies.innerHTML = '<div><h2>High scores</h2><ol>' + rows + '</ol></div><div><h2>Badges ' +
        badges.filter(function (b) { return earned.indexOf(b.id) >= 0; }).length + '/' + badges.length + '</h2><ul>' +
        badges.map(function (b) {
          var on = earned.indexOf(b.id) >= 0;
          return '<li class="' + (on ? "on" : "") + '"><i aria-hidden="true">' + (on ? "★" : "☆") + '</i><div><b>' + b.n + (on ? '<span class="vh"> (earned)</span>' : "") + '</b><p>' + b.d + '</p></div></li>';
        }).join("") + '</ul></div>';
    }
    renderTrophies();
    g.pressed = function (k) {
      for (var i = 0; i < arguments.length; i++) if (g.just[arguments[i]]) return true;
      return false;
    };
    g.down = function (k) {
      for (var i = 0; i < arguments.length; i++) if (g.held[arguments[i]]) return true;
      return false;
    };

    // ---- sound ----
    var ac = null, muted = store("rmg-arcade-muted") === "1";
    function syncMute() {
      if (!muteBtn) return;
      muteBtn.textContent = muted ? "Sound off" : "Sound on";
      muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
    }
    syncMute();
    if (muteBtn) muteBtn.addEventListener("click", function () {
      muted = !muted; store("rmg-arcade-muted", muted ? "1" : "0"); syncMute(); syncMusic();
    });
    var tune = cfg.music ? new Tune(cfg.music) : null, musicOff = store("rmg-arcade-music") === "0", musicBtn = null;
    g.heat = function (v) { if (tune) tune.heat = A.clamp(v, 0, 1); };
    function syncMusic() {
      if (!tune) return;
      if (musicBtn) {
        musicBtn.textContent = musicOff ? "Music off" : "Music on";
        musicBtn.setAttribute("aria-pressed", musicOff ? "true" : "false");
      }
      if (ac && g.state === "play" && !muted && !musicOff) tune.start(ac); else tune.stop();
    }
    if (tune && muteBtn) {
      musicBtn = document.createElement("button");
      musicBtn.type = "button"; musicBtn.id = "music";
      muteBtn.parentNode.insertBefore(musicBtn, muteBtn.nextSibling);
      musicBtn.addEventListener("click", function () {
        musicOff = !musicOff; store("rmg-arcade-music", musicOff ? "0" : "1"); syncMusic();
      });
    }
    function audio() {
      if (!ac) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (C) ac = new C();
      }
      if (ac && ac.state === "suspended") ac.resume();
    }
    g.beep = function (f, d, type, vol, slide) {
      if (muted || !ac) return;
      try {
        var o = ac.createOscillator(), gn = ac.createGain(), t = ac.currentTime;
        o.type = type || "square";
        o.frequency.setValueAtTime(f, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + (d || 0.1));
        gn.gain.setValueAtTime(vol || 0.04, t);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + (d || 0.1));
        o.connect(gn); gn.connect(ac.destination);
        o.start(t); o.stop(t + (d || 0.1) + 0.02);
      } catch (e) {}
    };

    // ---- overlay ----
    function show(html) { overlay.innerHTML = html; overlay.hidden = false; }
    function hide() { overlay.hidden = true; }
    function titleScreen() {
      g.state = "title";
      show('<h2>' + cfg.title + '</h2><p>' + cfg.how + '</p>' +
        '<button type="button" class="play" data-act="start">Insert coin · Play</button>' +
        '<p class="small">Keyboard: Space or Enter to start, P to pause.</p>');
    }
    g.end = function (msg) {
      if (g.state !== "play") return;
      g.state = "over";
      overAt = performance.now();
      syncMusic();
      var rec = g.score > g.best;
      if (rec) { g.best = g.score; store(bestKey, g.best); }
      bestEl.textContent = g.best;
      g.beep(220, 0.5, "sawtooth", 0.05, 55);
      var entry = null;
      if (g.score > 0 && (top.length < 5 || g.score > top[top.length - 1].s)) {
        entry = { n: esc(store("rmg-arcade-initials") || "YOU"), s: g.score };
        top.push(entry);
        top.sort(function (a, b) { return b.s - a.s; });
        top = top.slice(0, 5);
        store(topKey, JSON.stringify(top));
      }
      renderTrophies();
      show('<h2>Game over</h2>' + (msg ? '<p>' + msg + '</p>' : '') +
        '<p class="big">' + g.score + '</p>' +
        (rec ? '<p class="rec">New high score on this device!</p>' : '<p class="small">Your best: ' + g.best + '</p>') +
        (entry ? '<label class="ini">#' + (top.indexOf(entry) + 1) + ' on the high-score table. Your initials: <input id="initials" maxlength="3" size="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + entry.n + '"></label>' : '') +
        (fresh.length ? '<p class="new">★ New badge' + (fresh.length > 1 ? "s" : "") + ': ' + fresh.join(", ") + '</p>' : '') +
        '<button type="button" class="play" data-act="start">Play again</button>' +
        '<a class="back" href="./">Back to the arcade</a>');
      var ini = document.getElementById("initials");
      if (ini) {
        ini.addEventListener("focus", function () { ini.select(); });
        ini.addEventListener("input", function () {
          ini.value = ini.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
          entry.n = esc(ini.value || "YOU");
          store("rmg-arcade-initials", entry.n); store(topKey, JSON.stringify(top)); renderTrophies();
        });
        ini.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); overlay.querySelector(".play").focus(); } });
      }
      var b = overlay.querySelector(".play"); if (b) b.focus({ preventScroll: true });
    };
    var overAt = -1e9;
    function start() {
      // Players still mashing a key when the game ends shouldn't skip the score screen.
      if (g.state === "over" && performance.now() - overAt < 700) return;
      audio(); clearFx(); fresh = []; g.camY = 0;
      if (tune) tune.rewind();
      g.score = 0; g.t = 0; g.hud = ""; g.shake = 0;
      g.held = {}; g.just = {}; g.taps = [];
      cfg.init(g);
      g.state = "play";
      hide(); syncMusic();
      cv.focus({ preventScroll: true });
      g.beep(660, 0.08); setTimeout(function () { g.beep(990, 0.1); }, 90);
    }
    function pause(on) {
      if (on && g.state === "play") {
        g.state = "pause"; syncMusic();
        show('<h2>Paused</h2><button type="button" class="play" data-act="resume">Resume</button>');
      } else if (!on && g.state === "pause") {
        g.state = "play"; hide(); syncMusic(); cv.focus({ preventScroll: true });
      }
    }
    overlay.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "start") start();
      if (b.dataset.act === "resume") pause(false);
      if (b.dataset.act === "reload") location.reload();
    });
    if (pauseBtn) pauseBtn.addEventListener("click", function () {
      pause(g.state === "play");
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) pause(true); });

    // ---- input ----
    var GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Spacebar"];
    function norm(k) { return k === "Spacebar" ? " " : k.length === 1 ? k.toLowerCase() : k; }
    window.addEventListener("keydown", function (e) {
      var k = norm(e.key);
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (GAME_KEYS.indexOf(e.key) >= 0 && g.state === "play") e.preventDefault();
      if ((k === "p" || k === "Escape") && (g.state === "play" || g.state === "pause")) { pause(g.state === "play"); return; }
      if (g.state === "title" || g.state === "over") {
        if ((k === " " || k === "Enter") && !(e.target && e.target.tagName === "BUTTON")) { e.preventDefault(); start(); }
        return;
      }
      if (g.state === "pause" && (k === " " || k === "Enter")) { e.preventDefault(); pause(false); return; }
      if (!g.held[k]) g.just[k] = true;
      g.held[k] = true;
    });
    window.addEventListener("keyup", function (e) { g.held[norm(e.key)] = false; });
    window.addEventListener("blur", function () { g.held = {}; });

    function toLogical(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    }
    cv.addEventListener("pointerdown", function (e) {
      if (g.state !== "play") return;
      e.preventDefault();
      audio();
      var p = toLogical(e);
      g.pointer.x = p.x; g.pointer.y = p.y; g.pointer.down = true;
      g.taps.push(p);
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    });
    cv.addEventListener("pointermove", function (e) {
      var p = toLogical(e); g.pointer.x = p.x; g.pointer.y = p.y;
    });
    function up() { g.pointer.down = false; }
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);

    // On-screen buttons: <button data-key="ArrowLeft">
    Array.prototype.forEach.call(document.querySelectorAll("[data-key]"), function (b) {
      var k = b.dataset.key;
      function on(e) {
        e.preventDefault(); audio();
        if (g.state === "title" || g.state === "over") { start(); return; }
        if (!g.held[k]) g.just[k] = true;
        g.held[k] = true; b.classList.add("on");
      }
      function off() { g.held[k] = false; b.classList.remove("on"); }
      b.addEventListener("pointerdown", on);
      b.addEventListener("pointerup", off);
      b.addEventListener("pointerleave", off);
      b.addEventListener("pointercancel", off);
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });

    // ---- loop ----
    var last = performance.now(), shownScore = -1, shownHud = null;
    bestEl.textContent = g.best;
    cfg.init(g);
    // One bad frame must never freeze the screen: keep the loop alive, and if a game
    // keeps failing, say so and offer a reload instead of leaving a stuck picture.
    var fails = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      try { tickFrame(now); fails = 0; }
      catch (e) {
        g.just = {}; g.taps = [];
        if (++fails === 1 && window.console) console.error(e);
        if (fails === 20 && g.state === "play") {
          g.state = "broken"; syncMusic();
          show('<h2>Game hiccup</h2><p>Something went wrong. Reload to get a fresh copy of the game. Your high scores are safe.</p><button type="button" class="play" data-act="reload">Reload</button>');
        }
      }
    }
    function tickFrame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (g.freeze > 0) g.freeze -= dt;
      else if (g.state === "play") {
        g.t += dt;
        cfg.update(g, dt);
        g.just = {}; g.taps = [];
      }
      if (g.state !== "pause") stepFx(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (calm) g.shake = 0;
      if (g.shake > 0) {
        g.shake = Math.max(0, g.shake - dt * 30);
        ctx.translate(A.rand(-g.shake, g.shake), A.rand(-g.shake, g.shake));
      }
      cfg.draw(g, ctx);
      drawFx();
      if (g.score !== shownScore) { scoreEl.textContent = g.score; shownScore = g.score; }
      if (hudEl && g.hud !== shownHud) { hudEl.textContent = g.hud; shownHud = g.hud; }
    }
    titleScreen();
    requestAnimationFrame(frame);
    return g;
  };
})();
