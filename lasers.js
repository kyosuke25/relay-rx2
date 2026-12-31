// Project a lighting rig onto a transparent booth overlay or the dance floor.
function createLasers() {
  const canvas = $("#lasers"),
    g = canvas.getContext("2d");
  let w,
    h,
    scale,
    smoke,
    people,
    clock = 0,
    energy = 0,
    boost = 0,
    last = 0,
    lit = false;
  const tau = Math.PI * 2;
  const floor = () => document.body.classList.contains("floor");
  const palette = [
    "#0cfaff",
    "#12ff99",
    "#ae53ff",
    "#ff188a",
    "#ff6045",
    "#475aff",
  ];
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function glow(c, x, y, r, color, alpha) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.22, color + "88");
    grad.addColorStop(1, color + "00");
    c.globalAlpha = alpha;
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function path(c, points, color, width, alpha = 1, fill = false) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.globalAlpha = alpha;
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function resize() {
    scale = Math.min(
      devicePixelRatio,
      1.5,
      1600 / innerWidth,
      1100 / innerHeight,
    );
    w = canvas.width = Math.round(innerWidth * scale);
    h = canvas.height = Math.round(innerHeight * scale);
    people = null;
  }
  function mist() {
    smoke = document.createElement("canvas");
    smoke.width = 640;
    smoke.height = 280;
    const m = smoke.getContext("2d");
    for (let i = 0; i < 260; i++)
      glow(
        m,
        random() * 640,
        random() * 280,
        8 + random() * 74,
        "#969aff",
        0.025 + random() * 0.08,
      );
  }
  function crowd() {
    people = document.createElement("canvas");
    people.width = w;
    people.height = h;
    const c = people.getContext("2d");
    for (let row = 0; row < 3; row++) {
      const size = Math.min(w * 0.095, h * 0.087) * (0.45 + row * 0.28);
      for (let x = -size; x < w + size; x += size * (0.64 + random() * 0.55)) {
        const y = h * (0.79 + row * 0.06) + (random() - 0.5) * size * 0.97;
        const ink = ["#170e32", "#09091d", "#03030d"][row];
        const side = x < w * 0.5 ? "#40abff" : "#ed459e";
        c.save();
        c.translate(x, y);
        c.scale(size, size);
        c.lineCap = "round";
        c.lineJoin = "round";
        c.fillStyle = ink;
        c.beginPath();
        c.ellipse(0, 0, 0.26, 0.34, random() * 0.4 - 0.2, 0, tau);
        c.fill();
        c.beginPath();
        c.ellipse(0, 0, 0.265, 0.34, 0, 3.65, 5.64);
        c.lineWidth = 0.018;
        c.strokeStyle = side + "78";
        c.stroke();
        c.beginPath();
        c.moveTo(-0.12, 0.15);
        c.lineTo(-0.15, 0.34);
        c.bezierCurveTo(-0.8, 0.43, -0.61, 0.38, -0.91, 12);
        c.lineTo(0.91, 12);
        c.bezierCurveTo(0.57, 0.44, 0.8, 0.43, 0.15, 0.34);
        c.lineTo(0.12, 0.15);
        c.fill();
        for (const sign of [-1, 1]) {
          if (random() > 0.21) continue;
          const elbow = sign * (0.55 + random() * 0.5),
            wrist = elbow + random() * 0.8 - 0.4,
            tip = -0.88 - random() * 0.95;
          path(
            c,
            [
              [sign * 0.36, 0.58],
              [elbow, tip * 0.35],
              [wrist, tip],
            ],
            ink,
            0.19,
          );
          c.save();
          c.translate(wrist, tip);
          c.rotate(random() * 0.7 - 0.35);
          path(
            c,
            [
              [0, 0.04],
              [0, -0.17],
            ],
            ink,
            0.19,
          );
          const open = random() > 0.42;
          for (let finger = -2; finger <= 2; finger++)
            path(
              c,
              [
                [finger * 0.041, -0.12],
                [
                  finger * 0.065,
                  open
                    ? -0.33 + Math.abs(finger) * 0.035
                    : finger === -1
                      ? -0.36
                      : -0.18,
                ],
              ],
              ink,
              0.044,
            );
          if (random() < 0.38)
            path(
              c,
              [
                [-0.08, 0.08],
                [0.08, 0.08],
              ],
              palette[Math.floor(random() * 6)],
              0.043,
            );
          c.restore();
        }
        c.restore();
      }
    }
  }
  function lamp(x, y, color, amp) {
    glow(g, x, y, Math.min(w, h) * 0.16, color, amp * 0.8);
    glow(g, x, y, 23 * scale, color, amp);
    glow(g, x, y, 8 * scale, "#ffffff", amp);
    path(
      g,
      [
        [x - 32 * scale, y],
        [x + 32 * scale, y],
      ],
      color,
      1.5 * scale,
      amp * 0.85,
    );
  }
  function beam(x, y, tx, ty, color, strength, width, spread) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(ty - y, tx - x));
    const len = Math.hypot(tx - x, ty - y);
    const light = g.createLinearGradient(0, 0, len, 0);
    light.addColorStop(0, color);
    light.addColorStop(0.56, color + "ac");
    light.addColorStop(1, color + "00");
    path(
      g,
      [
        [0, 0],
        [len, -spread],
        [len, spread],
      ],
      light,
      0,
      strength * 0.15,
      true,
    );
    const core = [
      [0, 0],
      [len, 0],
    ];
    path(g, core, light, 9 * width, strength * 0.1);
    path(g, core, light, 3.2 * width, strength * 0.28);
    path(g, core, light, width, strength);
    g.restore();
  }
  function concert(t, freq, pulse) {
    const m = Math.min(w, h),
      cx = w / 2,
      cy = h * 0.456;
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = "#030311";
    g.fillRect(0, 0, w, h);
    glow(g, cx, h * 0.65, m * 0.87, "#8427ef", 0.58);
    glow(g, w * 0.2, h * 0.6, m * 0.6, "#0066ff", 0.48);
    glow(g, w * 0.84, h * 0.6, m * 0.6, "#fb0065", 0.42);
    // Truss lines and perspective strips recede toward the rear LED wall.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const a = cx + side * w * (0.1 + j * 0.065),
          b = cx + side * w * (0.2 + j * 0.16);
        path(
          g,
          [
            [a, h * 0.33],
            [b, -10],
          ],
          "#554caa",
          2 * scale,
          0.37,
        );
        for (let k = 0; k < 10; k++) {
          const f = (k / 10) ** 1.7;
          path(
            g,
            [
              [a + (b - a) * f, h * 0.33 * (1 - f)],
              [a + (b - a) * (f + 0.027), h * 0.33 * (0.973 - f)],
            ],
            side === 1 ? "#ff47bb" : "#00deff",
            3 * scale,
            0.35 + 0.25 * Math.cos(k + t),
          );
        }
      }
    }
    for (let j = -8; j <= 8; j++) {
      const xx = cx + j * w * 0.045;
      const height = h * (0.14 + 0.25 * (freq[3 + Math.abs(j) * 9] / 255) ** 2);
      const col = j < 0 ? "#0bfaff" : "#ff358c";
      g.fillStyle = col;
      for (let y = 0; y < height; y += 8 * scale) {
        g.globalAlpha = 0.08 + 0.28 * (1 - y / height);
        g.fillRect(xx - w * 0.018, h * 0.72 - y, w * 0.036, 5 * scale);
      }
    }
    g.globalCompositeOperation = "lighter";
    for (let j = 0; j < 6; j++) {
      const r = m * (0.094 + 0.033 * j + 0.014 * pulse);
      const rot = Math.PI * 0.25 + Math.sin(t * 0.35 - j * 0.32) * 0.35;
      const pts = Array.from({ length: 5 }, (_, k) => [
        cx + r * Math.cos(rot + (k * tau) / 4),
        cy + r * Math.sin(rot + (k * tau) / 4),
      ]);
      path(g, pts, j % 2 ? "#ff159e" : "#00bcff", 8 * scale, 0.11);
      path(g, pts, j % 2 ? "#ff159e" : "#00bcff", 2 * scale, 0.72);
    }
    const bar = h * 0.715;
    path(
      g,
      [
        [0, bar],
        [w, bar],
      ],
      "#e967ff",
      4 * scale,
      0.7,
    );
    for (let j = 0; j < 21; j++)
      glow(
        g,
        (j * w) / 20,
        bar,
        m * 0.08,
        j % 2 ? "#00cfff" : "#ff2482",
        0.45 + pulse * 0.25,
      );
  }
  function clear() {
    if (lit) g.clearRect(0, 0, w, h);
    lit = false;
    energy = boost = 0;
  }
  function render(now, bpm, hit, freq, enabled) {
    if (!enabled) {
      clear();
      return;
    }
    const full = floor(),
      dt = Math.min(0.12, now - last);
    if (dt < 1 / 36 && lit) return;
    last = now;
    lit = true;
    clock += (dt * bpm) / 60;
    energy = Math.max(energy * Math.exp(-dt * 4), Math.min(1, hit * 0.8));
    boost *= Math.exp(-dt * 2.2);
    const t = (clock * Math.PI) / 4,
      pulse = Math.min(1, energy + boost),
      m = Math.min(w, h);
    g.clearRect(0, 0, w, h);
    if (full) concert(t, freq, pulse);
    g.globalCompositeOperation = "lighter";
    if (!smoke) mist();
    g.globalAlpha = full ? 0.37 : 0.085;
    g.drawImage(smoke, -w * 0.2 + Math.sin(t * 0.13) * w * 0.19, 0, w * 1.4, h);
    const pattern = (Math.sin(t * 0.53) + 1) / 2;
    for (const side of [-1, 1]) {
      const x = w * (0.5 + side * (full ? 0.35 : 0.478)),
        y = full ? h * 0.22 : h * 0.047;
      const col = side < 0 ? "#00f6ff" : "#ff109b";
      const alt = side < 0 ? "#49ff82" : "#9c4fff";
      const tilt =
        0.25 + 0.55 * pattern + 0.125 * Math.sin(t + side * 0.5) + pulse * 0.16;
      const fan = 0.13 + 0.32 * (1 - pattern) + pulse * 0.18;
      const n = full ? 8 : 5;
      for (let j = -n; j <= n; j++) {
        const angle = tilt + (j * fan) / n;
        const length = Math.hypot(w, h) * 0.94;
        const tx = x - side * length * Math.sin(angle),
          ty = y + length * Math.cos(angle);
        beam(
          x,
          y,
          tx,
          ty,
          j % 3 === 0 ? alt : col,
          (full ? 0.89 : 0.53) + pulse * 0.18,
          scale * (j % 3 === 0 ? 1.65 : 1.03),
          m * 0.022,
        );
      }
      lamp(x, y, col, 0.84 + 0.16 * pulse);
      const sx = full ? w * (0.5 + side * 0.23) : side < 0 ? 0 : w,
        sy = h * (full ? 0.72 : 0.91);
      const sweep = 0.33 + 0.54 * (1 + Math.sin(t * 0.74 + side * 0.28)) * 0.5;
      for (let j = -3; j <= 3; j++) {
        const a = sweep + j * (0.052 + 0.078 * pulse);
        const len = full ? Math.hypot(w, h) : m * 1.06;
        beam(
          sx,
          sy,
          sx - side * len * Math.sin(a),
          sy - len * Math.cos(a),
          j % 2 ? alt : col,
          full ? 0.86 : 0.42,
          1.2 * scale,
          m * 0.018,
        );
      }
      lamp(sx, sy, alt, 0.65 + pulse * 0.3);
      if (full) {
        for (let j = 0; j < 4; j++) {
          const px = w * (0.5 + side * (0.06 + j * 0.064)),
            py = h * 0.31;
          const end = px + side * w * (0.32 * Math.sin(t + j * 0.37) + 0.05);
          beam(
            px,
            py,
            end,
            h * 0.92,
            j % 2 ? alt : col,
            0.44,
            1.7 * scale,
            w * 0.083,
          );
          lamp(px, py, j % 2 ? alt : col, 0.86);
        }
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (full) {
      if (!people) crowd();
      const bob = m * 0.009 * pulse;
      g.drawImage(people, 0, -bob, w, h + bob);
    }
  }
  resize();
  window.addEventListener("resize", resize);
  return {
    render,
    clear,
    drop: () => {
      boost = 1.65;
    },
  };
}
