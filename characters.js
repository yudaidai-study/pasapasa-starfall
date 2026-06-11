/* ============================================================
   PASAPASA STARFALL — characters: data & canvas art
   All drawings are centered at (0,0) in a ~130x130 design box.
   ============================================================ */
"use strict";

const TYPE_INFO = {
  kusa:   { label: "くさ",     color: "#7ddb7f" },
  fairy:  { label: "フェアリー", color: "#f3a8d8" },
  hikou:  { label: "ひこう",   color: "#9cc3f7" },
  mizu:   { label: "みず",     color: "#6fc0f2" },
  honoo:  { label: "ほのお",   color: "#f78f63" },
  normal: { label: "ノーマル",  color: "#d6c5b2" },
  jimen:  { label: "じめん",   color: "#dcb06a" },
};

/* skill kinds: dash / blink / burst / magnet / heal / shield / slow / freeze / stealth */
const SKILL_GLYPH = { dash: "»", blink: "✦", burst: "✺", magnet: "◎", heal: "♥", shield: "⬡", slow: "♪", freeze: "❆", stealth: "≋" };

const CHARACTERS = [
  { id: "pasako", name: "パサパサココ", type: "kusa",
    skill: { kind: "magnet", name: "かぜのタネ", desc: "風をおこして ちかくの星を ひきよせる", cd: 9, r: 240, dur: 2.2 },
    stats: { spd: 1.08, charm: 1.05 } },
  { id: "mofuwafun", name: "モフワフン", type: "fairy",
    skill: { kind: "heal", name: "いやしのわたぐも", desc: "わたぐもで ハートを 1つ かいふくする", cd: 18 },
    stats: { spd: 0.88, charm: 1.12 } },
  { id: "mowafuwan", name: "モワフワン", type: "hikou",
    skill: { kind: "blink", name: "おおぞらワープ", desc: "くもにのって すすむほうこうへ ひとっとび", cd: 8, dist: 250 },
    stats: { spd: 1.02, charm: 1.0 } },
  { id: "lapurun", name: "ラプルン", type: "mizu",
    skill: { kind: "magnet", name: "しずくマグネット", desc: "おおきな水のわで とおくの星まで あつめる", cd: 12, r: 320, dur: 2.6 },
    stats: { spd: 0.95, charm: 1.1 } },
  { id: "mizugorou", name: "ミズゴロウ", type: "mizu",
    skill: { kind: "dash", name: "すいすいダッシュ", desc: "水のように するりと かけぬける", cd: 5, dur: 0.38 },
    stats: { spd: 1.1, charm: 0.95 } },
  { id: "chirutto", name: "チルット", type: "hikou",
    skill: { kind: "slow", name: "こもりうた", desc: "うたごえで カゲのうごきを ゆっくりにする", cd: 13, dur: 4.5 },
    stats: { spd: 1.0, charm: 1.05 } },
  { id: "hinoarashi", name: "ヒノアラシ", type: "honoo",
    skill: { kind: "burst", name: "ひのこバースト", desc: "ほのおをふきあげ まわりのカゲを けちらす", cd: 10, r: 190 },
    stats: { spd: 1.0, charm: 1.0 } },
  { id: "pochama", name: "ポッチャマ", type: "mizu",
    skill: { kind: "freeze", name: "こおりのいぶき", desc: "カゲをこおらせる。さわると パリンとわれる！", cd: 13, dur: 3.0 },
    stats: { spd: 1.0, charm: 1.02 } },
  { id: "naetoru", name: "ナエトル", type: "kusa",
    skill: { kind: "shield", name: "どっしりふんばり", desc: "みどりのまもりで いちどだけ こうげきをふせぐ", cd: 14, dur: 10 },
    stats: { spd: 0.85, charm: 1.15 } },
  { id: "gonbe", name: "ゴンベ", type: "normal",
    skill: { kind: "burst", name: "ころがりプレス", desc: "ごろんところがって まわりのカゲを はねとばす", cd: 9, r: 160, roll: true },
    stats: { spd: 0.82, charm: 1.2 } },
  { id: "karappai", name: "カラッパイ", type: "jimen",
    skill: { kind: "shield", name: "こうらガード", desc: "じまんのおうちに こもって みをまもる", cd: 12, dur: 9 },
    stats: { spd: 0.9, charm: 1.08 } },
  { id: "hoshisuna", name: "ホシスナ", type: "jimen",
    skill: { kind: "stealth", name: "すながくれ", desc: "すなにまぎれて カゲから みえなくなる", cd: 11, dur: 3.5 },
    stats: { spd: 0.95, charm: 1.05 } },
  { id: "hirari", name: "ヒラリパ", type: "hikou",
    skill: { kind: "dash", name: "ひらりターン", desc: "はねをひるがえし いっしゅんで かけぬける", cd: 5, dur: 0.36 },
    stats: { spd: 1.12, charm: 0.92 } },
  { id: "mimiroru", name: "ミミロル", type: "normal",
    skill: { kind: "blink", name: "ぴょんとジャンプ", desc: "ながいみみで おおきく とびうつる", cd: 7, dist: 210 },
    stats: { spd: 1.05, charm: 1.0 } },
];

/* ---------- drawing helpers ---------- */
function ci(c, x, y, r, fill, stroke, lw = 3.5) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function el(c, x, y, rx, ry, rot, fill, stroke, lw = 3.5) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function eyes(c, dx, y, r = 5, col = "#383028") {
  for (const s of [-1, 1]) {
    ci(c, s * dx, y, r, col);
    ci(c, s * dx - r * 0.32, y - r * 0.32, r * 0.34, "#ffffff");
  }
}
function blush(c, dx, y, r = 6) {
  for (const s of [-1, 1]) ci(c, s * dx, y, r, "rgba(247,148,165,0.5)");
}
function smile(c, x, y, w, col = "#5a4a38") {
  c.beginPath(); c.arc(x, y, w, 0.15 * Math.PI, 0.85 * Math.PI);
  c.strokeStyle = col; c.lineWidth = 3; c.lineCap = "round"; c.stroke();
}
function earPointy(c, x, y, rot, len, w, fill, stroke) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.moveTo(-w, 6);
  c.quadraticCurveTo(-w * 0.6, -len * 0.7, 0, -len);
  c.quadraticCurveTo(w * 0.6, -len * 0.7, w, 6);
  c.quadraticCurveTo(0, 14, -w, 6);
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 3.5; c.lineJoin = "round"; c.stroke(); }
  c.restore();
}
function leaf(c, x, y, rot, len, fill, stroke) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.55, -len * 0.45, len, 0);
  c.quadraticCurveTo(len * 0.55, len * 0.45, 0, 0);
  c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2.5; c.stroke(); }
  c.restore();
}
function flame(c, x, y, s, c1, c2) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 12);
  c.bezierCurveTo(-11, 5, -8, -8, 0, -17);
  c.bezierCurveTo(8, -8, 11, 5, 0, 12);
  c.closePath(); c.fillStyle = c1; c.fill();
  c.beginPath(); c.moveTo(0, 9);
  c.bezierCurveTo(-6, 4, -4, -3, 0, -8);
  c.bezierCurveTo(4, -3, 6, 4, 0, 9);
  c.closePath(); c.fillStyle = c2; c.fill();
  c.restore();
}
function cloudBlob(c, x, y, r, fill, stroke) {
  c.beginPath();
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const br = r * 0.42;
    c.moveTo(x + Math.cos(a) * r + br, y + Math.sin(a) * r);
    c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, br, 0, Math.PI * 2);
  }
  c.fillStyle = stroke; c.fill();
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const br = r * 0.42 - 3;
    c.moveTo(x + Math.cos(a) * r + br, y + Math.sin(a) * r);
    c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, br, 0, Math.PI * 2);
  }
  ci(c, x, y, r + 2, null);
  c.fillStyle = fill; c.fill();
  ci(c, x, y, r * 1.05, fill);
}

/* ---------- per-character art ---------- */
const ART = {
  pasako(c) { // たれ目の子犬・くさ
    earPointy(c, -24, -28, -0.5, 30, 11, "#cda66f", "#94713f");
    earPointy(c, 24, -28, 0.5, 30, 11, "#cda66f", "#94713f");
    leaf(c, 30, 22, 0.5, 26, "#7dbb56", "#4f7f37");
    ci(c, 0, 2, 38, "#e3bf8b", "#94713f");
    // head tuft
    leaf(c, -4, -38, -1.9, 16, "#cda66f");
    leaf(c, 2, -40, -1.3, 16, "#cda66f");
    el(c, 0, 16, 16, 12, 0, "#f4e4c3");
    eyes(c, 15, -5, 5.2);
    blush(c, 26, 8, 5.5);
    ci(c, 0, 9, 3.4, "#6b5236");
    smile(c, 0, 13, 6);
  },
  mofuwafun(c) { // ひつじ・フェアリー
    cloudBlob(c, 0, 0, 30, "#fdfaf3", "#cabfae");
    // ears
    el(c, -20, -14, 9, 6, -0.5, "#e8d9c0", "#b7a283");
    el(c, 20, -14, 9, 6, 0.5, "#e8d9c0", "#b7a283");
    // face
    el(c, 0, 6, 16, 18, 0, "#8f6a4a", "#6e4e33");
    eyes(c, 7, 2, 4.6, "#2e2419");
    blush(c, 11, 12, 4);
    smile(c, 0, 12, 4.5, "#3f2f1f");
    // legs
    el(c, -12, 38, 5, 7, 0, "#8f6a4a");
    el(c, 12, 38, 5, 7, 0, "#8f6a4a");
  },
  mowafuwan(c) { // わたぐも・ひこう
    // cloud body
    ci(c, -20, 14, 16, "#ffffff", "#b9c8dd");
    ci(c, 20, 14, 16, "#ffffff", "#b9c8dd");
    ci(c, 0, 18, 19, "#ffffff", "#b9c8dd");
    ci(c, -20, 14, 14, "#ffffff");
    ci(c, 20, 14, 14, "#ffffff");
    ci(c, 0, 18, 17, "#ffffff");
    // wings
    el(c, -36, 0, 12, 7, -0.6, "#ffffff", "#b9c8dd");
    el(c, 36, 0, 12, 7, 0.6, "#ffffff", "#b9c8dd");
    // head
    ci(c, 0, -16, 22, "#c4e2f6", "#7fa9cc");
    ci(c, 0, -34, 7, "#ffffff", "#b9c8dd"); // puff on head
    eyes(c, 9, -18, 4.8, "#33455c");
    blush(c, 16, -8, 4.5);
    smile(c, 0, -10, 4, "#4a6076");
  },
  lapurun(c) { // みずのこ
    earPointy(c, 0, -32, 0, 26, 9, "#5aa7d8", "#39759f"); // head fin
    ci(c, 0, 4, 37, "#7cc4ef", "#3f7fb0");
    el(c, 0, 20, 19, 13, 0, "#dbeffc");
    // water highlight
    c.beginPath(); c.arc(-14, -10, 14, Math.PI * 0.9, Math.PI * 1.5);
    c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 4; c.lineCap = "round"; c.stroke();
    eyes(c, 14, -3, 5.4, "#26425c");
    blush(c, 25, 9, 5);
    smile(c, 0, 9, 5.5, "#2e5d80");
  },
  mizugorou(c) { // みずタイプのこ
    earPointy(c, 0, -30, 0, 26, 12, "#b9e2f0", "#5f93ad"); // big head fin
    ci(c, 0, 4, 36, "#8fd0e8", "#4c8cab");
    el(c, 0, 22, 18, 11, 0, "#d6f0f8");
    // orange cheeks (spiky)
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 31, 8);
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
        const a2 = a + Math.PI / 5;
        c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
        c.lineTo(Math.cos(a2) * 4.5, Math.sin(a2) * 4.5);
      }
      c.closePath(); c.fillStyle = "#f4a259"; c.fill();
      c.strokeStyle = "#c97c35"; c.lineWidth = 2; c.lineJoin = "round"; c.stroke();
      c.restore();
    }
    eyes(c, 14, -4, 5.6, "#26425c");
    smile(c, 0, 10, 6, "#2e5d80");
  },
  chirutto(c) { // あおいことり・わたぐものはね
    // cloud wings
    for (const s of [-1, 1]) {
      ci(c, s * 30, 6, 11, "#ffffff", "#b9c8dd");
      ci(c, s * 40, -2, 9, "#ffffff", "#b9c8dd");
      ci(c, s * 36, 12, 8, "#ffffff", "#b9c8dd");
    }
    ci(c, 0, 0, 30, "#79b9ed", "#477fb5");
    // head curls
    c.strokeStyle = "#477fb5"; c.lineWidth = 3.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(-4, -28); c.quadraticCurveTo(-8, -42, 2, -42); c.stroke();
    c.beginPath(); c.moveTo(6, -27); c.quadraticCurveTo(10, -38, 18, -34); c.stroke();
    el(c, 0, 16, 15, 10, 0, "#eaf4fc");
    // beak
    c.beginPath(); c.moveTo(-5, 2); c.lineTo(5, 2); c.lineTo(0, 9); c.closePath();
    c.fillStyle = "#f0c33c"; c.fill(); c.strokeStyle = "#bd9220"; c.lineWidth = 2; c.stroke();
    eyes(c, 13, -6, 5, "#2e3f55");
    blush(c, 22, 6, 4.5);
  },
  hinoarashi(c) { // ほのおのこ
    // back flames
    flame(c, -20, -34, 1.0, "#f26d3d", "#fcd05a");
    flame(c, 0, -42, 1.25, "#f26d3d", "#fcd05a");
    flame(c, 20, -34, 1.0, "#f26d3d", "#fcd05a");
    // body: dark top, cream belly
    el(c, 0, 4, 32, 36, 0, "#f2e3c4", "#9c7f57");
    c.save();
    c.beginPath(); c.ellipse(0, 4, 32, 36, 0, 0, Math.PI * 2); c.clip();
    el(c, 0, -14, 34, 26, 0, "#3d5a6e");
    c.restore();
    el(c, 0, 4, 32, 36, 0, null, "#3a4a55", 3.5);
    eyes(c, 13, -12, 5, "#1f2c35");
    ci(c, 0, 2, 3, "#6b5236"); // nose on snout
    blush(c, 22, 10, 5);
    smile(c, 0, 10, 5);
  },
  pochama(c) { // ペンギンのこ
    // body
    el(c, 0, 18, 25, 22, 0, "#bcd9f2", "#5f88b5");
    // head
    ci(c, 0, -12, 28, "#69a8e8", "#3a6fae");
    // white eye patches
    el(c, -11, -10, 10.5, 13, 0, "#ffffff");
    el(c, 11, -10, 10.5, 13, 0, "#ffffff");
    // cape line
    c.beginPath(); c.arc(0, 16, 24, Math.PI * 1.05, Math.PI * 1.95);
    c.strokeStyle = "#3a6fae"; c.lineWidth = 4; c.lineCap = "round"; c.stroke();
    eyes(c, 11, -9, 5, "#22344e");
    // beak
    el(c, 0, 1, 6.5, 4.5, 0, "#f5c542", "#bd9220", 2);
    blush(c, 21, -1, 4.5);
    // feet
    el(c, -10, 40, 7, 4, 0, "#f5c542", "#bd9220", 2);
    el(c, 10, 40, 7, 4, 0, "#f5c542", "#bd9220", 2);
  },
  naetoru(c) { // こうらとめのこ
    // shell
    el(c, 0, 28, 27, 15, 0, "#8a5a3b", "#5f3c25");
    el(c, 0, 25, 22, 10, 0, "#a6713f");
    // twig
    c.strokeStyle = "#5f3c25"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, -34); c.lineTo(0, -46); c.stroke();
    leaf(c, 0, -46, -0.6, 18, "#7dbb56", "#4f7f37");
    leaf(c, 0, -46, Math.PI - 2.5, 18, "#7dbb56", "#4f7f37");
    // head
    ci(c, 0, -6, 31, "#9ed86b", "#5b8f3e");
    // jaw
    c.save();
    c.beginPath(); c.arc(0, -6, 31, 0, Math.PI * 2); c.clip();
    el(c, 0, 16, 30, 14, 0, "#f5e388");
    c.restore();
    eyes(c, 13, -8, 5.2, "#3d3520");
    blush(c, 23, 2, 4.5);
    smile(c, 0, 8, 5, "#6e6230");
  },
  gonbe(c) { // おおきくてまるいこ
    // ears
    earPointy(c, -22, -32, -0.4, 18, 10, "#3f7d8c", "#2a5560");
    earPointy(c, 22, -32, 0.4, 18, 10, "#3f7d8c", "#2a5560");
    el(c, 0, 4, 36, 39, 0, "#4b8a99", "#2a5560");
    // cream belly
    c.save();
    c.beginPath(); c.ellipse(0, 4, 36, 39, 0, 0, Math.PI * 2); c.clip();
    el(c, 0, 32, 30, 24, 0, "#f1e3c0");
    c.restore();
    // arms
    el(c, -33, 16, 8, 12, 0.4, "#4b8a99", "#2a5560");
    el(c, 33, 16, 8, 12, -0.4, "#4b8a99", "#2a5560");
    eyes(c, 13, -10, 5, "#1e333a");
    // open happy mouth with tooth
    c.beginPath(); c.arc(0, 4, 9, 0, Math.PI);
    c.fillStyle = "#7a3b46"; c.fill();
    c.beginPath(); c.moveTo(-6, 4); c.lineTo(-2, 4); c.lineTo(-4, 9); c.closePath();
    c.fillStyle = "#ffffff"; c.fill();
    blush(c, 24, 2, 5.5);
  },
  karappai(c) { // いわのおうちのこ
    // rock dome
    c.beginPath();
    c.moveTo(-34, 30);
    c.quadraticCurveTo(-38, -8, -18, -26);
    c.quadraticCurveTo(0, -40, 18, -26);
    c.quadraticCurveTo(38, -8, 34, 30);
    c.quadraticCurveTo(0, 38, -34, 30);
    c.closePath();
    c.fillStyle = "#a8a29a"; c.fill();
    c.strokeStyle = "#6e6962"; c.lineWidth = 3.5; c.lineJoin = "round"; c.stroke();
    // bumps
    ci(c, -16, -12, 6, "#8f8a83");
    ci(c, 12, -20, 5, "#8f8a83");
    ci(c, 20, 2, 7, "#8f8a83");
    ci(c, -4, 4, 4, "#8f8a83");
    // doorway
    c.beginPath();
    c.moveTo(-15, 31); c.quadraticCurveTo(-15, 8, 0, 8);
    c.quadraticCurveTo(15, 8, 15, 31); c.closePath();
    c.fillStyle = "#332d28"; c.fill();
    // peeking eyes
    eyes(c, 6, 22, 4.4, "#f5e8c8");
    ci(c, -6, 22, 2, "#332d28"); ci(c, 6, 22, 2, "#332d28");
    // claws
    el(c, -24, 34, 8, 5, 0.2, "#d2a45f", "#9c7536", 2.5);
    el(c, 24, 34, 8, 5, -0.2, "#d2a45f", "#9c7536", 2.5);
  },
  hoshisuna(c) { // すなのこ
    c.beginPath();
    c.moveTo(-36, 36);
    c.quadraticCurveTo(-20, 30, -16, 6);
    c.quadraticCurveTo(-12, -26, 0, -42);
    c.quadraticCurveTo(12, -26, 16, 6);
    c.quadraticCurveTo(20, 30, 36, 36);
    c.quadraticCurveTo(12, 42, 0, 41);
    c.quadraticCurveTo(-12, 42, -36, 36);
    c.closePath();
    c.fillStyle = "#e2c98f"; c.fill();
    c.strokeStyle = "#ad8c52"; c.lineWidth = 3.5; c.lineJoin = "round"; c.stroke();
    // sand specks
    ci(c, -8, -14, 1.8, "#c2a463");
    ci(c, 9, -4, 1.8, "#c2a463");
    ci(c, -14, 14, 1.8, "#c2a463");
    ci(c, 14, 18, 1.8, "#c2a463");
    eyes(c, 9, 0, 4.6, "#54421f");
    blush(c, 17, 10, 4);
    smile(c, 0, 8, 4.5, "#7a5e2c");
  },
  hirari(c) { // ことり
    // tail
    el(c, 26, 22, 14, 5, 0.5, "#6aa6e0", "#3f6fa3");
    el(c, 30, 18, 14, 5, 0.3, "#6aa6e0", "#3f6fa3");
    // body
    el(c, 0, 12, 26, 22, 0, "#efe0c2", "#a08550");
    // head
    ci(c, -4, -16, 21, "#6aa6e0", "#3f6fa3");
    // wing
    el(c, 10, 10, 16, 9, 0.5, "#6aa6e0", "#3f6fa3");
    // beak
    c.beginPath(); c.moveTo(-24, -14); c.lineTo(-33, -10); c.lineTo(-24, -7); c.closePath();
    c.fillStyle = "#f0c33c"; c.fill(); c.strokeStyle = "#bd9220"; c.lineWidth = 2; c.stroke();
    eyes(c, 0, -17, 4.6, "#243a52"); // both eyes near front
    blush(c, 8, -8, 4);
  },
  mimiroru(c) { // ながいみみのこ
    // ears
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 13, -26); c.rotate(s * 0.18);
      el(c, 0, -18, 8.5, 24, 0, "#b4845c", "#7d5536");
      ci(c, 0, -38, 11, "#f3e6cf", "#bda988");
      c.restore();
    }
    ci(c, 0, 4, 32, "#b4845c", "#7d5536");
    // fluff collar
    for (let i = -2; i <= 2; i++) ci(c, i * 12, 30, 8, "#f3e6cf", "#bda988", 2.5);
    el(c, 0, 14, 14, 10, 0, "#e8d4b8");
    eyes(c, 12, -4, 5.2, "#4a3220");
    blush(c, 22, 6, 5);
    smile(c, 0, 10, 5, "#6e4e33");
  },
};

/* ---------- sprite factory ---------- */
const _spriteCache = {};
function makeSprite(id, size) {
  const key = id + "_" + size;
  if (_spriteCache[key]) return _spriteCache[key];
  const cv = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = size * dpr; cv.height = size * dpr;
  const c = cv.getContext("2d");
  c.scale((size * dpr) / 130, (size * dpr) / 130);
  c.translate(65, 65);
  c.lineJoin = "round"; c.lineCap = "round";
  ART[id](c);
  _spriteCache[key] = { canvas: cv, size };
  return _spriteCache[key];
}
function drawSpriteInto(canvasEl, id) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvasEl.clientWidth || parseInt(canvasEl.getAttribute("width")) || 76;
  canvasEl.width = w * dpr; canvasEl.height = w * dpr;
  const c = canvasEl.getContext("2d");
  const sp = makeSprite(id, 128);
  c.drawImage(sp.canvas, 0, 0, canvasEl.width, canvasEl.height);
}
