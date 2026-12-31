const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  ctx = new AudioContext({ sampleRate: 44100, latencyHint: "interactive" }),
  master = ctx.createGain(),
  lim = ctx.createDynamicsCompressor();
master.connect(lim).connect(ctx.destination);
$("#master").oninput = () => (master.gain.value = $("#master").value / 100);
$("#master").oninput();
const fmt = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
let originUrl,
  tracks = [],
  order = [],
  auto = false,
  fade = null;
function analyse(name, buf) {
  const x = buf.getChannelData(0),
    step = Math.round(buf.sampleRate / 100),
    env = [],
    wave = [];
  for (let i = 0; i < x.length; i += step) {
    let sum = 0;
    for (let j = i; j < Math.min(x.length, i + step); j += 4)
      sum += Math.abs(x[j]);
    env.push(sum);
  }
  for (let i = 0; i < 180; i++) {
    let peak = 0;
    for (
      let j = Math.floor((i * x.length) / 180);
      j < ((i + 1) * x.length) / 180;
      j += 12
    )
      peak = Math.max(peak, Math.abs(x[j]));
    wave.push(peak);
  }
  const hits = env
    .slice(0, 9000)
    .map((v, i) => Math.max(0, v - (env[i - 2] || 0)));
  let best = 0,
    bpm = 120,
    beat = 0;
  for (let b = 85; b <= 175; b += 0.5) {
    let score = 0;
    for (let k = 1; k <= 4; k++) {
      const lag = Math.round((6000 * k) / b);
      for (let j = lag; j < hits.length; j++)
        score += (hits[j] * hits[j - lag]) / Math.sqrt(k);
    }
    if (score > best) {
      best = score;
      bpm = b;
    }
  }
  best = 0;
  for (let i = 0; i < 6000 / bpm; i++) {
    let score = 0;
    for (let j = i; j < hits.length - 1; j += 6000 / bpm)
      score += hits[Math.round(j)];
    if (score > best) {
      best = score;
      beat = i / 100;
    }
  }
  const peaks = [];
  for (let i = 0; i < x.length; i += step) {
    let pk = 0,
      hi = 0;
    for (let j = i + 1; j < Math.min(i + step, x.length); j += 3) {
      pk = Math.max(pk, Math.abs(x[j]));
      hi += Math.abs(x[j] - x[j - 1]);
    }
    peaks.push([
      Math.sqrt(pk),
      Math.min(1, (hi * 5) / (env[i / step] + 0.001)),
    ]);
  }
  return { name, buf, bpm, beat, wave, peaks, cues: [], dur: buf.duration };
}
function drag(el, start, move, end = () => {}) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    start(e);
    el.onpointermove = move;
  };
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    end();
  };
}
