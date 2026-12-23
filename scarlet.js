"use strict";
/* The Scarlet Duel - browser glue for the freestanding wasm build. */
function start(e, doc, win) {
  var W = 800, K_LEFT = 256, K_RIGHT = 257, K_UP = 258, K_DOWN = 259, K_DEV = 260;
  var canvas = doc.getElementById("c"), ctx = canvas.getContext("2d");
  var touch = (win.matchMedia && win.matchMedia("(pointer:coarse)").matches) ? 1 : 0;
  e.sd_init((Math.random() * 2147483647) >>> 0, touch);
  var H = 0, img = null, lastBuf = null, audio = null, acc = 0, last = 0, down = {};
  function fit() {
    var s = Math.min(win.innerWidth / W, win.innerHeight / H);
    canvas.style.width = Math.floor(W * s) + "px"; canvas.style.height = Math.floor(H * s) + "px"; }
  function rebuild() {
    H = e.sd_height(); canvas.width = W; canvas.height = H; lastBuf = e.memory.buffer;
    img = new win.ImageData(new Uint8ClampedArray(lastBuf, e.sd_pixels(), W * H * 4), W, H); fit(); }
  function pos(ev) { var r = canvas.getBoundingClientRect();
    return [Math.max(0, Math.min(W - 1, Math.floor((ev.clientX - r.left) * W / r.width))), Math.max(0, Math.min(H - 1, Math.floor((ev.clientY - r.top) * H / r.height)))]; }
  function wake() { if (!audio) { var A = win.AudioContext || win.webkitAudioContext; if (A) audio = new A(); } if (audio && audio.state === "suspended") audio.resume(); }
  canvas.addEventListener("pointerdown", function (ev) { wake(); var p = pos(ev); if (canvas.setPointerCapture) canvas.setPointerCapture(ev.pointerId); e.sd_pointer(0, p[0], p[1]); ev.preventDefault(); });
  canvas.addEventListener("pointermove", function (ev) { var p = pos(ev); e.sd_pointer(1, p[0], p[1]); });
  canvas.addEventListener("pointerup", function (ev) { var p = pos(ev); e.sd_pointer(2, p[0], p[1]); ev.preventDefault(); });
  canvas.addEventListener("pointercancel", function (ev) { var p = pos(ev); e.sd_pointer(2, p[0], p[1]); });
  function code(ev) {
    var k = ev.key;
    if (k === "ArrowLeft") return K_LEFT; if (k === "ArrowRight") return K_RIGHT; if (k === "ArrowUp") return K_UP; if (k === "ArrowDown") return K_DOWN;
    if (k && k.length === 1) { var c = k.toLowerCase().charCodeAt(0); if (c < 128) return c; } return -1; }
  win.addEventListener("keydown", function (ev) { wake();
    if (ev.key === "~" || (ev.code === "Backquote" && ev.shiftKey)) { e.sd_key(K_DEV, 1); e.sd_key(K_DEV, 0); ev.preventDefault(); return; }
    var c = code(ev); if (c < 0) return; down[c] = 1; e.sd_key(c, 1); if (c >= K_LEFT || c === 32) ev.preventDefault(); });
  win.addEventListener("keyup", function (ev) { var c = code(ev); if (c < 0) return; down[c] = 0; e.sd_key(c, 0); });
  win.addEventListener("blur", function () { for (var c in down) if (down[c]) { down[c] = 0; e.sd_key(+c, 0); } });
  win.addEventListener("resize", function () { if (H) fit(); });
  function beep() {
    while (e.sd_sound_poll()) {
      if (!audio || audio.state !== "running") continue;
      var f0 = Math.max(20, e.sd_snd(0)), f1 = Math.max(20, e.sd_snd(1)), d = e.sd_snd(2) / 1000, w = e.sd_snd(3), t = audio.currentTime;
      var o = audio.createOscillator(), g = audio.createGain(); o.type = ["triangle", "sine", "sawtooth", "square"][w & 3];
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + d + 0.02); } }
  function frame(now) {
    var dt = last ? Math.min(100, now - last) : 16; last = now; acc += dt * 60 / 1000;
    while (acc >= 1) { e.sd_tick(17); acc -= 1; }
    e.sd_render(); if (e.sd_height() !== H || e.memory.buffer !== lastBuf) rebuild();
    ctx.putImageData(img, 0, 0); beep(); win.requestAnimationFrame(frame); }
  e.sd_render(); rebuild(); win.requestAnimationFrame(frame);
}
function boot() {
  return fetch("scarlet.wasm").then(function (r) { return r.arrayBuffer(); })
    .then(function (b) { return WebAssembly.instantiate(b, {}); })
    .then(function (m) { start(m.instance.exports, document, window); })
    .catch(function (err) { document.body.textContent = "Could not start: " + err + " (serve this folder over http, file:// is blocked by browsers)"; }); }
if (typeof document !== "undefined") boot();
