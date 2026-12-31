// The worklet reads the PCM in either direction. Its playhead continues under a roll.
function installPlayer() {
  class Player extends AudioWorkletProcessor {
    constructor() {
      super();
      Object.assign(this, {
        p: 0,
        rate: 1,
        dir: 1,
        parts: [1, 1, 1, 1],
        low: 0,
        mid: 0,
        fast: 0,
        slow: 0,
        level: 0,
        tick: 0,
      });
      this.port.onmessage = ({ data: m }) => {
        // The reference deck keeps playing while the UI receives and relays its position.
        if (m.referenceFrame != null && m.p != null) {
          m.p += Math.max(0, currentFrame - m.referenceFrame) * this.rate;
          delete m.referenceFrame;
        }
        if (m.audio) {
          this.low = this.mid = this.slow = this.fast = 0;
          this.level = 0;
        }
        if (m.scratch !== undefined) {
          this.velocity = m.scratch;
          this.until = currentFrame + sampleRate * 0.055;
        }
        if (m.roll) this.rp = m.p ?? this.p;
        Object.assign(this, m);
      };
    }
    process(_, outputs) {
      if (!this.audio) return true;
      const [l, r] = this.audio,
        [a, b] = outputs[0],
        n = l.length;
      const bassK = 1 - Math.exp((-2 * Math.PI * 155) / sampleRate),
        highK = 1 - Math.exp((-2 * Math.PI * 4800) / sampleRate);
      for (let i = 0; i < a.length; i++) {
        const v = this.dragging
          ? currentFrame + i < this.until
            ? this.velocity
            : 0
          : this.run
            ? this.dir * this.rate
            : 0;
        this.level += (Number(!!v) - this.level) * 0.024;
        let pos = this.roll
          ? this.rp +
            ((((this.p - this.rp) % this.roll) + this.roll) % this.roll)
          : this.p;
        pos = Math.min(n - 1, Math.max(0, pos));
        const j = Math.floor(pos),
          k = Math.min(j + 1, n - 1),
          f = pos - j;
        const x = l[j] + (l[k] - l[j]) * f,
          y = r[j] + (r[k] - r[j]) * f;
        const center = (x + y) * 0.5;
        this.low += (center - this.low) * bassK;
        this.mid += (center - this.mid) * highK;
        const transient = Math.abs(center - this.mid) + 0.15 * Math.abs(center);
        this.fast += (transient - this.fast) * 0.009;
        this.slow += (transient - this.slow) * 0.00022;
        const hit = Math.max(
          0,
          Math.min(1, (this.fast / (this.slow + 0.0001) - 1.1) * 0.8),
        );
        const vocal = (this.mid - this.low) * (1 - hit),
          bass = this.low * (1 - hit);
        const [vc, dr, bs, ot] = this.parts;
        const mono = vocal * (vc - ot) + bass * (bs - ot),
          st = ot + hit * (dr - ot);
        if (this.separated && this.parts.includes(0)) {
          let left = 0,
            right = 0;
          for (let h = 0; h < 4; h++)
            if (this.parts[h]) {
              const sl = this.separated[2 * h],
                sr = this.separated[2 * h + 1];
              left += sl[j] + (sl[k] - sl[j]) * f;
              right += sr[j] + (sr[k] - sr[j]) * f;
            }
          a[i] = left * this.level;
          b[i] = right * this.level;
        } else {
          a[i] = (mono + x * st) * this.level;
          b[i] = (mono + y * st) * this.level;
        }
        this.p += v;
        if (this.region && !this.dragging) {
          const [start, end] = this.region;
          if (this.p >= end) this.p = start + ((this.p - end) % (end - start));
          if (this.p < start) this.p = end - ((start - this.p) % (end - start));
        }
        if (this.p >= n || this.p < 0) {
          this.p = this.dragging ? Math.min(n - 1, Math.max(0, this.p)) : 0;
          if (this.run) {
            this.run = false;
            this.port.postMessage({ ended: true, version: this.version });
          }
        }
      }
      if (++this.tick % 6 === 0 && (this.run || this.dragging))
        this.port.postMessage({
          p: this.p,
          frame: currentFrame + a.length,
          version: this.version,
        });
      return true;
    }
  }
  // Stereo insert after the send effects, before cue, channel fader and recording.
  class Smash extends AudioWorkletProcessor {
    constructor() {
      super();
      this.left = new Float32Array(65536);
      this.right = new Float32Array(65536);
      this.write = 0;
      this.mask =
        this.previous =
        this.phase =
        this.osc =
        this.blend =
        this.mix =
        this.heldL =
        this.heldR =
          0;
      this.depth = 0.42;
      this.period = sampleRate * 0.5;
      this.port.onmessage = ({ data }) => {
        if (data.mask) this.previous = data.mask;
        this.mask = data.mask;
        this.depth = data.depth;
        this.period = data.period;
        if (data.phase !== undefined) this.phase = data.phase;
      };
    }
    process([input], [out]) {
      const [l, r = l] = input;
      if (!l) return true;
      const [a, b] = out,
        fx = this.previous;
      const depth = this.depth,
        amount = this.mask ? depth : 0;
      const hold = 2 + Math.round(48 * depth ** 2);
      const steps = 2 ** Math.round(8 - 6 * depth);
      const drive = 2 + depth * 15;
      const div = 2 ** (1 + Math.floor(depth * 3));
      for (let i = 0; i < a.length; i++) {
        const t = this.phase;
        this.phase = (t + 1 / this.period) % 4;
        this.mix += (amount - this.mix) * 0.008;
        let x = l[i],
          y = r[i];
        const w = this.write;
        this.left[w] = x;
        this.right[w] = y;
        this.write = (w + 1) & 65535;
        if (this.mix < 0.00001) {
          this.heldL = x;
          this.heldR = y;
          a[i] = x;
          b[i] = y;
          continue;
        }
        // Beat repeat accelerates on the last beat of each four-beat cycle.
        if (fx & 16 && t >= 3) {
          const step = t < 3.5 ? 4 : t < 3.75 ? 8 : 16;
          const segment = t < 3.5 ? 3 : t < 3.75 ? 3.5 : 3.75;
          const delay = Math.round(
            (this.period * (1 + Math.floor((t - segment) * step))) / step,
          );
          const f = Math.min(1, (t - 3) * 200, (4 - t) * 200);
          x += (this.left[(w - delay) & 65535] - x) * f;
          y += (this.right[(w - delay) & 65535] - y) * f;
        }
        if (fx & 1) {
          if (w % hold === 0) {
            this.heldL = Math.round(x * steps) / steps;
            this.heldR = Math.round(y * steps) / steps;
          }
          x = this.heldL;
          y = this.heldR;
        }
        if (fx & 2) {
          x = 0.54 * Math.tanh(x * drive);
          y = 0.54 * Math.tanh(y * drive);
        }
        if (fx & 8) {
          this.osc =
            (this.osc + (48 + depth * 1200 * (1 - (t % 1)) ** 4) / sampleRate) %
            1;
          const ring = 0.25 + 0.85 * Math.sin(this.osc * Math.PI * 2);
          x *= ring;
          y *= ring;
        }
        const gate = !(fx & 4) || (t * div) % 1 < 0.58;
        this.blend += ((gate ? 1 : 0) - this.blend) * 0.016;
        const wet = this.mix * this.blend;
        a[i] = l[i] * (1 - this.mix) + x * wet;
        b[i] = r[i] * (1 - this.mix) + y * wet;
      }
      return true;
    }
  }
  registerProcessor("relay-smash", Smash);
  registerProcessor("relay-player", Player);
}
const ready = ctx.audioWorklet.addModule(
  "data:text/javascript;charset=utf-8," +
    encodeURIComponent("(" + installPlayer.toString() + ")()"),
);
const phones = ctx.createMediaStreamDestination(),
  phoneLevel = ctx.createGain(),
  monitor = new Audio();
phoneLevel.connect(phones);
monitor.srcObject = phones.stream;
phoneLevel.gain.value = 0.3;
$("#phoneLevel").oninput = (e) =>
  (phoneLevel.gain.value = e.target.value / 100);
$("#phones").onclick = () => $("#output").showModal();
$("#help").onclick = () => $("#guide").showModal();
$("#choose").onclick = async () => {
  try {
    const device = await navigator.mediaDevices.selectAudioOutput();
    await monitor.setSinkId(device.deviceId);
    $("#device").textContent = device.label || "選択した出力";
  } catch {
    try {
      if (!monitor.setSinkId) throw Error();
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "audiooutput" && d.deviceId,
      );
      if (!devices.length) throw Error();
      const select = document.createElement("select");
      devices.forEach((d, i) =>
        select.add(new Option(d.label || "出力 " + (i + 1), d.deviceId)),
      );
      select.onchange = async () => {
        try {
          await monitor.setSinkId(select.value);
        } catch {
          $("#device").textContent = "出力先を変更できませんでした";
        }
      };
      $("#device").replaceChildren("出力先 ", select);
      select.value = monitor.sinkId;
    } catch {
      $("#device").textContent =
        "別端子の選択が利用できません。既定の出力で試聴します。";
    }
  }
};
let recording;
$("#rec").onclick = async () => {
  if (recording?.state === "recording") {
    recording.stop();
    return;
  }
  await ctx.resume();
  const bus = ctx.createMediaStreamDestination(),
    chunks = [];
  try {
    recording = new MediaRecorder(bus.stream);
    lim.connect(bus);
    recording.ondataavailable = (e) => chunks.push(e.data);
    recording.onstop = () => {
      lim.disconnect(bus);
      const a = document.createElement("a"),
        type = chunks[0]?.type || recording.mimeType;
      a.href = URL.createObjectURL(new Blob(chunks, { type }));
      a.download =
        "DJ山DJ男さん-RX-78-2-" +
        Date.now() +
        "." +
        (type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      $("#rec").textContent = "● REC";
      $("#rec").classList.remove("active");
    };
    recording.start(1000);
    $("#rec").textContent = "■ STOP";
    $("#rec").classList.add("active");
  } catch {
    alert("このブラウザでは録音できません");
  }
};
const impulse = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
for (let ch = 0; ch < 2; ch++) {
  const x = impulse.getChannelData(ch);
  for (let i = 0; i < x.length; i++)
    x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3;
}
function knob(parent, d, name, reset, action) {
  const el = document.createElement("button");
  el.className = "dial " + d.id.toLowerCase();
  el.ariaLabel = d.id + " " + name;
  parent.append(el);
  let val, y;
  function set(n) {
    val = Math.min(1, Math.max(0, n));
    el.style.setProperty("--angle", val * 280 + "deg");
    el.title = name + " " + action(val);
  }
  set(reset);
  drag(
    el,
    (e) => (y = e.clientY),
    (e) => {
      set(val + (y - e.clientY) / 150);
      y = e.clientY;
    },
  );
  el.ondblclick = () => set(reset);
  el.onkeydown = (e) => {
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      set(val + (e.key === "ArrowUp" ? 0.025 : -0.025));
    }
  };
}
const smooth = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.012);
function setup(d) {
  const q = d.q;
  const gain = (n = 1) => {
    const g = ctx.createGain();
    g.gain.value = n;
    return g;
  };
  d.node = new AudioWorkletNode(ctx, "relay-player", {
    outputChannelCount: [2],
  });
  d.node.port.onmessage = ({ data: m }) => {
    if (m.version !== d.version) return;
    if (m.ended) {
      d.src = false;
      d.offset = 0;
      d.transport();
    } else {
      d.offset = m.p / ctx.sampleRate;
      d.reportFrame = m.frame;
    }
  };
  d.trim = gain();
  d.vol = gain(0.8);
  d.gain = gain();
  d.cue = gain(0);
  d.an = ctx.createAnalyser();
  d.data = new Uint8Array(256);
  d.filters = ["highshelf", "peaking", "lowshelf"].map((type, j) => {
    let f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = [4000, 1000, 220][j];
    return f;
  });
  d.filter = ctx.createBiquadFilter();
  d.filter.Q.value = -2;
  d.filter.frequency.value = 20000;
  d.node.connect(d.trim);
  d.trim.connect(d.filters[0]);
  const bus = gain(),
    dry = gain(),
    wet = gain(0);
  d.filters
    .reduce((a, b) => a.connect(b))
    .connect(d.filter)
    .connect(dry)
    .connect(bus);
  wet.connect(bus);
  const insert = new AudioWorkletNode(ctx, "relay-smash", {
    outputChannelCount: [2],
  });
  bus
    .connect(insert)
    .connect(d.an)
    .connect(d.vol)
    .connect(d.gain)
    .connect(master);
  insert.connect(d.cue).connect(phoneLevel);
  const keys = [...q(".rage").querySelectorAll("button")];
  let stack = 0,
    max = false;
  d.smash = (sync = false) => {
    const bpm = d.t?.bpm || 120;
    const phase = (((((d.offset - (d.t?.beat || 0)) * bpm) / 60) % 4) + 4) % 4;
    insert.port.postMessage({
      mask: d.mask,
      depth: max ? 1 - (1 - d.depth) ** 3 : d.depth,
      period: (ctx.sampleRate * 60) / (bpm * d.rate),
      ...(sync ? { phase } : {}),
    });
  };
  function show() {
    d.mask = max ? 31 : stack;
    keys.forEach((key, j) =>
      key.setAttribute("aria-pressed", String(!!(d.mask & (1 << j)))),
    );
    d.root.classList.toggle("charged", !!d.mask);
    d.root.classList.toggle("maxed", max);
    d.smash(true);
  }
  keys.forEach((key, j) => {
    key.setAttribute("aria-pressed", "false");
    key.onclick = () => {
      if (j === 4) max = !max;
      else {
        if (max) {
          stack = 15;
          max = false;
        }
        stack ^= 1 << j;
      }
      show();
    };
  });
  d.mask = 0;
  const cue = all(".monitor button")[d.i];
  cue.onclick = async () => {
    await ctx.resume();
    await monitor.play();
    smooth(d.cue.gain, cue.classList.toggle("active") ? 1 : 0);
  };
  const v = all(".levels input")[d.i];
  v.oninput = () => smooth(d.vol.gain, v.value / 100);
  const echo = ctx.createDelay(3),
    feedback = gain(0.39),
    reverb = ctx.createConvolver(),
    flange = ctx.createDelay(0.04);
  reverb.buffer = impulse;
  echo.connect(feedback).connect(echo);
  flange.delayTime.value = 0.005;
  const osc = ctx.createOscillator();
  osc.frequency.value = 0.32;
  osc.connect(gain(0.0038)).connect(flange.delayTime);
  osc.start();
  const fx = [echo, reverb, flange];
  for (const node of fx) node.connect(wet);
  const send = gain();
  d.filter.connect(send);
  d.effect = () => {
    const enabled = q(".fxOn").classList.contains("active"),
      i = q("select").selectedIndex;
    const beat = 60 / ((d.t?.bpm || 120) * d.rate);
    send.disconnect();
    if (enabled && i < 3) send.connect(fx[i]);
    smooth(
      echo.delayTime,
      beat * [0.25, 0.5, 0.75, 1][Math.min(3, Math.floor(d.depth * 4))],
    );
    smooth(wet.gain, enabled && i < 3 ? d.depth : 0);
    smooth(dry.gain, enabled && i < 3 ? 1 - d.depth * 0.4 : 1);
    d.send({
      roll:
        enabled && i === 3
          ? Math.round(
              (beat * d.rate * ctx.sampleRate) / 2 ** Math.floor(d.depth * 4),
            )
          : 0,
    });
  };
  knob(q(".fx"), d, "DEPTH", 0.42, (n) => {
    d.depth = n;
    d.effect();
    d.smash();
    return Math.round(n * 100) + "%";
  });
  q(".fxOn").onclick = (e) => {
    e.currentTarget.classList.toggle("active");
    d.effect();
  };
  q("select").onchange = d.effect;
}
window.decode64 = (s) =>
  Uint8Array.fromBase64
    ? Uint8Array.fromBase64(s)
    : Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function asset(name) {
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.onload = () => {
      s.remove();
      ok();
    };
    s.onerror = () => {
      s.remove();
      no(Error("同梱の ai フォルダが必要です"));
    };
    s.src = "ai/" + name + ".js";
    document.head.append(s);
  });
}
let aiWorker,
  busy = false;
async function separate(d) {
  const track = d.t;
  if (!track) return;
  const update = () =>
    decksForAI
      .filter((deck) => deck.t === track)
      .forEach((deck) => deck.aiLabel());
  const attach = (separated) => {
    track.separated = separated;
    decksForAI
      .filter((deck) => deck.t === track)
      .forEach((deck) => deck.send({ separated }));
    update();
  };
  if (track.separated) {
    attach(null);
    return;
  }
  if (track.cancel) {
    track.cancel();
    return;
  }
  if (busy) {
    alert("別の解析が進行中です");
    return;
  }
  busy = true;
  track.processing = "LOAD…";
  update();
  try {
    let payload = {};
    if (!aiWorker) {
      await asset("runtime");
      await asset("model");
      const { worker, wasm } = window.relayAI;
      const url = URL.createObjectURL(
        new Blob([worker], { type: "text/javascript" }),
      );
      aiWorker = new Worker(url);
      payload = { model: window.relayModel.buffer, wasm: decode64(wasm) };
      window.relayAI = window.relayModel = null;
    }
    const pcm = [0, 1].map((i) =>
      track.buf
        .getChannelData(Math.min(track.buf.numberOfChannels - 1, i))
        .slice(),
    );
    const total = Math.ceil(pcm[0].length / 257985);
    track.processing = "0 / " + total;
    update();
    const result = await new Promise((ok, no) => {
      track.cancel = () => no(Error("cancelled"));
      aiWorker.onerror = (e) => no(Error(e.message));
      aiWorker.onmessage = ({ data: m }) => {
        if (m.error) no(Error(m.error));
        else if (m.stems) ok(m.stems);
        else {
          track.processing = m.progress + " / " + total;
          update();
        }
      };
      aiWorker.postMessage({ ...payload, pcm }, [
        ...pcm.map((a) => a.buffer),
        ...(payload.model ? [payload.model] : []),
      ]);
    });
    attach(result);
  } catch (e) {
    if (e.message !== "cancelled")
      alert("AI分離に失敗しました。簡易分離を続けます。 " + e.message);
  } finally {
    aiWorker?.terminate();
    aiWorker = null;
    busy = false;
    track.cancel = null;
    track.processing = "";
    update();
  }
}
let decksForAI;
