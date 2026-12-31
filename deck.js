(async () => {
  await ready;
  const colors = ["#ff794d", "#35e3d4"];
  class Deck {
    constructor(id, i) {
      Object.assign(this, {
        id,
        i,
        rate: 1,
        offset: 0,
        dir: 1,
        version: 0,
        mode: 0,
      });
      const root = document.createElement("section");
      root.className = "deck " + id.toLowerCase();
      root.innerHTML = `
 <div class="fx"><label>BEAT FX</label><select aria-label="Deck ${id} FX"><option>ECHO</option><option>REVERB</option><option>FLANGER</option><option>ROLL</option></select><button class="fxOn">ON</button><label>DEPTH</label></div>
 <div class="rage" role="group" aria-label="Deck ${id} FX">
 <button title="ビットクラッシュ">CRUSH</button><button title="オーバードライブ">DRIVE</button><button title="ビートゲート">GATE</button><button title="リング変調">LASER</button><button title="4種全部＋高速リピート">⚡ MAX</button></div>
 <div class="platter">
 <div class="loopButtons"><label>LOOP</label><button class="in">IN</button><button class="out">OUT</button><button class="half">½</button><button class="double">2×</button><button class="rev">REV</button></div>
 <div class="rim"><div class="vinyl"><div class="disc"></div><canvas class="halo" width="480" height="480"></canvas><div class="hub"><small>DECK ${id}</small><b></b><span></span></div></div></div>
 <label class="tempo">TEMPO<input type="range" min="70" max="130" step=".01" value="100"><output>0%</output></label>
 </div>
 <div class="stems"><button class="ai" title="Demucsで4パートに分離">AI STEMS</button><button>VOCAL</button><button>DRUMS</button><button>BASS</button><button>OTHER</button></div>
 <div class="performance"><div class="transport"><button class="cue">CUE</button><button class="play">▶Ⅱ</button></div>
 <div class="bank"><div class="modes"><button>HOT CUE</button><button>SAMPLE</button><button>JUMP</button><button>LOOP</button></div><div class="pads"></div></div></div>
 <div class="controls"><button class="sync">BEAT SYNC</button><button class="loop">4 BEAT LOOP</button></div>`;
      $("#unit").insertBefore(root, i ? null : $("#mix"));
      const q = (this.q = (s) => root.querySelector(s));
      const display = document.createElement("div");
      display.className = "display " + id.toLowerCase();
      display.innerHTML =
        '<div class="info"><span class="badge">' +
        id +
        '</span><div><strong>Loading…</strong><div class="strip"><span class="bpm"></span><span class="time"></span></div></div></div><canvas width="1800" height="100"></canvas>';
      $("#scope").append(display);
      this.display = display;
      this.canvas = display.querySelector("canvas");
      const overview = (this.overview = document.createElement("input"));
      overview.type = "range";
      overview.className = "overview";
      overview.min = 0;
      overview.max = 10000;
      overview.value = 0;
      overview.ariaLabel = "Deck " + id + " 曲全体の再生位置";
      overview.oninput = () => {
        manual();
        if (this.t) this.seek((overview.value / 10000) * this.t.dur);
      };
      display.querySelector("strong").after(overview);
      this.root = root;
      this.visual = q(".halo").getContext("2d");
      this.motion = {
        get matches() {
          return document.body.classList.contains("still");
        },
      };
      this.bands = new Uint8Array(256);
      this.pulse = 0;
      setup(this);
      q(".play").onclick = () => {
        manual();
        this.src ? this.stop() : this.play();
      };
      q(".cue").onclick = () => {
        manual();
        this.stop();
        this.seek(0);
      };
      q(".sync").onclick = () => {
        manual();
        const other = decks[1 - i];
        if (!other.t || !this.t) return;
        this.speed((other.t.bpm * other.rate) / this.t.bpm);
        if (other.src && this.src) {
          let delta =
            ((other.pos() - other.t.beat) * other.t.bpm) / 60 -
            ((this.pos() - this.t.beat) * this.t.bpm) / 60;
          this.seek(
            this.pos() + ((delta - Math.round(delta)) * 60) / this.t.bpm,
            this.dir === 1 && other.dir === 1 ? other.reportFrame : undefined,
          );
        }
        q(".sync").classList.add("active");
        setTimeout(() => q(".sync").classList.remove("active"), 500);
      };
      q(".loop").onclick = () => {
        manual();
        this.loop(this.region ? 0 : 4);
      };
      q(".in").onclick = () => {
        manual();
        this.loop(0);
        this.mark = this.pos();
        q(".in").classList.add("active");
      };
      q(".out").onclick = () => {
        manual();
        if (this.mark != null && this.pos() > this.mark + 0.02)
          this.range(this.mark, this.pos());
      };
      for (const [sel, k] of [
        [".half", 0.5],
        [".double", 2],
      ])
        q(sel).onclick = () => {
          manual();
          const r = this.region;
          if (r) this.range(r[0], r[0] + (r[1] - r[0]) * k);
          else this.loop(4 * k);
        };
      q(".rev").onclick = () => {
        manual();
        this.dir *= -1;
        this.send({ dir: this.dir });
        q(".rev").classList.toggle("active", this.dir < 0);
        if (!this.src) this.play();
      };
      q("input").oninput = (e) => {
        manual();
        this.speed(e.target.value / 100);
      };
      q("input").ondblclick = () => this.speed(1);
      let anchor, angle, last, scratchPos;
      const seek = (e) => {
        if (this.t)
          this.seek(
            anchor +
              ((e.clientX - this.canvas.getBoundingClientRect().left) /
                this.canvas.clientWidth -
                0.5) *
                8 *
                this.rate,
          );
      };
      drag(
        this.canvas,
        (e) => {
          manual();
          anchor = this.pos();
          seek(e);
        },
        seek,
      );
      const theta = (e) => {
        let r = q(".rim").getBoundingClientRect();
        return Math.atan2(
          e.clientY - r.top - r.height / 2,
          e.clientX - r.left - r.width / 2,
        );
      };
      drag(
        q(".rim"),
        (e) => {
          manual();
          ctx.resume();
          angle = theta(e);
          scratchPos = this.pos();
          last = e.timeStamp;
          this.loop(0);
          this.send({ dragging: true, scratch: 0 });
        },
        (e) => {
          if (!this.t) return;
          let d = theta(e) - angle;
          angle = theta(e);
          const delta =
            (Math.atan2(Math.sin(d), Math.cos(d)) * 1.8) / (2 * Math.PI);
          this.offset = scratchPos = Math.max(
            0,
            Math.min(this.t.dur - 0.001, scratchPos + delta),
          );
          this.send({
            version: ++this.version,
            p: this.offset * ctx.sampleRate,
            scratch: Math.max(
              -5,
              Math.min(5, (delta * 1000) / Math.max(5, e.timeStamp - last)),
            ),
          });
          last = e.timeStamp;
        },
        () => {
          this.offset = scratchPos;
          this.send({
            dragging: false,
            p: scratchPos * ctx.sampleRate,
            version: ++this.version,
          });
        },
      );
      q(".ai").onclick = () => separate(this);
      this.stems = [...root.querySelectorAll(".stems button:not(.ai)")];
      this.stems.forEach(
        (b) =>
          (b.onclick = () => {
            b.classList.toggle("active");
            this.parts();
          }),
      );
      this.modes = [...root.querySelectorAll(".modes button")];
      this.modes.forEach(
        (b, j) =>
          (b.onclick = () => {
            this.mode = j;
            this.paintPads();
          }),
      );
      this.pads = Array.from({ length: 8 }, (_, j) => {
        const b = document.createElement("button");
        q(".pads").append(b);
        b.oncontextmenu = (e) => {
          e.preventDefault();
          this.pad(j, true);
        };
        b.onclick = (e) => this.pad(j, e.shiftKey);
        return b;
      });
      this.paintPads();
    }
    send(m) {
      this.node.port.postMessage(m);
    }
    aiLabel() {
      const el = this.q(".ai"),
        on = !!this.t.separated;
      el.textContent = on ? "AI ✓" : this.t.processing || "AI STEMS";
      el.classList.toggle("active", on);
      el.title = on
        ? "AI 分離済み。クリックで簡易分離に戻す"
        : "現在は簡易分離。クリックでAI解析";
    }
    parts() {
      this.send({
        parts: this.stems.map((b) => +b.classList.contains("active")),
      });
    }
    paintPads() {
      this.modes.forEach((b, j) =>
        b.classList.toggle("active", this.mode === j),
      );
      this.pads.forEach((b, j) => {
        b.textContent = [
          j + 1,
          "S" + (j + 1),
          [-16, -8, -4, -1, "+1", "+4", "+8", "+16"][j],
          ["⅛", "¼", "½", 1, 2, 4, 8, 16][j],
        ][this.mode];
        b.classList.toggle("stored", !!this.mode || this.t?.cues[j] != null);
      });
    }
    pad(j, clear) {
      if (!this.t) return;
      const t = this.t,
        beat = 60 / t.bpm;
      if (this.mode === 1) {
        ctx.resume();
        const s = ctx.createBufferSource(),
          g = ctx.createGain();
        s.buffer = t.buf;
        s.connect(g).connect(this.trim);
        const p = (j * t.dur) / 8,
          len = Math.min(beat, t.dur - p);
        g.gain.setValueAtTime(0.8, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + len);
        s.start(0, p, len);
        return;
      }
      manual();
      if (!this.mode) {
        if (clear) delete t.cues[j];
        else if (t.cues[j] == null) t.cues[j] = this.pos();
        else {
          this.seek(t.cues[j]);
          this.play();
        }
        decks.forEach((d) => d.paintPads());
      } else if (this.mode === 2)
        this.seek(this.pos() + [-16, -8, -4, -1, 1, 4, 8, 16][j] * beat);
      else {
        this.loop(2 ** (j - 3));
        this.play();
      }
    }
    load(t) {
      this.stop();
      this.t = t;
      this.offset = 0;
      this.dir = 1;
      this.q(".rev").classList.remove("active");
      this.aiLabel();
      this.send({
        separated: t.separated || null,
        audio: [
          t.buf.getChannelData(0),
          t.buf.getChannelData(t.buf.numberOfChannels - 1),
        ],
        p: 0,
        dir: 1,
        dragging: false,
      });
      this.stems.forEach((b) => b.classList.add("active"));
      this.parts();
      this.loop(0);
      this.speed(1);
      this.display.querySelector("strong").textContent = t.name;
      this.paintPads();
    }
    pos() {
      return this.offset;
    }
    transport() {
      const quick = all(".quick button")[this.i];
      quick.setAttribute("aria-pressed", String(!!this.src));
      quick.textContent = this.id + (this.src ? " Ⅱ" : " ▶");
      this.q(".play").classList.toggle("active", !!this.src);
      this.q(".play").textContent = this.src ? "Ⅱ" : "▶Ⅱ";
    }
    stop() {
      this.src = false;
      this.send({ run: false, version: ++this.version });
      this.transport();
    }
    play(referenceFrame) {
      if (!this.t || this.src) return;
      ctx.resume();
      if (this.dir < 0 && this.offset <= 0)
        this.offset = this.t.dur - 1 / ctx.sampleRate;
      this.reportFrame = undefined;
      this.src = true;
      this.smash(true);
      this.send({
        run: true,
        referenceFrame,
        p: this.offset * ctx.sampleRate,
        version: ++this.version,
      });
      this.transport();
    }
    seek(p, referenceFrame) {
      if (!this.t) return;
      this.loop(0);
      this.offset = Math.max(0, Math.min(p, this.t.dur - 1 / ctx.sampleRate));
      this.smash(true);
      this.reportFrame = undefined;
      this.send({
        p: this.offset * ctx.sampleRate,
        referenceFrame,
        version: ++this.version,
      });
    }
    speed(r) {
      this.rate = Math.min(1.3, Math.max(0.7, r));
      this.send({ rate: this.rate });
      this.smash(true);
      this.q("input").value = this.rate * 100;
      this.q("output").textContent = ((this.rate - 1) * 100).toFixed(1) + "%";
      this.effect();
    }
    range(a, b) {
      this.mark = null;
      this.q(".in").classList.remove("active");
      this.region = b ? [a, Math.min(this.t.dur, Math.max(a + 0.02, b))] : null;
      this.send({
        region: this.region?.map((x) => x * ctx.sampleRate) || null,
      });
      this.q(".loop").classList.toggle("active", !!b);
      this.q(".loop").textContent = b
        ? "EXIT · " + +(((this.region[1] - a) * this.t.bpm) / 60).toFixed(2)
        : "4 BEAT LOOP";
    }
    loop(beats) {
      if (!beats || !this.t) {
        this.range();
        return;
      }
      let len = Math.min(this.t.dur, (beats * 60) / this.t.bpm),
        a = Math.min(this.offset, this.t.dur - len);
      this.range(a, a + len);
    }
    drawFX() {
      const c = this.visual;
      if (!this.mask && !this.src) {
        if (this.lit) c.clearRect(0, 0, 480, 480);
        this.lit = false;
        this.root.style.removeProperty("--pulse");
        return;
      }
      this.lit = true;
      this.an.getByteFrequencyData(this.bands);
      const bass = (this.bands[2] + this.bands[4] + this.bands[7]) / 765;
      this.pulse = this.motion.matches
        ? 0.35
        : Math.max(bass ** 2, this.pulse * 0.91);
      this.root.style.setProperty("--pulse", this.pulse.toFixed(2));
      c.clearRect(0, 0, 480, 480);
      c.save();
      c.translate(240, 240);
      const count = 96;
      const angle = this.motion.matches
        ? 0
        : ((this.pos() * this.t.bpm) / 60) * 22.5;
      this.q(".rim").style.setProperty(
        "--angleLED",
        angle + 180 * this.i + "deg",
      );
      for (let j = 0; j < count; j++) {
        const k = Math.abs(j - count / 2) / 48;
        const amp = this.motion.matches
          ? 0.28
          : this.bands[Math.floor(2 + 175 * k * k)] / 255;
        c.rotate((Math.PI * 2) / count);
        const h = this.mask
          ? Math.min(94, 5 + Math.floor(amp * amp * 14) * 6 + this.pulse * 8)
          : 3 + amp * amp * 25;
        c.fillStyle =
          "hsl(" + ((j * 360) / count + angle + 180 * this.i) + " 100% 62%)";
        c.globalAlpha = this.mask
          ? 0.57 + this.pulse * 0.4
          : 0.36 + this.pulse * 0.4;
        c.fillRect(-4, -213, 8, h);
        c.fillStyle = "#fff";
        c.fillRect(-4, -210 + h, 8, 3);
      }
      c.restore();
    }
    draw() {
      if (!this.t) return;
      const p = this.pos(),
        t = this.t,
        c = this.canvas.getContext("2d"),
        color = colors[this.i],
        bpm = (t.bpm * this.rate).toFixed(1);
      this.an.getByteTimeDomainData(this.data);
      all(".meter")[this.i].style.setProperty(
        "--h",
        Math.min(
          100,
          (Math.max(128, ...this.data) - Math.min(128, ...this.data)) * 0.65,
        ) + "%",
      );
      if (this.mask || this.lit || this.src) this.drawFX();
      const stamp = [p, bpm, t.cues.join(), this.region, this.mask].join("|");
      if (this.lastTrack === t && this.lastStamp === stamp) return;
      this.lastTrack = t;
      this.lastStamp = stamp;
      this.overview.value = Math.round((10000 * p) / t.dur);
      this.q(".disc").style.transform = "rotate(" + p * 200 + "deg)";
      this.q(".hub b").textContent = bpm;
      this.q(".hub span").textContent = "−" + fmt(t.dur - p);
      this.display.querySelector(".bpm").textContent = bpm + " BPM";
      this.display.querySelector(".time").textContent =
        fmt(p) + " / " + fmt(t.dur);
      const scale = 225 / this.rate,
        start = p - 4 * this.rate,
        X = (s) => (s - start) * scale;
      c.clearRect(0, 0, 1800, 100);
      if (this.region) {
        c.fillStyle = color + "36";
        c.fillRect(
          X(this.region[0]),
          0,
          (this.region[1] - this.region[0]) * scale,
          100,
        );
      }
      const beat = 60 / t.bpm;
      for (
        let j = Math.ceil((start - t.beat) / beat);
        X(t.beat + j * beat) < 1800;
        j++
      ) {
        const x = X(t.beat + j * beat);
        c.fillStyle = j % 4 ? "#ffffff26" : "#ffffff60";
        c.fillRect(x, 0, 2, 100);
        c.fillRect(x, 0, 5, j % 4 ? 7 : 14);
      }
      for (let x = 0; x < 1800; x += 3) {
        let peak = t.peaks[Math.floor((start + x / scale) * 100)];
        if (!peak) continue;
        const [a, h] = peak,
          height = Math.min(97, 4 + a * 94);
        c.globalAlpha = x < 900 ? 0.53 : 1;
        c.fillStyle = color;
        c.fillRect(x, 50 - height / 2, 2.5, height);
        c.fillStyle = this.i ? "#a2faff" : "#ffe4a4";
        c.fillRect(x, 50 - (height * h) / 2, 2.5, height * h);
      }
      c.globalAlpha = 1;
      if (this.mask) {
        const shift = this.motion.matches ? 0 : Math.floor(p * 5);
        c.save();
        c.globalCompositeOperation = "screen";
        c.globalAlpha = 0.46;
        for (let j = 0; j < 6; j++) {
          const y = (shift * 13 + j * 31) % 92,
            dx = (j % 2 ? 1 : -1) * (9 + this.pulse * 27);
          c.drawImage(this.canvas, 0, y, 1800, 7, dx, y, 1800, 7);
          c.fillStyle = j % 2 ? "#f7008a" : "#00eaff";
          c.fillRect(
            (j * 319 + shift * 89) % 1800,
            y,
            70 + this.pulse * 150,
            3,
          );
        }
        c.restore();
      }
      c.fillStyle = "#fff";
      c.fillRect(899, 0, 3, 100);
      c.fillRect(894, 0, 13, 6);
      t.cues.forEach((s, j) => {
        c.fillStyle = "#ffd352";
        c.fillRect(X(s), 0, 3, 100);
        c.font = "bold 20px monospace";
        c.fillText(j + 1, X(s) + 5, 20);
      });
    }
  }
  const decks = [new Deck("A", 0), new Deck("B", 1)];
  decksForAI = decks;
  for (const [j, name] of ["TRIM", "HIGH", "MID", "LOW", "FILTER"].entries()) {
    decks.forEach((d, i) => {
      if (i)
        $(".knobs").insertAdjacentHTML(
          "beforeend",
          "<label>" + name + "</label>",
        );
      knob($(".knobs"), d, name, 0.5, (n) => {
        let v = n * 2 - 1;
        if (j === 4) {
          d.filter.type = v > 0 ? "highpass" : "lowpass";
          const f = v > 0 ? 20 * 500 ** v : 21000 * 500 ** v;
          smooth(d.filter.frequency, f);
          return Math.round(f) + " Hz";
        }
        const db = v * (j && v < 0 ? 30 : 12);
        if (!j) smooth(d.trim.gain, 10 ** (db / 20));
        else smooth(d.filters[j - 1].gain, db);
        return db.toFixed(1) + " dB";
      });
    });
  }
  $("#cross").ondblclick = () => {
    manual();
    cross(50);
  };
  document.addEventListener("keydown", (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      $("dialog[open]") ||
      e.target.matches("input,select")
    )
      return;
    const key = e.key.toLowerCase();
    if ("alsk".includes(key))
      decks["as".includes(key) ? 0 : 1]
        .q("al".includes(key) ? ".play" : ".cue")
        .click();
  });
