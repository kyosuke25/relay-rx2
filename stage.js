// The light show reads the post-compressor signal without routing it back to the master.
function createStage(decks) {
  const lights = createLasers();
  const analyzer = ctx.createAnalyser();
  analyzer.fftSize = 4096;
  analyzer.smoothingTimeConstant = 0.52;
  analyzer.minDecibels = -86;
  analyzer.maxDecibels = -14;
  lim.connect(analyzer);
  // Use a separate, unsmoothed spectrum so display smoothing doesn't hide kick attacks.
  const low = ctx.createAnalyser();
  low.fftSize = 2048;
  low.smoothingTimeConstant = 0;
  lim.connect(low);
  const bins = new Float32Array(
    Math.floor((130 * low.fftSize) / ctx.sampleRate) + 1,
  );
  const firstBin = Math.ceil((35 * low.fftSize) / ctx.sampleRate);
  let prevBass = 0;
  const freq = new Uint8Array(analyzer.frequencyBinCount),
    wave = new Uint8Array(2048);
  const s = $("#analyzer").getContext("2d"),
    canvas = $("#sparks"),
    c = canvas.getContext("2d");
  const peak = new Float32Array(160),
    beatLED = all("#beatLED i"),
    booth = $("#overdrive");
  let particles = [],
    party = false,
    scope = false,
    last = 0,
    bassAvg = 0,
    lastDrop = -4,
    bounce,
    prevBeat = -1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let motion = !reduced.matches;
  const press = (el, state) => el.setAttribute("aria-pressed", String(state));
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);
  function updateStatus() {
    $("#modeLCD").textContent = !motion
      ? "MOTION　 •　 OFF"
      : party
        ? "BASS SYNC　 •　 ON"
        : "BASS SYNC　 •　 OFF";
  }
  function motionMode(enabled) {
    motion = enabled;
    updateStatus();
    document.body.classList.toggle("still", !enabled);
    press($("#motion"), enabled);
    $("#burst").disabled = !enabled;
    $("#floor").disabled = !enabled;
    if (!enabled) {
      exitFloor();
      lights.clear();
      particles = [];
      c.clearRect(0, 0, canvas.width, canvas.height);
      bounce?.cancel();
    }
  }
  const inFloor = () => document.body.classList.contains("floor");
  function exitFloor() {
    if (!inFloor()) return;
    document.body.classList.remove("floor");
    press($("#floor"), false);
    $("main").inert = false;
    $("#floor").focus({ preventScroll: true });
    lights.clear();
    particles = [];
    c.clearRect(0, 0, canvas.width, canvas.height);
  }
  // Keep the transport outside the inert controller while the floor is visible.
  document.body.append($("#floorControls"));
  $("#floor").onclick = () => {
    if (!motion) return;
    paused = [];
    autoPaused = false;
    document.body.classList.add("floor");
    press($("#floor"), true);
    $("main").inert = true;
    $("#back").focus({ preventScroll: true });
  };
  $("#back").onclick = exitFloor;
  let paused = [],
    autoPaused = false;
  $("#floorPlay").onclick = () => {
    const playing = decks.filter((d) => d.src);
    if (playing.length) {
      paused = playing;
      autoPaused = $("#auto").classList.contains("on");
      if (autoPaused) $("#auto").click();
      else playing.forEach((d) => d.stop());
    } else if (autoPaused) {
      $("#auto").click();
      autoPaused = false;
      paused = [];
    } else if (paused.length) {
      paused.forEach((d) => d.play());
      paused = [];
    } else $("#auto").click();
  };
  $("#floorDrop").onclick = () => $("#burst").click();
  motionMode(motion);
  reduced.addEventListener("change", (e) => motionMode(!e.matches));
  $("#motion").onclick = () => motionMode(!motion);
  function setScope(on) {
    scope = on;
    press($("#trace"), on);
    press($("#fft"), !on);
    $("#analyzer").ariaLabel = on
      ? "マスター出力の波形"
      : "マスター出力のスペクトラム";
  }
  $("#fft").onclick = () => setScope(false);
  $("#trace").onclick = () => setScope(true);
  function burst(power = 1) {
    if (!motion) return;
    const sources = inFloor()
      ? [
          {
            left: innerWidth * 0.15,
            top: innerHeight * 0.67,
            width: 0,
            height: 0,
          },
          {
            left: innerWidth * 0.85,
            top: innerHeight * 0.67,
            width: 0,
            height: 0,
          },
        ]
      : decks
          .map((d) => d.q(".rim").getBoundingClientRect())
          .filter((r) => r.top < innerHeight && r.bottom > 0);
    if (!sources.length) sources.push($("#screen").getBoundingClientRect());
    for (const r of sources) {
      for (let i = 0; i < Math.round(power * 85); i++) {
        const a = Math.random() * Math.PI * 2,
          v = (100 + Math.random() * 460) * power;
        particles.push({
          x: r.left + r.width / 2 + Math.cos(a) * r.height * 0.47,
          y: r.top + r.height / 2 + Math.sin(a) * r.height * 0.47,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 100,
          life: 0.55 + Math.random() * 0.75,
          hue: Math.floor(Math.random() * 360),
          spin: Math.random() * 7 - 3.5,
          angle: a,
        });
      }
    }
    if (particles.length > 460) particles.splice(0, particles.length - 460);
  }
  $("#burst").onclick = () => {
    lights.drop();
    burst(1.35);
  };
  booth.onclick = () => {
    party = !party;
    press(booth, party);
    document.body.classList.toggle("party", party);
    updateStatus();
    if (party) {
      lastDrop = -4;
    } else {
      bounce?.cancel();
      lights.clear();
      particles = [];
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || $("dialog[open]")) return;
    if (inFloor()) exitFloor();
    else if (party) booth.click();
  });
  function confetti(dt) {
    if (!particles.length) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 490 * dt;
      p.angle += p.spin * dt;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      c.globalAlpha = Math.max(0, Math.min(0.94, p.life * 1.8));
      c.fillStyle = "hsl(" + p.hue + " 100% 64%)";
      c.fillRect(-8, -2, 16, 4);
      c.fillStyle = "white";
      c.fillRect(4, -2, 4, 2);
      c.restore();
    }
    particles = particles.filter((p) => p.life > 0);
    if (!particles.length) c.clearRect(0, 0, canvas.width, canvas.height);
  }
  const rainbow = s.createLinearGradient(0, 0, 1600, 0);
  [
    "#ff305b",
    "#ff991f",
    "#edff20",
    "#33ffa0",
    "#00eaff",
    "#5166ff",
    "#c34aff",
    "#ff249f",
  ].forEach((col, i) => rainbow.addColorStop(i / 7, col));
  function graph(dt, active) {
    s.clearRect(0, 0, 1600, 192);
    s.fillStyle = rainbow;
    if (scope) {
      analyzer.getByteTimeDomainData(wave);
      s.beginPath();
      for (let x = 0; x < 1600; x++) s.lineTo(x, 96 + (wave[x] - 128) * 0.72);
      s.lineWidth = 4;
      s.strokeStyle = rainbow;
      s.shadowBlur = 12;
      s.shadowColor = "#16eaff";
      s.stroke();
      s.shadowBlur = 0;
      return;
    }
    // Log-spaced bands, with the bass in the middle and high frequencies at the edges.
    for (let i = 0; i < 160; i++) {
      let k = Math.abs(i - 79.5) / 80,
        bin = 2 * 850 ** k,
        level = 0;
      for (let j = Math.floor(bin); j <= Math.ceil(bin * 1.08); j++)
        level = Math.max(level, freq[j]);
      const standby =
        6 +
        44 * Math.sin(3.14 * k) ** 2 * Math.abs(Math.sin(17 * k)) +
        32 * Math.sin(6 * k) ** 4;
      const h = active
        ? Math.max(3, Math.round(22 * (level / 255) ** 1.55) * 7)
        : standby;
      peak[i] = Math.max(h, peak[i] - dt * 88);
      s.globalAlpha = active ? 0.95 : 0.45;
      s.fillRect(i * 10, 160 - h, 8, h);
      s.globalAlpha = 0.23;
      s.fillRect(i * 10, 164, 8, h * 0.18);
      s.globalAlpha = active ? 0.96 : 0.6;
      s.fillRect(i * 10, 155 - peak[i], 8, 3);
    }
    s.globalAlpha = 1;
    s.fillStyle = "#050414aa";
    for (let y = 5; y < 160; y += 7) s.fillRect(0, y, 1600, 2);
  }
  return () => {
    const now = performance.now() / 1000,
      dt = Math.min(0.06, now - last);
    if (dt < 1 / 50) return;
    last = now;
    analyzer.getByteFrequencyData(freq);
    const playing = decks
      .filter((d) => d.src && d.t)
      .sort(
        (a, b) =>
          b.gain.gain.value * b.vol.gain.value -
          a.gain.gain.value * a.vol.gain.value,
      );
    const lead = playing[0] || decks[0],
      active = !!playing.length || freq.some((v) => v > 30);
    low.getFloatFrequencyData(bins);
    let power = 0;
    for (let i = firstBin; i < bins.length; i++) power += 10 ** (bins[i] / 10);
    const bass = Math.sqrt(power);
    const beat = lead.t ? ((lead.pos() - lead.t.beat) * lead.t.bpm) / 60 : 0;
    const phase = beat - Math.floor(beat);
    const step = playing.length ? ((Math.floor(beat) % 4) + 4) % 4 : -1;
    if (step !== prevBeat) {
      beatLED.forEach((el, i) => el.classList.toggle("lit", i === step));
      prevBeat = step;
    }
    $("#bpmLCD").textContent = lead.t
      ? (lead.t.bpm * lead.rate).toFixed(1)
      : "---.-";
    $("#readout").textContent = !active
      ? "STANDBY"
      : (scope ? "OSC" : "FFT") + " / " + (party ? "BASS SYNC" : "MASTER");
    if (!inFloor()) graph(dt, active);
    const rise = bass - prevBass;
    prevBass = bass;
    const hit = Math.max(0, (bass - bassAvg) / (bassAvg + 0.012));
    bassAvg += (bass - bassAvg) * (1 - Math.exp(-dt * 5));
    if (!motion) return;
    const floor = inFloor();
    if (floor) {
      const label = playing.length
        ? $("#auto").classList.contains("on")
          ? "■ STOP"
          : "Ⅱ PAUSE"
        : "▶ PLAY";
      if ($("#floorPlay").textContent !== label)
        $("#floorPlay").textContent = label;
    }
    lights.render(
      now,
      playing.length ? lead.t.bpm * lead.rate : 65,
      hit,
      freq,
      party || floor,
    );
    if (
      (party || floor) &&
      bass > 0.004 &&
      rise > 0.0015 &&
      hit > 0.32 &&
      now - lastDrop > 0.24
    ) {
      burst(0.36 + Math.min(0.85, 3.2 * bass + 0.24 * hit));
      lastDrop = now;
      if (party && !floor && bounce?.playState !== "running") {
        bounce = $("#unit").animate(
          [
            { transform: "translateY(0)", easing: "ease-out" },
            {
              transform: "translateY(2.5px)",
              offset: 0.32,
              easing: "ease-in-out",
            },
            { transform: "translateY(0)" },
          ],
          { duration: 380 },
        );
      }
    }
    if (floor) {
      confetti(dt);
      return;
    }
    $("#stage").style.setProperty(
      "--beat",
      playing.length ? (1 - phase) ** 4 : 0,
    );
    for (const d of decks) {
      if (!d.t) continue;
      const pos = ((d.pos() - d.t.beat) * d.t.bpm) / 60;
      const index = ((Math.floor(pos) % 8) + 8) % 8;
      d.pads.forEach((pad, j) => {
        const energy = d.src
          ? d.bands[[3, 7, 13, 24, 40, 64, 111, 164][j]] / 255
          : 0;
        const value = Math.min(
          1,
          energy * 0.65 + (d.src && j === index ? 0.7 : 0),
        );
        pad.style.setProperty("--power", value.toFixed(2));
      });
    }
    confetti(dt);
  };
}
