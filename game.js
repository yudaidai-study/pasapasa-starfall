/* ============================================================
   PASAPASA STARFALL — main game
   90秒スコアアタック型アクション。星のかけらを集め、カゲを
   キャラ固有スキルでさばきながらハイスコアを目指す。
   ============================================================ */
"use strict";

/* ---------- shorthand ---------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const TAU = Math.PI * 2;

/* seeded random for stable decor */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- DOM ---------- */
const cv = $("game");
const ctx = cv.getContext("2d");
const UI = {
  hud: $("hud"), title: $("title"), select: $("select"), result: $("result"), pause: $("pause"),
  hearts: $("hearts"), charTag: $("charTag"), timer: $("timer"), score: $("score"),
  combo: $("combo"), comboNum: $("comboNum"), comboMult: $("comboMult"),
  fever: $("feverBanner"), announce: $("announce"),
  btnSkill: $("btnSkill"), skillCd: $("skillCd"), skillGlyph: $("skillGlyph"), skillName: $("skillName"),
  stick: $("stick"), stickKnob: $("stickKnob"),
  charGrid: $("charGrid"), selThumb: $("selThumb"), selName: $("selName"), selType: $("selType"),
  selSkillName: $("selSkillName"), selSkillDesc: $("selSkillDesc"), selStats: $("selStats"), btnGo: $("btnGo"),
  resultRank: $("resultRank"), resultScore: $("resultScore"), resultRows: $("resultRows"),
  resultMsg: $("resultMsg"), resultBest: $("resultBest"), resultKicker: $("resultKicker"),
  bestBadge: $("bestBadge"), titleFloats: $("titleFloats"),
};

/* ---------- audio ---------- */
const FX = {
  ac: null, master: null, muted: localStorage.getItem("psf_mute") === "1",
  padNodes: null, nextNote: 0, noteIdx: 3,
  scale: [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3],
  ensure() {
    if (!this.ac) {
      try {
        this.ac = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ac.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ac.destination);
        this.startPad();
      } catch (e) { /* no audio */ }
    }
    if (this.ac && this.ac.state === "suspended") this.ac.resume();
  },
  setMuted(m) {
    this.muted = m;
    localStorage.setItem("psf_mute", m ? "1" : "0");
    if (this.master) this.master.gain.linearRampToValueAtTime(m ? 0 : 1, this.ac.currentTime + 0.1);
  },
  tone(f, dur = 0.15, { type = "sine", vol = 0.15, f2 = null, delay = 0 } = {}) {
    if (!this.ac || this.muted) return;
    const t0 = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },
  noise(dur = 0.2, { vol = 0.12, freq = 1200, delay = 0 } = {}) {
    if (!this.ac || this.muted) return;
    const t0 = this.ac.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ac.sampleRate * dur));
    const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ac.createBufferSource(); src.buffer = buf;
    const fl = this.ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = freq;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(fl); fl.connect(g); g.connect(this.master);
    src.start(t0);
  },
  collect(combo) {
    const f = 523 * Math.pow(2, Math.min(combo, 16) / 12);
    this.tone(f, 0.13, { vol: 0.16 });
    this.tone(f * 1.5, 0.12, { vol: 0.09, delay: 0.05 });
  },
  big() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, { vol: 0.14, delay: i * 0.07 })); },
  hit() { this.tone(140, 0.3, { type: "square", vol: 0.22, f2: 55 }); this.noise(0.18, { vol: 0.16, freq: 700 }); },
  shatter() { this.noise(0.14, { vol: 0.14, freq: 4000 }); this.tone(1600, 0.18, { vol: 0.1, f2: 500 }); },
  banish() { this.tone(300, 0.2, { type: "triangle", vol: 0.14, f2: 900 }); },
  skill(kind) {
    switch (kind) {
      case "dash": this.noise(0.18, { vol: 0.1, freq: 2500 }); this.tone(420, 0.2, { vol: 0.12, f2: 980 }); break;
      case "blink": this.tone(900, 0.16, { vol: 0.13, f2: 2200 }); this.tone(1400, 0.2, { vol: 0.08, delay: 0.08, f2: 2800 }); break;
      case "burst": this.noise(0.3, { vol: 0.2, freq: 900 }); this.tone(220, 0.3, { vol: 0.16, f2: 70, type: "sawtooth" }); break;
      case "magnet": this.tone(620, 0.3, { vol: 0.12, f2: 1300 }); break;
      case "heal": [523, 659, 784].forEach((f, i) => this.tone(f, 0.2, { vol: 0.12, delay: i * 0.09 })); break;
      case "shield": this.tone(330, 0.35, { type: "triangle", vol: 0.14, f2: 440 }); break;
      case "slow": this.tone(880, 0.4, { vol: 0.1, f2: 440 }); this.tone(660, 0.45, { vol: 0.08, delay: 0.12, f2: 330 }); break;
      case "freeze": this.tone(1900, 0.3, { vol: 0.11, f2: 700 }); this.noise(0.2, { vol: 0.06, freq: 6000 }); break;
      case "stealth": this.noise(0.3, { vol: 0.1, freq: 500 }); break;
    }
  },
  count() { this.tone(880, 0.09, { vol: 0.14 }); },
  go() { this.tone(1318, 0.35, { vol: 0.18 }); this.tone(1760, 0.3, { vol: 0.1, delay: 0.08 }); },
  tick() { this.tone(1100, 0.05, { vol: 0.07 }); },
  feverFx() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.12, { vol: 0.13, delay: i * 0.05 })); },
  finish() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { vol: 0.13, delay: i * 0.12 })); },
  startPad() {
    if (!this.ac || this.padNodes) return;
    const g = this.ac.createGain(); g.gain.value = 0.035;
    const fl = this.ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 320;
    const oscs = [55, 110, 164.8].map((f, i) => {
      const o = this.ac.createOscillator();
      o.type = i === 0 ? "sine" : "triangle";
      o.frequency.value = f; o.detune.value = (i - 1) * 4;
      o.connect(fl); o.start();
      return o;
    });
    fl.connect(g); g.connect(this.master);
    const lfo = this.ac.createOscillator(), lg = this.ac.createGain();
    lfo.frequency.value = 0.07; lg.gain.value = 120;
    lfo.connect(lg); lg.connect(fl.frequency); lfo.start();
    this.padNodes = { oscs, g };
  },
  pluckStep(playing) {
    if (!this.ac || this.muted) return;
    const now = this.ac.currentTime;
    if (this.nextNote === 0) this.nextNote = now + 0.4;
    while (this.nextNote < now + 0.25) {
      if (playing && Math.random() > 0.32) {
        this.noteIdx = clamp(this.noteIdx + (Math.floor(Math.random() * 5) - 2), 0, this.scale.length - 1);
        const f = this.scale[this.noteIdx];
        const d = this.nextNote - now;
        this.tone(f, 0.55, { type: "triangle", vol: 0.055, delay: Math.max(0, d) });
        this.tone(f * 2, 0.4, { type: "sine", vol: 0.02, delay: Math.max(0, d) + 0.19 });
      }
      this.nextNote += 0.55;
    }
  },
};

/* ---------- screens ---------- */
function showScreen(name) {
  for (const s of ["hud", "title", "select", "result"]) UI[s].classList.toggle("on", s === name || (name === "play" && s === "hud"));
  UI.pause.classList.remove("on");
}

function announce(text) {
  UI.announce.textContent = text;
  UI.announce.classList.remove("show");
  void UI.announce.offsetWidth;
  UI.announce.classList.add("show");
}

/* ---------- persistent ---------- */
const Store = {
  best: parseInt(localStorage.getItem("psf_best") || "0", 10),
  charBest: JSON.parse(localStorage.getItem("psf_charbest") || "{}"),
  save() {
    localStorage.setItem("psf_best", String(this.best));
    localStorage.setItem("psf_charbest", JSON.stringify(this.charBest));
  },
};

/* ---------- canvas sizing ---------- */
let W = 0, H = 0, DPR = 1;
let arena = { x0: 0, y0: 0, x1: 0, y1: 0 };
let horizonY = 0;
const isTouch = matchMedia("(pointer: coarse)").matches;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  horizonY = clamp(H * 0.28, 100, 230);
  arena = {
    x0: 20, y0: horizonY + 26,
    x1: W - 20, y1: H - (isTouch ? 132 : 56),
  };
  buildDecor();
  if (G.state === "play" || G.state === "over") {
    G.player.x = clamp(G.player.x, arena.x0 + 20, arena.x1 - 20);
    G.player.y = clamp(G.player.y, arena.y0 + 20, arena.y1 - 20);
  }
}
window.addEventListener("resize", resize);

/* ---------- background decor ---------- */
let decor = { tufts: [], flowers: [], bgStars: [], fireflies: [], mountains: [] };
function buildDecor() {
  const rng = mulberry32(20260611);
  decor.bgStars = [];
  for (let i = 0; i < 110; i++) {
    decor.bgStars.push({ x: rng() * W, y: rng() * horizonY * 0.96, r: 0.5 + rng() * 1.4, p: rng() * TAU, s: 0.5 + rng() * 1.5 });
  }
  decor.mountains = [];
  for (const [h, alpha] of [[0.55, 0.9], [0.36, 0.65]]) {
    const pts = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      pts.push({ x: (W * i) / n, y: horizonY - (rng() * 0.6 + 0.4) * horizonY * h * (0.4 + 0.6 * Math.sin((i / n) * Math.PI)) });
    }
    decor.mountains.push({ pts, alpha });
  }
  decor.tufts = [];
  const area = Math.max(1, (arena.x1 - arena.x0) * (arena.y1 - arena.y0));
  const nT = clamp(Math.round(area / 9000), 24, 110);
  for (let i = 0; i < nT; i++) {
    decor.tufts.push({
      x: arena.x0 + rng() * (arena.x1 - arena.x0),
      y: arena.y0 + rng() * (arena.y1 - arena.y0),
      s: 5 + rng() * 8, b: rng() * TAU,
    });
  }
  decor.flowers = [];
  for (let i = 0; i < clamp(Math.round(area / 30000), 8, 26); i++) {
    decor.flowers.push({
      x: arena.x0 + rng() * (arena.x1 - arena.x0),
      y: arena.y0 + rng() * (arena.y1 - arena.y0),
      c: ["#5eead4", "#a78bfa", "#f9a8d4"][Math.floor(rng() * 3)], p: rng() * TAU,
    });
  }
  decor.fireflies = [];
  for (let i = 0; i < 14; i++) {
    decor.fireflies.push({ x: rng() * W, y: horizonY + rng() * (H - horizonY), p: rng() * TAU, s: 0.4 + rng() * 0.8 });
  }
}

/* ============================================================
   GAME STATE
   ============================================================ */
const PLAY_TIME = 90;
const G = {
  state: "title",       // title | select | play | over | result
  char: null,
  t: 0,                  // global clock (always runs, for bg anim)
  elapsed: 0,            // play elapsed
  countdown: 0,
  paused: false,
  score: 0, combo: 0, comboT: 0, maxCombo: 0,
  hearts: 3,
  starsGot: 0, banished: 0,
  fever: false,
  player: null,
  stars: [], wisps: [], spikes: [], particles: [], floats: [], waves: [],
  skill: { cdLeft: 0 },
  magnetT: 0, slowT: 0, freezeT: 0, stealthT: 0, shieldT: 0,
  shakeT: 0, shakeMag: 0, flashT: 0,
  overT: 0, diedEarly: false,
  starTimer: 1, spikeTimer: 4,
  lowTickAt: 11,
};

function newPlayer(ch) {
  return {
    x: (arena.x0 + arena.x1) / 2, y: (arena.y0 + arena.y1) / 2,
    vx: 0, vy: 0, face: 1, r: 24,
    spd: 248 * ch.stats.spd,
    invulnT: 0, stunT: 0, dashT: 0,
    trail: [],
  };
}

function startGame(ch) {
  G.char = ch;
  G.state = "play";
  G.elapsed = 0; G.countdown = 3.4;
  G.score = 0; G.combo = 0; G.comboT = 0; G.maxCombo = 0;
  G.hearts = 3; G.starsGot = 0; G.banished = 0; G.fever = false;
  G.stars = []; G.wisps = []; G.spikes = []; G.particles = []; G.floats = []; G.waves = [];
  G.skill.cdLeft = 0;
  G.magnetT = 0; G.slowT = 0; G.freezeT = 0; G.stealthT = 0; G.shieldT = 0;
  G.shakeT = 0; G.flashT = 0; G.overT = 0; G.diedEarly = false;
  G.starTimer = 0.8; G.spikeTimer = 5;
  G.lowTickAt = 11;
  G.paused = false;
  G.player = newPlayer(ch);
  UI.charTag.textContent = ch.name;
  UI.skillGlyph.textContent = SKILL_GLYPH[ch.skill.kind];
  UI.skillName.textContent = ch.skill.name;
  UI.fever.classList.add("hidden");
  renderHearts();
  updateScoreUI();
  showScreen("play");
}

/* ---------- HUD ---------- */
function renderHearts() {
  UI.hearts.innerHTML = "";
  const max = Math.max(4, G.hearts);
  for (let i = 0; i < 4; i++) {
    const s = document.createElement("span");
    s.className = "heart" + (i < G.hearts ? "" : " off");
    UI.hearts.appendChild(s);
  }
}
function multOf() { return 1 + Math.min(G.combo, 30) * 0.1; }
function updateScoreUI() {
  UI.score.textContent = G.score.toLocaleString();
  if (G.combo >= 2) {
    UI.combo.classList.remove("hidden");
    UI.comboNum.textContent = G.combo;
    UI.comboMult.textContent = "×" + multOf().toFixed(1);
    UI.combo.classList.remove("bump"); void UI.combo.offsetWidth; UI.combo.classList.add("bump");
  } else {
    UI.combo.classList.add("hidden");
  }
}

/* ---------- spawning ---------- */
function spawnStar() {
  const big = Math.random() < 0.12;
  const m = 30;
  G.stars.push({
    x: rnd(arena.x0 + m, arena.x1 - m),
    y: rnd(arena.y0 + m, arena.y1 - m),
    r: big ? 19 : 13, big,
    state: "fall", fallT: 0.85,
    life: 7.5, t: rnd(TAU), homing: false,
  });
}
function spawnWisp() {
  const p = G.player;
  let x, y, tries = 0;
  do {
    const side = Math.floor(rnd(4));
    if (side === 0) { x = arena.x0 + 10; y = rnd(arena.y0, arena.y1); }
    else if (side === 1) { x = arena.x1 - 10; y = rnd(arena.y0, arena.y1); }
    else if (side === 2) { x = rnd(arena.x0, arena.x1); y = arena.y0 + 10; }
    else { x = rnd(arena.x0, arena.x1); y = arena.y1 - 10; }
    tries++;
  } while (tries < 8 && dist2(x, y, p.x, p.y) < 220 * 220);
  G.wisps.push({ x, y, r: 17, riseT: 1.0, wobble: rnd(TAU), wanderA: rnd(TAU), dead: false });
}
function spawnSpikes() {
  const n = Math.min(1 + Math.floor(G.elapsed / 28), 3);
  for (let i = 0; i < n; i++) {
    const m = 40;
    G.spikes.push({
      x: rnd(arena.x0 + m, arena.x1 - m),
      y: rnd(arena.y0 + m, arena.y1 - m),
      r: 56, phase: "warn", t: 1.15,
    });
  }
}
function addFloat(x, y, text, color = "#fbd45c", size = 16) {
  G.floats.push({ x, y, t: 0.9, text, color, size });
}
function burstParticles(x, y, color, n = 14, spd = 160, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), v = rnd(0.3, 1) * spd;
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: rnd(0.35, 0.8), maxLife: 0.8,
      size: rnd(2, 5) * (opts.sizeMul || 1), color, grav: opts.grav || 0, add: opts.add !== false,
    });
  }
}

/* ---------- skill activation ---------- */
function trySkill() {
  if (G.state !== "play" || G.countdown > 0 || G.paused || G.skill.cdLeft > 0 || G.player.stunT > 0) return;
  const ch = G.char, sk = ch.skill, p = G.player;
  G.skill.cdLeft = sk.cd;
  FX.skill(sk.kind);
  switch (sk.kind) {
    case "dash": {
      p.dashT = sk.dur; p.invulnT = Math.max(p.invulnT, sk.dur + 0.08);
      break;
    }
    case "blink": {
      let dx = p.vx, dy = p.vy;
      if (Math.abs(dx) + Math.abs(dy) < 10) { dx = p.face; dy = 0; }
      const len = Math.hypot(dx, dy) || 1;
      const nx = clamp(p.x + (dx / len) * sk.dist, arena.x0 + 20, arena.x1 - 20);
      const ny = clamp(p.y + (dy / len) * sk.dist, arena.y0 + 20, arena.y1 - 20);
      burstParticles(p.x, p.y, "#a78bfa", 16, 140);
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        G.particles.push({
          x: lerp(p.x, nx, i / steps), y: lerp(p.y, ny, i / steps),
          vx: rnd(-20, 20), vy: rnd(-30, -5), life: 0.4, maxLife: 0.4, size: 4, color: "#c4b5fd", grav: 0, add: true,
        });
      }
      p.x = nx; p.y = ny; p.invulnT = Math.max(p.invulnT, 0.55);
      burstParticles(nx, ny, "#5eead4", 16, 160);
      break;
    }
    case "burst": {
      if (sk.roll) { p.dashT = 0.32; p.invulnT = Math.max(p.invulnT, 0.5); }
      G.waves.push({ x: p.x, y: p.y, t: 0, max: sk.r, color: sk.roll ? "#fbd45c" : "#fb923c" });
      let got = 0;
      for (const w of G.wisps) {
        if (!w.dead && dist2(p.x, p.y, w.x, w.y) < sk.r * sk.r) {
          w.dead = true; got++;
          G.banished++;
          burstParticles(w.x, w.y, "#9d8cff", 16, 180);
          addFloat(w.x, w.y - 20, "+150", "#c4b5fd");
          G.score += Math.round(150 * G.char.stats.charm);
        }
      }
      G.spikes = G.spikes.filter((s) => dist2(p.x, p.y, s.x, s.y) > sk.r * sk.r);
      if (got > 0) { FX.banish(); updateScoreUI(); }
      burstParticles(p.x, p.y, sk.roll ? "#fbd45c" : "#fb923c", 26, 260);
      G.shakeT = 0.25; G.shakeMag = 6;
      break;
    }
    case "magnet": {
      G.magnetT = sk.dur;
      G.waves.push({ x: p.x, y: p.y, t: 0, max: sk.r, color: "#5eead4" });
      break;
    }
    case "heal": {
      if (G.hearts < 4) {
        G.hearts++;
        renderHearts();
        addFloat(p.x, p.y - 50, "♥ かいふく！", "#fb7185", 18);
      } else {
        G.score += 500;
        addFloat(p.x, p.y - 50, "まんたん +500", "#fbd45c", 16);
        updateScoreUI();
      }
      burstParticles(p.x, p.y - 10, "#f9a8d4", 22, 120, { grav: -60 });
      break;
    }
    case "shield": {
      G.shieldT = sk.dur;
      burstParticles(p.x, p.y, "#7ddb7f", 18, 140);
      break;
    }
    case "slow": {
      G.slowT = sk.dur;
      G.waves.push({ x: p.x, y: p.y, t: 0, max: Math.max(W, H) * 0.8, color: "#9cc3f7" });
      for (let i = 0; i < 8; i++) addFloat(p.x + rnd(-60, 60), p.y - rnd(20, 70), "♪", "#9cc3f7", 14 + rnd(8));
      break;
    }
    case "freeze": {
      G.freezeT = sk.dur;
      G.waves.push({ x: p.x, y: p.y, t: 0, max: Math.max(W, H) * 0.8, color: "#bfe8ff" });
      break;
    }
    case "stealth": {
      G.stealthT = sk.dur;
      for (const w of G.wisps) w.wanderA = rnd(TAU);
      burstParticles(p.x, p.y + 10, "#dcb06a", 24, 150, { grav: 120, add: false });
      break;
    }
  }
}

/* ---------- damage ---------- */
function hitPlayer() {
  const p = G.player;
  if (p.invulnT > 0 || p.dashT > 0) return;
  if (G.shieldT > 0) {
    G.shieldT = 0;
    p.invulnT = 1.1;
    addFloat(p.x, p.y - 50, "ガード！", "#7ddb7f", 18);
    burstParticles(p.x, p.y, "#7ddb7f", 20, 200);
    FX.skill("shield");
    return;
  }
  G.hearts--;
  G.combo = 0; G.comboT = 0;
  p.invulnT = 1.7; p.stunT = 0.4;
  G.shakeT = 0.35; G.shakeMag = 10;
  G.flashT = 0.4;
  renderHearts(); updateScoreUI();
  burstParticles(p.x, p.y, "#fb7185", 20, 220);
  FX.hit();
  if (G.hearts <= 0) {
    G.diedEarly = true;
    endGame();
  }
}

/* ---------- game over ---------- */
function endGame() {
  G.state = "over";
  G.overT = 1.6;
  announce(G.diedEarly ? "おしまい…" : "FINISH!");
  FX.finish();
}

function rankOf(score) {
  if (score >= 35000) return ["SS", "でんせつの ほしあつめめいじん！ こうや中が ひかりで あふれたよ！"];
  if (score >= 25000) return ["S", "すばらしい！ ほしぞらも びっくりの だいかつやく！"];
  if (score >= 16000) return ["A", "すごい！ なかまたちが はくしゅを おくっているよ！"];
  if (score >= 9000) return ["B", "いいかんじ！ つぎは もっと あつめられそう！"];
  return ["C", "おつかれさま！ カゲに きをつけて また ちょうせんしよう！"];
}

function showResult() {
  G.state = "result";
  const [rank, msg] = rankOf(G.score);
  UI.resultKicker.textContent = G.diedEarly ? "カゲに つかまっちゃった…" : "よるが あけたよ";
  UI.resultRank.textContent = rank;
  UI.resultScore.textContent = G.score.toLocaleString();
  UI.resultMsg.textContent = `${G.char.name}「${msg}」`;
  UI.resultRows.innerHTML = "";
  const rows = [
    ["あつめた星", `${G.starsGot}`],
    ["さいだいコンボ", `${G.maxCombo}`],
    ["はらったカゲ", `${G.banished}`],
  ];
  for (const [k, v] of rows) {
    const ek = document.createElement("div"); ek.className = "k"; ek.textContent = k;
    const ev = document.createElement("div"); ev.className = "v"; ev.textContent = v;
    UI.resultRows.append(ek, ev);
  }
  const isBest = G.score > Store.best;
  UI.resultBest.classList.toggle("hidden", !isBest);
  if (isBest) Store.best = G.score;
  if (G.score > (Store.charBest[G.char.id] || 0)) Store.charBest[G.char.id] = G.score;
  Store.save();
  showScreen("result");
}

/* ============================================================
   INPUT
   ============================================================ */
const keys = new Set();
window.addEventListener("keydown", (e) => {
  FX.ensure();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  if (e.key === " " || e.key.toLowerCase() === "j") trySkill();
  if ((e.key.toLowerCase() === "p" || e.key === "Escape") && G.state === "play" && G.countdown <= 0) togglePause();
  if (e.key.toLowerCase() === "m") setMute(!FX.muted);
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

const joy = { active: false, pid: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
cv.addEventListener("pointerdown", (e) => {
  FX.ensure();
  if (G.state !== "play") return;
  joy.active = true; joy.pid = e.pointerId;
  joy.ox = e.clientX; joy.oy = e.clientY; joy.dx = 0; joy.dy = 0;
  UI.stick.classList.remove("hidden");
  UI.stick.style.left = joy.ox + "px"; UI.stick.style.top = joy.oy + "px";
  UI.stickKnob.style.transform = "translate(-50%,-50%)";
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove", (e) => {
  if (!joy.active || e.pointerId !== joy.pid) return;
  const R = 46;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
  const len = Math.hypot(dx, dy);
  if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
  joy.dx = dx / R; joy.dy = dy / R;
  UI.stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
});
function joyEnd(e) {
  if (e.pointerId !== joy.pid) return;
  joy.active = false; joy.dx = 0; joy.dy = 0;
  UI.stick.classList.add("hidden");
}
cv.addEventListener("pointerup", joyEnd);
cv.addEventListener("pointercancel", joyEnd);

UI.btnSkill.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); FX.ensure(); trySkill(); });

function inputVector() {
  let x = 0, y = 0;
  if (keys.has("a") || keys.has("arrowleft")) x -= 1;
  if (keys.has("d") || keys.has("arrowright")) x += 1;
  if (keys.has("w") || keys.has("arrowup")) y -= 1;
  if (keys.has("s") || keys.has("arrowdown")) y += 1;
  if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; }
  if (joy.active) {
    const l = Math.hypot(joy.dx, joy.dy);
    if (l > 0.15) return { x: joy.dx, y: joy.dy };
  }
  return { x: 0, y: 0 };
}

/* ---------- pause ---------- */
function togglePause() {
  if (G.state !== "play") return;
  G.paused = !G.paused;
  UI.pause.classList.toggle("on", G.paused);
}
$("btnPause").addEventListener("click", () => { FX.ensure(); togglePause(); });
$("btnResume").addEventListener("click", togglePause);
$("btnRestart").addEventListener("click", () => { startGame(G.char); });
$("btnQuit").addEventListener("click", () => { G.state = "title"; G.paused = false; setupTitle(); showScreen("title"); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && G.state === "play" && !G.paused && G.countdown <= 0) togglePause();
});

/* ---------- mute ---------- */
function setMute(m) {
  FX.ensure();
  FX.setMuted(m);
  $("btnMute").classList.toggle("muted", m);
  $("btnMute2").textContent = "サウンド: " + (m ? "OFF" : "ON");
}
$("btnMute").addEventListener("click", () => setMute(!FX.muted));
$("btnMute2").addEventListener("click", () => setMute(!FX.muted));

/* ============================================================
   UPDATE
   ============================================================ */
function update(dt) {
  G.t += dt;
  // bg fireflies always drift
  for (const f of decor.fireflies) {
    f.x += Math.cos(f.p + G.t * 0.3) * 12 * dt * f.s;
    f.y += Math.sin(f.p * 1.7 + G.t * 0.23) * 9 * dt * f.s;
    if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20;
    f.y = clamp(f.y, horizonY - 30, H + 10);
  }

  if (G.state === "over") {
    updateParticles(dt);
    G.overT -= dt;
    if (G.overT <= 0) showResult();
    return;
  }
  if (G.state !== "play" || G.paused) return;

  FX.pluckStep(true);

  /* countdown */
  if (G.countdown > 0) {
    const before = Math.ceil(G.countdown - 0.4);
    G.countdown -= dt;
    const after = Math.ceil(G.countdown - 0.4);
    if (after !== before) {
      if (after >= 1) { announce(String(after)); FX.count(); }
      else if (after === 0) { announce("GO!"); FX.go(); }
    }
    updateParticles(dt);
    return;
  }

  G.elapsed += dt;
  const left = PLAY_TIME - G.elapsed;
  UI.timer.textContent = Math.max(0, left).toFixed(1);
  UI.timer.classList.toggle("low", left <= 10);
  if (left <= 10 && left < G.lowTickAt) { FX.tick(); G.lowTickAt = Math.floor(left); }
  if (left <= 0) { endGame(); return; }

  const p = G.player;

  /* timers */
  for (const k of ["magnetT", "slowT", "freezeT", "stealthT", "shieldT", "shakeT", "flashT"]) G[k] = Math.max(0, G[k] - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.stunT = Math.max(0, p.stunT - dt);
  p.dashT = Math.max(0, p.dashT - dt);
  G.skill.cdLeft = Math.max(0, G.skill.cdLeft - dt);

  /* combo decay */
  if (G.combo > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) { G.combo = 0; updateScoreUI(); }
  }
  const fever = G.combo >= 12;
  if (fever && !G.fever) { FX.feverFx(); UI.fever.classList.remove("hidden"); }
  if (!fever && G.fever) UI.fever.classList.add("hidden");
  G.fever = fever;

  /* skill button UI */
  const frac = G.char.skill.cd > 0 ? 1 - G.skill.cdLeft / G.char.skill.cd : 1;
  UI.skillCd.style.background = frac >= 1 ? "none"
    : `conic-gradient(transparent ${frac * 360}deg, rgba(8,12,30,0.82) ${frac * 360}deg)`;
  UI.btnSkill.classList.toggle("ready", frac >= 1);

  /* player move */
  const iv = inputVector();
  const dashMul = p.dashT > 0 ? 3.1 : 1;
  const stunMul = p.stunT > 0 ? 0 : 1;
  const tx = iv.x * p.spd * dashMul * stunMul;
  const ty = iv.y * p.spd * dashMul * stunMul;
  const k = Math.min(1, dt * 13);
  p.vx += (tx - p.vx) * k;
  p.vy += (ty - p.vy) * k;
  p.x = clamp(p.x + p.vx * dt, arena.x0 + p.r * 0.7, arena.x1 - p.r * 0.7);
  p.y = clamp(p.y + p.vy * dt, arena.y0 + p.r * 0.5, arena.y1 - p.r * 0.4);
  if (Math.abs(p.vx) > 14) p.face = p.vx > 0 ? 1 : -1;
  p.trail.unshift({ x: p.x, y: p.y });
  if (p.trail.length > 9) p.trail.pop();
  if (p.dashT > 0 && Math.random() < 0.6) {
    G.particles.push({ x: p.x + rnd(-10, 10), y: p.y + rnd(-4, 10), vx: -p.vx * 0.15, vy: rnd(-20, 0), life: 0.3, maxLife: 0.3, size: 4, color: "#5eead4", grav: 0, add: true });
  }

  /* star spawning */
  G.starTimer -= dt * (G.fever ? 1.45 : 1);
  const maxStars = clamp(Math.round(((arena.x1 - arena.x0) * (arena.y1 - arena.y0)) / 70000), 3, 7) + (G.fever ? 2 : 0);
  if (G.starTimer <= 0 && G.stars.length < maxStars) {
    spawnStar();
    G.starTimer = lerp(1.5, 0.9, clamp(G.elapsed / PLAY_TIME, 0, 1));
  }

  /* stars */
  for (let i = G.stars.length - 1; i >= 0; i--) {
    const s = G.stars[i];
    s.t += dt;
    if (s.state === "fall") {
      s.fallT -= dt;
      if (s.fallT <= 0) {
        s.state = "idle";
        burstParticles(s.x, s.y, s.big ? "#ffb84d" : "#ffd95e", 10, 110);
      }
      continue;
    }
    /* magnet pull */
    if (G.magnetT > 0 && dist2(p.x, p.y, s.x, s.y) < G.char.skill.r * G.char.skill.r) s.homing = true;
    if (s.homing) {
      const dx = p.x - s.x, dy = p.y - s.y, l = Math.hypot(dx, dy) || 1;
      const sp = 560;
      s.x += (dx / l) * sp * dt; s.y += (dy / l) * sp * dt;
    }
    s.life -= dt;
    if (s.life <= 0) { G.stars.splice(i, 1); continue; }
    const rr = p.r + s.r + 7;
    if (dist2(p.x, p.y, s.x, s.y) < rr * rr) {
      G.stars.splice(i, 1);
      G.combo++; G.comboT = 3.5;
      G.maxCombo = Math.max(G.maxCombo, G.combo);
      G.starsGot++;
      let base = s.big ? 400 : 100;
      if (G.fever) base *= 2;
      const gain = Math.round(base * multOf() * G.char.stats.charm);
      G.score += gain;
      addFloat(s.x, s.y - 18, "+" + gain, s.big ? "#ffb84d" : "#ffd95e", s.big ? 19 : 15);
      burstParticles(s.x, s.y, s.big ? "#ffb84d" : "#ffd95e", s.big ? 18 : 10, 150);
      if (s.big) FX.big(); else FX.collect(G.combo);
      updateScoreUI();
    }
  }

  /* wisp spawning */
  const targetW = Math.min(1 + Math.floor(G.elapsed / 17), 5);
  if (G.wisps.filter((w) => !w.dead).length < targetW) spawnWisp();
  G.wisps = G.wisps.filter((w) => !w.dead);

  /* wisps */
  const slowMul = G.freezeT > 0 ? 0 : G.slowT > 0 ? 0.32 : 1;
  for (const w of G.wisps) {
    w.wobble += dt * 3;
    if (w.riseT > 0) { w.riseT -= dt; continue; }
    const wspd = Math.min(72 + G.elapsed * 1.1, 155) * slowMul;
    if (G.stealthT > 0) {
      w.wanderA += rnd(-1.5, 1.5) * dt;
      w.x += Math.cos(w.wanderA) * wspd * 0.6 * dt;
      w.y += Math.sin(w.wanderA) * wspd * 0.6 * dt;
    } else {
      const dx = p.x - w.x, dy = p.y - w.y, l = Math.hypot(dx, dy) || 1;
      w.x += (dx / l) * wspd * dt + Math.cos(w.wobble) * 14 * dt;
      w.y += (dy / l) * wspd * dt + Math.sin(w.wobble * 1.3) * 14 * dt;
    }
    w.x = clamp(w.x, arena.x0 + 10, arena.x1 - 10);
    w.y = clamp(w.y, arena.y0 + 10, arena.y1 - 10);
    const rr = p.r + w.r - 6;
    if (dist2(p.x, p.y, w.x, w.y) < rr * rr) {
      if (G.freezeT > 0) {
        w.dead = true; G.banished++;
        G.score += Math.round(100 * G.char.stats.charm);
        addFloat(w.x, w.y - 20, "パリン！ +100", "#bfe8ff", 15);
        burstParticles(w.x, w.y, "#bfe8ff", 16, 190);
        FX.shatter(); updateScoreUI();
      } else if (G.stealthT <= 0) {
        hitPlayer();
        if (G.state !== "play") return;
      }
    }
  }

  /* spikes */
  G.spikeTimer -= dt;
  if (G.spikeTimer <= 0) {
    spawnSpikes();
    G.spikeTimer = lerp(5.2, 3.4, clamp(G.elapsed / PLAY_TIME, 0, 1));
  }
  for (let i = G.spikes.length - 1; i >= 0; i--) {
    const s = G.spikes[i];
    s.t -= dt * (G.freezeT > 0 ? 0.25 : 1);
    if (s.phase === "warn" && s.t <= 0) {
      s.phase = "up"; s.t = 0.7;
      FX.noise(0.15, { vol: 0.07, freq: 500 });
      burstParticles(s.x, s.y, "#8b5cf6", 10, 120);
    } else if (s.phase === "up") {
      const rr = s.r * 0.82;
      if (dist2(p.x, p.y, s.x, s.y) < rr * rr) hitPlayer();
      if (G.state !== "play") return;
      if (s.t <= 0) G.spikes.splice(i, 1);
    }
  }

  /* waves */
  for (let i = G.waves.length - 1; i >= 0; i--) {
    const w = G.waves[i];
    w.t += dt * 2.2;
    if (w.t >= 1) G.waves.splice(i, 1);
  }

  updateParticles(dt);
}

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
    pt.vy += (pt.grav || 0) * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
  }
  for (let i = G.floats.length - 1; i >= 0; i--) {
    const f = G.floats[i];
    f.t -= dt; f.y -= 38 * dt;
    if (f.t <= 0) G.floats.splice(i, 1);
  }
}

/* ============================================================
   RENDER
   ============================================================ */
function starPath(c, x, y, R, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = rot - Math.PI / 2 + (i / 5) * TAU;
    const a2 = a1 + Math.PI / 5;
    c.lineTo(x + Math.cos(a1) * R, y + Math.sin(a1) * R);
    c.lineTo(x + Math.cos(a2) * R * 0.45, y + Math.sin(a2) * R * 0.45);
  }
  c.closePath();
}

function renderBackground() {
  /* sky */
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, "#05071a");
  sky.addColorStop(0.7, "#101739");
  sky.addColorStop(1, "#1b2750");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  /* bg stars */
  for (const s of decor.bgStars) {
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(G.t * s.s + s.p));
    ctx.globalAlpha = a;
    ctx.fillStyle = "#dfe8ff";
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  /* aurora */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let band = 0; band < 2; band++) {
    const yBase = horizonY * (0.3 + band * 0.22);
    const grad = ctx.createLinearGradient(0, yBase - 40, 0, yBase + 60);
    const col = band === 0 ? "94,234,212" : "167,139,250";
    grad.addColorStop(0, `rgba(${col},0)`);
    grad.addColorStop(0.5, `rgba(${col},0.10)`);
    grad.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, yBase + 60);
    for (let x = 0; x <= W; x += 24) {
      ctx.lineTo(x, yBase + Math.sin(x * 0.008 + G.t * (0.4 + band * 0.2) + band * 2) * 26 - 10);
    }
    ctx.lineTo(W, yBase + 60);
    ctx.closePath();
    ctx.fill();
  }
  /* moon */
  const mx = W * 0.84, my = horizonY * 0.34;
  const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 70);
  mg.addColorStop(0, "rgba(240,244,255,0.5)");
  mg.addColorStop(0.25, "rgba(200,214,255,0.12)");
  mg.addColorStop(1, "rgba(200,214,255,0)");
  ctx.fillStyle = mg;
  ctx.fillRect(mx - 70, my - 70, 140, 140);
  ctx.restore();
  ctx.fillStyle = "#e8edff";
  ctx.beginPath(); ctx.arc(mx, my, 16, 0, TAU); ctx.fill();
  ctx.fillStyle = "#101739";
  ctx.beginPath(); ctx.arc(mx - 7, my - 4, 14, 0, TAU); ctx.fill();

  /* mountains */
  for (const m of decor.mountains) {
    ctx.fillStyle = `rgba(10, 15, 38, ${m.alpha})`;
    ctx.beginPath();
    ctx.moveTo(-10, horizonY + 2);
    for (const pt of m.pts) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(W + 10, horizonY + 2);
    ctx.closePath();
    ctx.fill();
  }

  /* meadow */
  const mdw = ctx.createLinearGradient(0, horizonY, 0, H);
  mdw.addColorStop(0, "#1d2b52");
  mdw.addColorStop(0.35, "#15254a");
  mdw.addColorStop(1, "#0a1c30");
  ctx.fillStyle = mdw;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  /* tufts */
  ctx.strokeStyle = "rgba(120, 160, 200, 0.18)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const t of decor.tufts) {
    const sway = Math.sin(G.t * 1.2 + t.b) * 2;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y); ctx.quadraticCurveTo(t.x - 5 + sway, t.y - t.s, t.x - 3 + sway, t.y - t.s * 1.2);
    ctx.moveTo(t.x, t.y); ctx.quadraticCurveTo(t.x + sway, t.y - t.s * 1.3, t.x + sway, t.y - t.s * 1.5);
    ctx.moveTo(t.x + 4, t.y); ctx.quadraticCurveTo(t.x + 5 + sway, t.y - t.s, t.x + 3 + sway, t.y - t.s * 1.2);
    ctx.stroke();
  }
  /* glow flowers */
  for (const f of decor.flowers) {
    const a = 0.25 + 0.2 * Math.sin(G.t * 1.5 + f.p);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 2.4, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* fireflies */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const f of decor.fireflies) {
    const a = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(G.t * 2 + f.p * 3));
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 7);
    g.addColorStop(0, `rgba(190, 246, 222, ${a})`);
    g.addColorStop(1, "rgba(190,246,222,0)");
    ctx.fillStyle = g;
    ctx.fillRect(f.x - 7, f.y - 7, 14, 14);
  }
  ctx.restore();
}

function renderArenaBorder() {
  ctx.save();
  ctx.strokeStyle = "rgba(94, 234, 212, 0.16)";
  ctx.lineWidth = 1.5;
  const r = 18;
  ctx.beginPath();
  ctx.roundRect(arena.x0, arena.y0 - 14, arena.x1 - arena.x0, arena.y1 - arena.y0 + 18, r);
  ctx.stroke();
  ctx.restore();
}

function renderShadowBlob(x, y, r, alpha = 0.3) {
  ctx.fillStyle = `rgba(4, 8, 20, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.34, 0, 0, TAU);
  ctx.fill();
}

function renderStar(s) {
  if (s.state === "fall") {
    const prog = 1 - s.fallT / 0.85;
    /* landing marker */
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = s.big ? "#ffb84d" : "#ffd95e";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 16 * (1 - prog * 0.5), 7 * (1 - prog * 0.5), 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    /* falling streak */
    const fy = s.y - (1 - prog) * (s.y - (-30));
    ctx.globalCompositeOperation = "lighter";
    const tg = ctx.createLinearGradient(s.x + 28, fy - 70, s.x, fy);
    tg.addColorStop(0, "rgba(255,217,94,0)");
    tg.addColorStop(1, "rgba(255,217,94,0.55)");
    ctx.strokeStyle = tg;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x + 28, fy - 70); ctx.lineTo(s.x, fy); ctx.stroke();
    ctx.globalAlpha = 1;
    starPath(ctx, s.x, fy, s.r, s.t * 3);
    ctx.fillStyle = "#fff3c4";
    ctx.fill();
    ctx.restore();
    return;
  }
  const blink = s.life < 2 ? (Math.sin(s.life * 16) > 0 ? 1 : 0.35) : 1;
  const bob = Math.sin(s.t * 3) * 3;
  renderShadowBlob(s.x, s.y + 6, s.r * 0.9, 0.25 * blink);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.shadowColor = s.big ? "rgba(255,184,77,0.9)" : "rgba(255,217,94,0.8)";
  ctx.shadowBlur = G.fever ? 26 : 16;
  starPath(ctx, s.x, s.y - 8 + bob, s.r * (1 + 0.06 * Math.sin(s.t * 5)), s.t * 0.8);
  const grad = ctx.createRadialGradient(s.x, s.y - 8 + bob, 0, s.x, s.y - 8 + bob, s.r);
  grad.addColorStop(0, "#fff7d6");
  grad.addColorStop(1, s.big ? "#ffac33" : "#ffd95e");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = s.big ? "#d97f1c" : "#d9a91c";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (s.big) {
    ctx.globalAlpha = blink * (0.5 + 0.3 * Math.sin(s.t * 4));
    ctx.strokeStyle = "#ffd95e";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y - 8 + bob, s.r + 7, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function renderWisp(w) {
  const rise = w.riseT > 0 ? 1 - w.riseT : 1;
  const bob = Math.sin(w.wobble) * 3;
  const y = w.y - 14 + bob;
  renderShadowBlob(w.x, w.y + 4, w.r * 0.9, 0.3 * rise);
  ctx.save();
  ctx.globalAlpha = rise * (G.stealthT > 0 ? 0.65 : 1);
  /* aura */
  ctx.globalCompositeOperation = "lighter";
  const ag = ctx.createRadialGradient(w.x, y, 2, w.x, y, w.r * 2.1);
  const auraCol = G.freezeT > 0 ? "150,210,255" : "124,92,255";
  ag.addColorStop(0, `rgba(${auraCol},${0.34 + 0.1 * Math.sin(w.wobble * 2)})`);
  ag.addColorStop(1, `rgba(${auraCol},0)`);
  ctx.fillStyle = ag;
  ctx.fillRect(w.x - w.r * 2.2, y - w.r * 2.2, w.r * 4.4, w.r * 4.4);
  ctx.globalCompositeOperation = "source-over";
  /* body with wavy bottom */
  ctx.beginPath();
  ctx.arc(w.x, y, w.r, Math.PI, 0);
  const seg = 4;
  for (let i = 0; i <= seg; i++) {
    const xx = w.x + w.r - (i / seg) * w.r * 2;
    const yy = y + w.r * 0.7 + Math.sin(w.wobble * 2 + i * 2) * 3 + (i % 2 === 0 ? 4 : -2);
    ctx.lineTo(xx, yy);
  }
  ctx.closePath();
  ctx.fillStyle = G.freezeT > 0 ? "#274a66" : "#191232";
  ctx.fill();
  ctx.strokeStyle = G.freezeT > 0 ? "#9fd7f5" : "#4c3a78";
  ctx.lineWidth = 2;
  ctx.stroke();
  /* eyes */
  ctx.fillStyle = G.freezeT > 0 ? "#d9f2ff" : "#c4b5fd";
  for (const sgn of [-1, 1]) {
    ctx.save();
    ctx.translate(w.x + sgn * 6, y - 2);
    ctx.rotate(sgn * -0.3);
    ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 4.6, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* ice crystal when frozen */
  if (G.freezeT > 0) {
    ctx.strokeStyle = "rgba(220, 245, 255, 0.9)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(w.x - Math.cos(a) * (w.r + 5), y - Math.sin(a) * (w.r + 5));
      ctx.lineTo(w.x + Math.cos(a) * (w.r + 5), y + Math.sin(a) * (w.r + 5));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderSpike(s) {
  ctx.save();
  if (s.phase === "warn") {
    const prog = 1 - s.t / 1.15;
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(G.t * 10);
    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * prog, s.r * prog * 0.4, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = "#8b5cf6";
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * prog, s.r * prog * 0.4, 0, 0, TAU); ctx.fill();
  } else {
    const prog = clamp(s.t / 0.7, 0, 1);
    const hmax = 42 * Math.sin(Math.min(1, (1 - prog) * 4 + 0.2) * Math.PI * 0.5 + 0) || 42;
    ctx.globalAlpha = Math.min(1, prog * 3);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + s.x;
      const dx = Math.cos(a) * s.r * 0.55;
      const dy = Math.sin(a) * s.r * 0.22;
      const h = hmax * (0.6 + 0.4 * Math.sin(i * 2.7));
      const g = ctx.createLinearGradient(s.x + dx, s.y + dy, s.x + dx, s.y + dy - h);
      g.addColorStop(0, "#2a1b4e");
      g.addColorStop(1, "#a78bfa");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.x + dx - 7, s.y + dy);
      ctx.lineTo(s.x + dx, s.y + dy - h);
      ctx.lineTo(s.x + dx + 7, s.y + dy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "#8b5cf6";
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 0.85, s.r * 0.34, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function renderPlayer() {
  const p = G.player;
  const ch = G.char;
  const moving = Math.hypot(p.vx, p.vy) > 30;
  const bob = moving ? Math.sin(G.t * 13) * 3 : Math.sin(G.t * 3) * 1.5;
  const sp = makeSprite(ch.id, 96);
  const size = p.r * 2.7;

  renderShadowBlob(p.x, p.y + 6, p.r, 0.35);

  /* dash trail ghosts */
  if (p.dashT > 0) {
    for (let i = 2; i < p.trail.length; i += 2) {
      const tp = p.trail[i];
      ctx.save();
      ctx.globalAlpha = 0.25 * (1 - i / p.trail.length);
      ctx.translate(tp.x, tp.y - p.r + 2);
      ctx.scale(p.face, 1);
      ctx.drawImage(sp.canvas, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  ctx.save();
  const blink = p.invulnT > 0 && p.dashT <= 0 ? (Math.sin(G.t * 30) > 0 ? 0.45 : 0.9) : 1;
  ctx.globalAlpha = blink * (G.stealthT > 0 ? 0.5 : 1);
  ctx.translate(p.x, p.y - p.r + 2 - bob);
  const sq = moving ? 1 + Math.sin(G.t * 13) * 0.04 : 1;
  ctx.scale(p.face * sq, 2 - sq);
  ctx.drawImage(sp.canvas, -size / 2, -size / 2, size, size);
  ctx.restore();

  /* shield bubble */
  if (G.shieldT > 0) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(G.t * 6);
    ctx.strokeStyle = "#7ddb7f";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(p.x, p.y - p.r + 2, p.r * 1.7, G.t, G.t + TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#7ddb7f";
    ctx.beginPath(); ctx.arc(p.x, p.y - p.r + 2, p.r * 1.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* magnet ring */
  if (G.magnetT > 0) {
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.15 * Math.sin(G.t * 8);
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y - 10, ch.skill.r * (0.9 + 0.1 * Math.sin(G.t * 5)), 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function renderWaves() {
  for (const w of G.waves) {
    const r = w.t * w.max;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (1 - w.t) * 0.5;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 4 * (1 - w.t) + 1;
    ctx.beginPath(); ctx.ellipse(w.x, w.y - 10, r, r * 0.6, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function renderParticles() {
  for (const pt of G.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    if (pt.add) ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * a, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = "center";
  for (const f of G.floats) {
    ctx.globalAlpha = clamp(f.t / 0.4, 0, 1);
    ctx.font = `800 ${f.size}px Orbitron, "M PLUS Rounded 1c", sans-serif`;
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 10;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (G.shakeT > 0) {
    ctx.translate(rnd(-1, 1) * G.shakeMag * G.shakeT, rnd(-1, 1) * G.shakeMag * G.shakeT);
  }
  renderBackground();

  const inPlay = G.state === "play" || G.state === "over";
  if (inPlay) {
    renderArenaBorder();
    for (const s of G.spikes) renderSpike(s);
    /* depth sort: stars(idle) + wisps + player by y */
    const ents = [];
    for (const s of G.stars) if (s.state === "idle") ents.push({ y: s.y, fn: () => renderStar(s) });
    for (const w of G.wisps) ents.push({ y: w.y, fn: () => renderWisp(w) });
    ents.push({ y: G.player.y, fn: renderPlayer });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.fn();
    for (const s of G.stars) if (s.state === "fall") renderStar(s);
    renderWaves();
    renderParticles();

    /* fever golden haze */
    if (G.fever) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.05 + 0.02 * Math.sin(G.t * 6);
      ctx.fillStyle = "#fbd45c";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    /* hit flash */
    if (G.flashT > 0) {
      ctx.save();
      ctx.globalAlpha = G.flashT * 0.5;
      const fg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      fg.addColorStop(0, "rgba(251,113,133,0)");
      fg.addColorStop(1, "rgba(251,113,133,0.7)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  ctx.restore();

  /* vignette */
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(2,4,14,0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

/* ============================================================
   TITLE & SELECT SETUP
   ============================================================ */
function setupTitle() {
  UI.titleFloats.innerHTML = "";
  const picks = [...CHARACTERS].sort(() => Math.random() - 0.5).slice(0, 6);
  const spots = [
    { l: "6%", t: "12%" }, { l: "84%", t: "16%" }, { l: "10%", t: "68%" },
    { l: "82%", t: "64%" }, { l: "20%", t: "36%" }, { l: "74%", t: "40%" },
  ];
  picks.forEach((ch, i) => {
    const c = document.createElement("canvas");
    const sz = 64 + Math.floor(Math.random() * 30);
    c.style.width = c.style.height = sz + "px";
    c.style.left = spots[i].l; c.style.top = spots[i].t;
    c.style.animationDelay = (Math.random() * 4).toFixed(2) + "s";
    c.style.animationDuration = (5 + Math.random() * 3).toFixed(2) + "s";
    UI.titleFloats.appendChild(c);
    c.width = sz; c.height = sz;
    const sp = makeSprite(ch.id, 128);
    c.getContext("2d").drawImage(sp.canvas, 0, 0, sz, sz);
  });
  if (Store.best > 0) {
    UI.bestBadge.classList.remove("hidden");
    UI.bestBadge.textContent = "BEST " + Store.best.toLocaleString();
  }
}

let selectedChar = null;
function setupSelect() {
  if (UI.charGrid.childElementCount > 0) { refreshCardBests(); return; }
  for (const ch of CHARACTERS) {
    const card = document.createElement("button");
    card.className = "char-card";
    card.dataset.id = ch.id;
    const c = document.createElement("canvas");
    c.width = 76; c.height = 76;
    card.appendChild(c);
    const nm = document.createElement("div");
    nm.className = "c-name"; nm.textContent = ch.name;
    card.appendChild(nm);
    const tp = document.createElement("span");
    tp.className = "type-chip";
    tp.textContent = TYPE_INFO[ch.type].label;
    tp.style.background = TYPE_INFO[ch.type].color;
    card.appendChild(tp);
    const bs = document.createElement("div");
    bs.className = "c-best";
    card.appendChild(bs);
    card.addEventListener("click", () => { FX.ensure(); selectChar(ch); FX.tone(700, 0.08, { vol: 0.08 }); });
    UI.charGrid.appendChild(card);
    const sp = makeSprite(ch.id, 128);
    c.getContext("2d").drawImage(sp.canvas, 0, 0, 76, 76);
  }
  refreshCardBests();
}
function refreshCardBests() {
  for (const card of UI.charGrid.children) {
    const b = Store.charBest[card.dataset.id];
    card.querySelector(".c-best").textContent = b ? "★" + b.toLocaleString() : "";
  }
}
function selectChar(ch) {
  selectedChar = ch;
  for (const card of UI.charGrid.children) card.classList.toggle("sel", card.dataset.id === ch.id);
  drawSpriteInto(UI.selThumb, ch.id);
  UI.selName.textContent = ch.name;
  UI.selType.textContent = TYPE_INFO[ch.type].label;
  UI.selType.style.background = TYPE_INFO[ch.type].color;
  UI.selSkillName.textContent = `${SKILL_GLYPH[ch.skill.kind]} ${ch.skill.name}`;
  UI.selSkillDesc.textContent = ch.skill.desc + `（クールタイム ${ch.skill.cd}びょう）`;
  UI.selStats.innerHTML = "";
  const stats = [
    ["はやさ", (ch.stats.spd - 0.78) / 0.36],
    ["わざまわし", (1 / ch.skill.cd - 1 / 20) / (1 / 5 - 1 / 20)],
    ["おたから", (ch.stats.charm - 0.88) / 0.34],
  ];
  for (const [label, v] of stats) {
    const d = document.createElement("div");
    d.className = "stat";
    d.innerHTML = `<span>${label}</span><span class="stat-bar"><i style="width:${clamp(v, 0.08, 1) * 100}%"></i></span>`;
    UI.selStats.appendChild(d);
  }
  UI.btnGo.disabled = false;
}

/* ---------- buttons ---------- */
$("btnStart").addEventListener("click", () => {
  FX.ensure();
  FX.tone(880, 0.12, { vol: 0.1 });
  setupSelect();
  showScreen("select");
  G.state = "select";
});
$("btnBackTitle").addEventListener("click", () => { setupTitle(); showScreen("title"); G.state = "title"; });
UI.btnGo.addEventListener("click", () => { if (selectedChar) startGame(selectedChar); });
$("btnRetry").addEventListener("click", () => startGame(G.char));
$("btnChangeChar").addEventListener("click", () => { setupSelect(); showScreen("select"); G.state = "select"; });
$("btnShare").addEventListener("click", async (e) => {
  const [rank] = rankOf(G.score);
  const text = `PASAPASA STARFALL で ${G.char.name} と ${G.score.toLocaleString()}てん（ランク${rank}）をとったよ！ ⭐`;
  const url = location.href.split("#")[0];
  try {
    if (navigator.share) {
      await navigator.share({ title: "PASAPASA STARFALL", text, url });
    } else {
      await navigator.clipboard.writeText(text + "\n" + url);
      e.target.textContent = "コピーしたよ！";
      setTimeout(() => (e.target.textContent = "シェアする"), 1600);
    }
  } catch (_) { /* cancelled */ }
});

/* ============================================================
   MAIN LOOP
   ============================================================ */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000);
  lastT = now;
  if (W !== window.innerWidth || H !== window.innerHeight) resize();
  if (!G.paused) update(dt);
  render();
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
resize();
setupTitle();
showScreen("title");
setMuteUI();
function setMuteUI() {
  $("btnMute").classList.toggle("muted", FX.muted);
  $("btnMute2").textContent = "サウンド: " + (FX.muted ? "OFF" : "ON");
}
requestAnimationFrame(frame);
