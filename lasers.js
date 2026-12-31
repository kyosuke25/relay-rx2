// Club lights projected onto the actual controls. All geometry is in viewport CSS pixels.
function createLasers() {
  const canvas = $("#lasers"),
    ctx = canvas.getContext("2d");
  let w,
    h,
    last = 0,
    beat = 0,
    energy = 0,
    drop = 0,
    seed = 37;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dust = Array.from({ length: 180 }, () => [
    random(),
    random(),
    random(),
  ]);
  const rays = [];
  const tau = Math.PI * 2;
  function resize() {
    w = innerWidth;
    h = innerHeight;
    const scale = Math.min(devicePixelRatio, 1.5, 1550 / w, 1150 / h);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);
  function clear() {
    ctx.clearRect(0, 0, w, h);
    energy = drop = last = 0;
  }
  // Pre-bake a soft, irregular haze texture that moves through the colored wash.
  function haze() {
    const sheet = document.createElement("canvas");
    sheet.width = 560;
    sheet.height = 350;
    const m = sheet.getContext("2d");
    for (let i = 0; i < 460; i++) {
      const x = random() * 560,
        y = random() * 350,
        r = 6 + random() * 63;
      const grad = m.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, "#bcbafa20");
      grad.addColorStop(1, "#786cee00");
      m.fillStyle = grad;
      m.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    return sheet;
  }
  let fog;
  function glow(x, y, rx, ry, angle, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, color);
    grad.addColorStop(0.28, color + "87");
    grad.addColorStop(1, color + "00");
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function glint(x, y, color, k) {
    glow(x, y, 30, 30, 0, color, k * 0.7);
    glow(x, y, 48, 1.7, -0.065, color, k);
    glow(x, y, 5, 5, 0, "#ffffff", k);
  }
  // A scanner mounted beyond the booth sweeps a fan through the air.
  function fan(x, y, angle, spread, color, n, power) {
    const length = Math.hypot(w, h) * 1.65;
    ctx.save();
    ctx.translate(x, y);
    const core = ctx.createLinearGradient(0, 0, length, 0);
    core.addColorStop(0, color);
    core.addColorStop(0.48, color + "de");
    core.addColorStop(1, color + "00");
    ctx.rotate(angle);
    ctx.fillStyle = core;
    ctx.globalAlpha = 0.075 * power;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, length, -spread, spread);
    ctx.fill();
    for (let j = -n; j <= n; j++) {
      const offset = (spread * j) / n;
      const a = angle + offset,
        k = power * (j === 0 ? 1 : j % 2 === 0 ? 0.74 : 0.44);
      rays.push({ x, y, dx: Math.cos(a), dy: Math.sin(a), color, k });
      ctx.save();
      ctx.rotate(offset);
      const radius = length * 0.014;
      ctx.globalAlpha = k * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, radius);
      ctx.lineTo(length, -radius);
      ctx.fill();
      ctx.strokeStyle = core;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, 0);
      for (const [width, opacity] of [
        [20, 0.045],
        [7, 0.14],
        [2.8, 0.28],
        [1.1, 0.86],
      ]) {
        ctx.globalAlpha = Math.min(1, k * opacity);
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // Find each beam's contact points on a metal rim. Lift the projected stripe
  // on raised surfaces and leave the opposite side in shadow.
  function metal(x, y, r, large) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = large ? 0.48 : 0.78;
    ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    for (const beam of rays) {
      const { dx, dy, color, k } = beam;
      const distance = (x - beam.x) * dy - (y - beam.y) * dx;
      if (Math.abs(distance) > r + 5) continue;
      const along = Math.sqrt(Math.max(0, r * r - distance * distance));
      const px = x - distance * dy,
        py = y + distance * dx;
      const sx = px - along * dx,
        sy = py - along * dy;
      const a = Math.atan2(sy - y, sx - x);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.94, a - 0.42, a + 0.42);
      ctx.strokeStyle = color;
      ctx.lineWidth = large ? 5 : 2;
      ctx.globalAlpha = k * 0.75;
      ctx.stroke();
      if (large) {
        if (k > 0.37) glint(sx, sy, color, k);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r * 0.9, 0, tau);
        ctx.clip();
        glow(
          px + dy * 9,
          py - dx * 9,
          r * 1.6,
          7,
          Math.atan2(dy, dx),
          color,
          k * 0.68,
        );
        ctx.restore();
        glow(px + along * dx, py + along * dy, 14, 14, 0, color, k * 0.7);
      } else {
        glow(sx, sy, 9, 9, 0, color, k);
        glow(sx, sy, 2.6, 2.6, 0, "#ffffff", k);
      }
    }
    ctx.restore();
  }
  function illuminateControls() {
    for (const el of all(".rim,.dial,.transport button")) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > h) continue;
      const large = el.classList.contains("rim");
      metal(
        r.left + r.width / 2,
        r.top + r.height / 2,
        r.width * (large ? 0.51 : 0.43),
        large,
      );
    }
    // Let the LCDs catch some spill, but keep their readouts legible.
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 0.64;
    ctx.fillStyle = "#000";
    for (const el of all(".hub,.lcd,#scope,#dock")) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      ctx.beginPath();
      ctx.roundRect(
        r.left,
        r.top,
        r.width,
        r.height,
        el.classList.contains("hub") ? r.width / 2 : 5,
      );
      ctx.fill();
    }
  }
  function blend(a, b, f) {
    return (
      "#" +
      a
        .map((v, i) =>
          Math.round(v + (b[i] - v) * f)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }
  function render(now, bpm, hit, freq) {
    const dt = Math.min(0.12, now - last);
    if (dt < 1 / 36) return;
    last = now;
    beat += (dt * bpm) / 60;
    energy = Math.max(energy * Math.exp(-dt * 4), Math.min(1, hit * 0.82));
    drop *= Math.exp(-dt * 1.85);
    const t = (beat * tau) / 16,
      pulse = Math.min(1, energy + drop);
    const shimmer = (freq[33] + freq[65] + freq[142]) / 765;
    const mobile = w < 800;
    const rig = $("#unit").getBoundingClientRect();
    const cy =
      rig.height && rig.bottom > 0
        ? Math.max(h * 0.2, Math.min(h * 0.8, rig.top + rig.height * 0.44))
        : h * 0.55;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    rays.length = 0;
    const tint = Math.sin(t * 0.47);
    const aqua = blend([2, 223, 255], [32, 255, 151], Math.max(0, tint) ** 2),
      rose = blend([255, 8, 126], [153, 82, 255], Math.max(0, -tint) ** 2);
    for (const side of [-1, 1]) {
      const color = side === -1 ? aqua : rose;
      const sweep = Math.sin(t + side * 0.58);
      const x = side === -1 ? -w * 0.13 : w * 1.13;
      const y = cy - h * (0.28 + 0.18 * Math.sin(t * 0.55 + side));
      const tx = w * (0.5 + side * (0.2 + 0.28 * sweep)),
        ty = cy + h * 0.13 * Math.cos(t * 0.8 + side);
      glow(tx, ty, w * 0.48, h * 0.32, side * 0.36, color, 0.23 + 0.17 * pulse);
      glow(
        x - side * w * 0.15,
        y,
        h * 0.4,
        h * 0.4,
        0,
        color,
        0.47 + 0.28 * pulse,
      );
      fan(
        x,
        y,
        Math.atan2(ty - y, tx - x),
        0.085 + 0.06 * (1 + sweep) + 0.09 * pulse,
        color,
        mobile ? 2 : 3,
        0.69 + 0.17 * shimmer + 0.14 * pulse,
      );
      // A second, grazing light runs in the opposite direction along the casing.
      const source = side < 0 ? w * 0.05 : w * 0.95;
      const target = w * (0.5 + side * 0.43 * Math.cos(t * 0.74));
      const a = Math.atan2(cy - h * 1.18, target - source);
      const edge = side < 0 ? "#824bff" : "#00ffbf";
      glow(source, h, w * 0.28, h * 0.4, 0, edge, 0.23 + 0.25 * pulse);
      fan(
        source,
        h * 1.18,
        a,
        0.024 + 0.05 * pulse,
        edge,
        1,
        0.24 + 0.34 * pulse + 0.28 * drop,
      );
    }
    if (!fog) fog = haze();
    ctx.globalAlpha = 0.13 + 0.09 * pulse;
    ctx.drawImage(
      fog,
      w * (-0.25 + 0.2 * Math.cos(t * 0.38)),
      h * (-0.2 + 0.16 * Math.sin(t * 0.31)),
      w * 1.5,
      h * 1.4,
    );
    for (const [u, v, z] of dust) {
      const x = w * ((u + beat * 0.0017) % 1),
        y = h * ((v + beat * 0.0008) % 1);
      for (const ray of rays) {
        if (Math.abs((x - ray.x) * ray.dy - (y - ray.y) * ray.dx) > 12)
          continue;
        ctx.globalAlpha = ray.k * 0.73;
        ctx.fillStyle = ray.color;
        ctx.fillRect(x, y, 1 + z, 1 + z);
        break;
      }
    }
    illuminateControls();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  return {
    render,
    clear,
    drop: () => {
      drop = 1.2;
    },
  };
}
