/* Rocky Mountain Arcade: tiny shared game engine.
   Each game page calls Arcade.run({...}) with init/update/draw. */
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
      shake: 0
    };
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
      muted = !muted; store("rmg-arcade-muted", muted ? "1" : "0"); syncMute();
    });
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
      var rec = g.score > g.best;
      if (rec) { g.best = g.score; store(bestKey, g.best); }
      bestEl.textContent = g.best;
      g.beep(220, 0.5, "sawtooth", 0.05, 55);
      show('<h2>Game over</h2>' + (msg ? '<p>' + msg + '</p>' : '') +
        '<p class="big">' + g.score + '</p>' +
        (rec ? '<p class="rec">New high score on this device!</p>' : '<p class="small">Your best: ' + g.best + '</p>') +
        '<button type="button" class="play" data-act="start">Play again</button>' +
        '<a class="back" href="./">Back to the arcade</a>');
      var b = overlay.querySelector(".play"); if (b) b.focus({ preventScroll: true });
    };
    function start() {
      audio();
      g.score = 0; g.t = 0; g.hud = ""; g.shake = 0;
      g.held = {}; g.just = {}; g.taps = [];
      cfg.init(g);
      g.state = "play";
      hide();
      cv.focus({ preventScroll: true });
      g.beep(660, 0.08); setTimeout(function () { g.beep(990, 0.1); }, 90);
    }
    function pause(on) {
      if (on && g.state === "play") {
        g.state = "pause";
        show('<h2>Paused</h2><button type="button" class="play" data-act="resume">Resume</button>');
      } else if (!on && g.state === "pause") {
        g.state = "play"; hide(); cv.focus({ preventScroll: true });
      }
    }
    overlay.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "start") start();
      if (b.dataset.act === "resume") pause(false);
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
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (g.state === "play") {
        g.t += dt;
        cfg.update(g, dt);
        g.just = {}; g.taps = [];
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (g.shake > 0) {
        g.shake = Math.max(0, g.shake - dt * 30);
        ctx.translate(A.rand(-g.shake, g.shake), A.rand(-g.shake, g.shake));
      }
      cfg.draw(g, ctx);
      if (g.score !== shownScore) { scoreEl.textContent = g.score; shownScore = g.score; }
      if (hudEl && g.hud !== shownHud) { hudEl.textContent = g.hud; shownHud = g.hud; }
      requestAnimationFrame(frame);
    }
    titleScreen();
    requestAnimationFrame(frame);
    return g;
  };
})();
