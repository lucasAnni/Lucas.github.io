/* ASCII-глаз: 3D-сфера из символов, следит за курсором.
   Символы постоянно перебираются внутри своей группы яркости, поэтому картинка «живёт», но не плывёт.
   Использование: AsciiEye(canvasElement, { cell: 8, fps: 30, idle: true }) */
(function () {
  "use strict";

  // Группы символов по плотности: от пустоты к самому плотному.
  const GROUPS = [
    " ",
    ".`'",
    ",:-",
    ";~=^",
    "+rcv<>",
    "*xz?i!",
    "oaesun",
    "XZUJYk",
    "#8&RD",
    "%B$gQ",
    "@WMN",
  ];
  const FLECK = "AΛ^";               // искры на коже, как в референсе
  const GLYPHS = GROUPS.join("") + FLECK;
  const GSTART = []; { let s = 0; for (const g of GROUPS) { GSTART.push(s); s += g.length; } }
  const GLEN = GROUPS.map(g => g.length);
  const FSTART = GROUPS.join("").length;
  const LV = GROUPS.length - 1;

  const PALETTES = {};
  PALETTES.crimson = [
    "#0a0405", //  0 фон
    "#2c070c", //  1 кожа тёмная
    "#4d0c15", //  2 кожа
    "#7d1322", //  3 тёмно-алый
    "#b3172b", //  4 алый
    "#e8324d", //  5 ярко-алый
    "#8d8380", //  6 белок в тени
    "#cfc6c2", //  7 белок
    "#f4eeea", //  8 белок на свету
    "#ffffff", //  9 блик
    "#ff6b4a", // 10 тёплая радужка у зрачка
    "#d99a9a", // 11 розоватый уголок
    "#a06a6c", // 12 уголок в тени
    "#5e0b16", // 13 кайма радужки
  ];

  // нежная: сумеречный фиолетовый, лаванда, мята и пудрово-розовый
  PALETTES.soft = [
    "#14121f", //  0 фон
    "#1f1b30", //  1 кожа тёмная
    "#2c2645", //  2 кожа
    "#4a4170", //  3 тёмная лаванда
    "#7d6fb8", //  4 лаванда
    "#b9a8f0", //  5 светлая сирень
    "#8b8aa3", //  6 белок в тени
    "#cfcde0", //  7 белок
    "#f1eff8", //  8 белок на свету
    "#ffffff", //  9 блик
    "#9fe3d0", // 10 мятная радужка у зрачка
    "#f2b8cf", // 11 розоватый уголок
    "#b07f99", // 12 уголок в тени
    "#2a2347", // 13 кайма радужки
  ];
  // сцена: насыщенный синий, ледяной белок, голубая радужка
  PALETTES.stage = [   // светлая: небо, барвинок, белок с голубой тенью, тёмно-синий зрачок
    "#e9edff", //  0 фон
    "#c9d3fb", //  1 кожа тёмная
    "#b3c0f6", //  2 кожа
    "#2b3fb8", //  3 тёмная радужка
    "#4a63e7", //  4 радужка
    "#8fa2ff", //  5 светлая радужка
    "#aab6e8", //  6 белок в тени
    "#dfe4fb", //  7 белок
    "#ffffff", //  8 белок на свету
    "#ffffff", //  9 блик
    "#ff8fab", // 10 радужка у зрачка
    "#ffc2d1", // 11 уголок
    "#e79bb0", // 12 уголок в тени
    "#1d2766", // 13 кайма радужки
  ]

  PALETTES.stageDark = [   // тёмная «сцена»: ночная вода
    "#0e1640", //  0 фон
    "#18235c", //  1 кожа тёмная
    "#22307a", //  2 кожа
    "#2b3fb8", //  3 тёмная радужка
    "#4a7dff", //  4 радужка
    "#7fd8ff", //  5 светлая радужка
    "#5a6aa8", //  6 белок в тени
    "#b9c6f0", //  7 белок
    "#e9eeff", //  8 белок на свету
    "#ffffff", //  9 блик
    "#ff8fab", // 10 радужка у зрачка
    "#c98aa6", // 11 уголок
    "#8a5f7a", // 12 уголок в тени
    "#060b2c", // 13 кайма радужки
  ];

  const BAND = { crimson: "rgba(232, 50, 77, .18)", soft: "rgba(242, 167, 195, .16)", stage: "rgba(255, 143, 171, .25)", stageDark: "rgba(95, 225, 255, .2)" };


  function hash(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const norm = v => { const m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; };

  function AsciiEye(canvas, opts) {
    const o = Object.assign({ cell: 8, idle: true, fps: 30, churn: 7, palette: "soft" }, opts || {});
    let palName = PALETTES[o.palette] ? o.palette : "soft", PAL = PALETTES[palName];
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    let dpr = 1, cw = 0, ch = 0, cols = 0, rows = 0;
    let atlas = null, skinLv = null, skinPal = null, seed = null, rate = null;
    let cx = 0, cy = 0, A = 1;

    let yaw = 0, pitch = 0, tyaw = 0, tpitch = 0;
    let lastMove = -1e9, nextSaccade = 0;
    let nextBlink = 3 + Math.random() * 4, blinkT = -1;
    // пробуждение: глаз закрыт, пока не вызовут wake()
    let wakeT = o.sleep ? null : -10;
    // зрачок: текущее и целевое расширение
    let dilCur = 1, dilTarget = 1, dilHoldUntil = 0;
    // помехи
    let glitchUntil = 0, nextGlitch = 6 + Math.random() * 6;

    function buildAtlas() {
      atlas = document.createElement("canvas");
      atlas.width = GLYPHS.length * cw;
      atlas.height = PAL.length * ch;
      const a = atlas.getContext("2d");
      a.font = o.font ? `${o.font.weight || 600} ${Math.round(ch * (o.font.scale || .9))}px ${o.font.family}` : `600 ${Math.round(ch * 0.9)}px "JetBrains Mono", Consolas, "Courier New", monospace`;
      a.textBaseline = "middle";
      a.textAlign = "center";
      PAL.forEach((c, pi) => {
        a.fillStyle = c;
        for (let i = 0; i < GLYPHS.length; i++) a.fillText(GLYPHS[i], i * cw + cw / 2, pi * ch + ch / 2);
      });
    }

    const lidTop = (u, open) => -0.47 * Math.pow(Math.max(0, 1 - u * u), 0.85) * open - 0.04 * u;
    const lidBot = (u, open) => 0.36 * Math.pow(Math.max(0, 1 - u * u), 1.15) * open - 0.02 * u;

    function resize() {
      const r = canvas.getBoundingClientRect();
      const W = Math.max(1, r.width), H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const cell = o.cell * (W < 600 ? 0.8 : 1);
      cw = Math.max(4, Math.round(cell * dpr));
      ch = Math.max(6, Math.round(cell * 1.75 * dpr));
      cols = Math.ceil(canvas.width / cw);
      rows = Math.ceil(canvas.height / ch);
      cx = canvas.width / 2;
      cy = canvas.height * 0.5;
      A = Math.min(canvas.width * 0.46, canvas.height * 1.05);
      buildAtlas();

      const n = cols * rows;
      skinLv = new Int8Array(n); skinPal = new Uint8Array(n); seed = new Float32Array(n); rate = new Float32Array(n);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        const x = (i + 0.5) * cw, y = (j + 0.5) * ch;
        const u = (x - cx) / A, v = (y - cy) / A;
        seed[k] = hash(i * 1.37, j * 2.11);
        rate[k] = 0.4 + hash(i * 3.1, j * 0.7) * 1.6;
        const r2 = u * u / 1.6 + v * v / 0.55;
        const near = Math.exp(-r2 * 1.2);
        const fold = Math.abs(v - (lidTop(u, 1) * 1.45 - 0.06));
        const fold2 = Math.abs(v - (lidBot(u, 1) * 1.5 + 0.05));
        const fold3 = Math.abs(v - (lidTop(u, 1) * 1.9 - 0.14));
        const wr = Math.max(0, 1 - fold * 22) * (Math.abs(u) < 1.15 ? 1 : 0)
                 + Math.max(0, 1 - fold2 * 26) * 0.7 * (Math.abs(u) < 1.0 ? 1 : 0)
                 + Math.max(0, 1 - fold3 * 30) * 0.35 * (Math.abs(u) < 0.9 ? 1 : 0);
        const tex = noise(x / cw * 0.18, y / ch * 0.35) * 0.6 + noise(x / cw * 0.05, y / ch * 0.1) * 0.4;
        const b = tex * 0.38 * (0.3 + near) + wr * 0.45;
        let lv = Math.round(clamp(b, 0, 1) * 7);
        let p = b > 0.42 ? 4 : b > 0.28 ? 3 : b > 0.14 ? 2 : 1;
        if (seed[k] > 0.965 - near * 0.06 && near > 0.08) { lv = -1; p = seed[k] > 0.99 ? 8 : 7; }
        skinLv[k] = lv; skinPal[k] = p;
      }
    }

    function onMove(e) {
      const r = canvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) * dpr, my = (e.clientY - r.top) * dpr;
      tyaw = clamp((mx - cx) / (canvas.width * 0.5), -1.2, 1.2) * 0.62;
      tpitch = clamp((my - cy) / (canvas.height * 0.5), -1.2, 1.2) * 0.42;
      lastMove = performance.now() / 1000;
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchmove", e => { if (e.touches[0]) onMove(e.touches[0]); }, { passive: true });

    const L = norm([-0.45, -0.6, 0.66]);
    const H1 = norm([L[0], L[1], L[2] + 1]);
    const H2 = norm([0.55 + 0.0, -0.2, 1.6]);    // второй, «оконный» блик
    const LV_RIM = norm([0.7, 0.5, 0.3]);        // слабая алая подсветка снизу-справа

    // символ: группа яркости + перебор внутри группы во времени
    function glyph(lv, kk, t) {
      if (lv <= 0) return -1;
      if (lv > LV) lv = LV;
      const len = GLEN[lv];
      const tick = reduce ? 0 : Math.floor(t * o.churn * rate[kk] + seed[kk] * 97);
      return GSTART[lv] + Math.floor(hash(kk * 0.731, tick) * len);
    }

    function draw(t) {
      if (o.idle && !reduce && t - lastMove > 3 && t > nextSaccade) {
        tyaw = (Math.random() - 0.5) * 0.9; tpitch = (Math.random() - 0.5) * 0.5;
        nextSaccade = t + 1.2 + Math.random() * 2.5;
      }
      // микродрожание взгляда, как у живого глаза
      const tremor = reduce ? 0 : 0.006;
      const k = reduce ? 1 : 0.16;
      yaw += (tyaw - yaw) * k + (Math.random() - 0.5) * tremor;
      pitch += (tpitch - pitch) * k + (Math.random() - 0.5) * tremor;

      let open = 1;
      if (!reduce) {
        if (blinkT < 0 && t > nextBlink) blinkT = t;
        if (blinkT >= 0) {
          const p = (t - blinkT) / 0.24;
          if (p >= 1) { blinkT = -1; nextBlink = t + 3 + Math.random() * 5; }
          else open = 0.04 + 0.96 * Math.abs(Math.cos(p * Math.PI));
        }
      }
      // медленное, неровное открытие при пробуждении
      if (wakeT === null) open = 0.015;
      else {
        const w = (t - wakeT) / 2.2;
        if (w < 1) {
          const ease = w < 0.35 ? w / 0.35 * 0.25 : w < 0.5 ? 0.25 - (w - 0.35) / 0.15 * 0.15 : 0.1 + (w - 0.5) / 0.5 * 0.9;
          open = Math.min(open, Math.max(0.015, ease * ease * (3 - 2 * ease)));
        }
      }

      const gx = Math.sin(yaw) * Math.cos(pitch), gy = Math.sin(pitch), gz = Math.cos(yaw) * Math.cos(pitch);
      let e1x = gz, e1z = -gx; { const m = Math.hypot(e1x, e1z) || 1; e1x /= m; e1z /= m; }
      const e1y = 0;
      const e2x = gy * e1z - gz * e1y, e2y = gz * e1x - gx * e1z, e2z = gx * e1y - gy * e1x;

      // направления бликов: от взгляда со сдвигом вверх-влево (основной) и вниз-вправо (малый)
      const hd = (ox, oy) => { const m = Math.hypot(gx + ox, gy + oy, gz); return [(gx + ox) / m, (gy + oy) / m, gz / m]; };
      const [h1x, h1y, h1z] = hd(-0.13, -0.15);
      const [h2x, h2y, h2z] = hd(0.12, 0.1);
      const HL1 = Math.cos(0.055), HL2 = Math.cos(0.03);

      if (t > dilHoldUntil) dilTarget = 1;
      dilCur += (dilTarget - dilCur) * 0.12;
      const dil = dilCur * (1 + 0.07 * Math.sin(t * 0.6) + 0.04 * Math.sin(t * 1.9));
      const IRIS = 0.45, PUP = 0.17 * dil, R = 0.93;

      if (o.transparent) ctx.clearRect(0, 0, canvas.width, canvas.height);   // фон прозрачный: под глазом видно то, что лежит ниже
      else { ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      const flick = Math.floor(t * 5);

      for (let j = 0; j < rows; j++) {
        const y = (j + 0.5) * ch, v = (y - cy) / A;
        for (let i = 0; i < cols; i++) {
          const kk = j * cols + i;
          const x = (i + 0.5) * cw, u = (x - cx) / A;
          let lv = 0, p = 0, gi = -1;
          const lt = lidTop(u, open), lb = lidBot(u, open);

          if (Math.abs(u) < 1 && v > lt && v < lb) {
            const rr = u * u + v * v;
            const au = Math.abs(u);
            // тень от верхнего века и мягкая — от нижнего
            const ao = smooth(0, 0.2, v - lt) * (0.6 + 0.4 * smooth(0, 0.07, lb - v));
            if (rr >= R * R) {
              // слёзное мясцо в уголке
              const b = 0.35 + 0.3 * noise(i * 0.4, j * 0.4);
              lv = Math.round(b * 8 * ao); p = b > 0.5 ? 11 : 12;
            } else {
              const z = Math.sqrt(R * R - rr);
              const nx = u / R, ny = v / R, nz = z / R;
              const cosT = nx * gx + ny * gy + nz * gz;
              const th = Math.acos(clamp(cosT, -1, 1));
              const px = nx - gx * cosT, py = ny - gy * cosT, pz = nz - gz * cosT;
              const phi = Math.atan2(px * e2x + py * e2y + pz * e2z, px * e1x + py * e1y + pz * e1z);
              const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
              const rim = Math.max(0, nx * LV_RIM[0] + ny * LV_RIM[1] + nz * LV_RIM[2]);
              // блики привязаны к роговице: едут вместе с радужкой
              const s1 = nx * h1x + ny * h1y + nz * h1z;
              const s2 = nx * h2x + ny * h2y + nz * h2z;
              const cp = Math.cos(phi), sp = Math.sin(phi);

              if (th < PUP) {
                // зрачок: почти пусто, по краю едва заметная алая кайма
                const edge = smooth(PUP * 0.8, PUP, th);
                lv = edge > 0.5 ? 1 : 0; p = 13;
              } else if (th < IRIS) {
                const rad = (th - PUP) / (IRIS - PUP);
                const warp = noise(cp * 4 + 11, sp * 4 + 3) * 10;
                const fib = 0.5 + 0.5 * Math.sin(phi * 52 + warp + rad * 4);
                const fib2 = 0.5 + 0.5 * Math.sin(phi * 21 - warp * 0.6);
                const crypt = smooth(0.6, 0.78, noise(cp * 6 + rad * 5, sp * 6 + rad * 7)) * smooth(0.25, 0.4, rad) * (1 - smooth(0.75, 0.85, rad));
                const collar = Math.exp(-Math.pow((rad - 0.32 - 0.05 * Math.sin(phi * 9 + warp * 0.3)) / 0.06, 2));
                const limbus = smooth(0.8, 1, rad);
                const pedge = 1 - smooth(0, 0.08, rad);
                let b = (0.22 + 0.5 * fib + 0.18 * fib2) * (0.45 + 0.55 * diff + 0.25 * rim)
                      + collar * 0.35 - crypt * 0.45;
                b *= (1 - limbus * 0.75) * (1 - pedge * 0.6) * ao;
                b = clamp(b, 0, 1);
                lv = Math.round(b * LV);
                if (limbus > 0.6) p = 13;
                else if (rad < 0.36 && b > 0.45) p = 10;
                else p = b > 0.55 ? 5 : b > 0.3 ? 4 : 3;
              } else {
                // белок
                let b = (0.38 + 0.62 * diff + 0.12 * rim) * ao * (1 - 0.35 * smooth(0.55, 0.97, au));
                // крупные сосуды от уголков + тонкие капилляры
                const vn = noise(cp * 2.4 + 5, sp * 2.4 + th * 3);
                const big = Math.pow(Math.abs(Math.sin(phi * 5 + vn * 7 + th * 2)), 16) * smooth(IRIS + 0.25, 1.1, th);
                const fine = Math.pow(Math.abs(Math.sin(phi * 17 + noise(cp * 5, sp * 5 + th * 6) * 12)), 34) * smooth(IRIS + 0.45, 1.2, th);
                const breakup = noise(cp * 6 + th * 4, sp * 6) > 0.32 ? 1 : 0;
                const vein = (big * 1.3 + fine * 0.9) * breakup;
                lv = Math.round(clamp(b, 0, 1) * LV);
                p = b > 0.72 ? 8 : b > 0.42 ? 7 : 6;
                if (au > 0.72 && seed[kk] < 0.5 + (au - 0.72) * 2) p = b > 0.45 ? 11 : 12;
                if (vein > 0.55) { p = vein > 1 ? 5 : 4; lv = Math.max(3, lv - 3); }
                else if (vein > 0.3 && seed[kk] > 0.5) { p = 3; }
                // тёмная граница вокруг радужки
                if (th < IRIS + 0.035) { p = 13; lv = Math.max(2, lv - 4); }
              }
              if (s1 > HL1) { lv = LV; p = 9; }
              else if (s1 > HL1 - 0.0015) { lv = LV - 2; p = 8; }   // мягкий край блика
              else if (s2 > HL2) { lv = LV - 1; p = 9; }
            }
            // влажная кромка нижнего века
            if (lb - v < 0.022 && au < 0.85) { lv = 6; p = 11; }
            // тёмная кромка верхнего века
            if (v - lt < 0.03) { lv = 2; p = 1; }
            gi = glyph(lv, kk, t);
          } else {
            lv = skinLv[kk]; p = skinPal[kk];
            if (lv < 0) {
              const tick = reduce ? 0 : Math.floor(t * 2 * rate[kk] + seed[kk] * 31);
              gi = FSTART + Math.floor(hash(kk, tick) * FLECK.length);
              if (hash(kk, flick) > 0.97) p = 9;
            } else {
              if (Math.abs(u) < 1 && v > lt - 0.035 && v <= lt) { lv = 3; p = 1; }
              gi = glyph(lv, kk, t);
            }
          }
          if (gi >= 0) ctx.drawImage(atlas, gi * cw, p * ch, cw, ch, i * cw, j * ch, cw, ch);
        }
      }
    }

    // помехи: горизонтальные полосы съезжают, как на старом телевизоре
    function glitchPass(t) {
      if (reduce) return;
      if (wakeT !== null && t > nextGlitch) { glitchUntil = t + 0.12 + Math.random() * 0.18; nextGlitch = t + 7 + Math.random() * 9; }
      if (t > glitchUntil) return;
      const n = 3 + Math.floor(Math.random() * 5);
      for (let k = 0; k < n; k++) {
        const h = Math.max(ch, Math.floor(Math.random() * canvas.height * 0.08));
        const y = Math.floor(Math.random() * (canvas.height - h));
        const dx = Math.round((Math.random() - 0.5) * canvas.width * 0.08);
        ctx.drawImage(canvas, 0, y, canvas.width, h, dx, y, canvas.width, h);
      }
      // алая полоса развёртки
      ctx.fillStyle = BAND[palName];
      ctx.fillRect(0, Math.floor(Math.random() * canvas.height), canvas.width, ch);
    }

    let running = true, last = 0;
    const step = 1000 / o.fps;
    function loop(now) {
      if (!running) return;
      if (now - last >= step) { last = now; const t = now / 1000; draw(t); glitchPass(t); }
      requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => { resize(); draw(performance.now() / 1000); });
    ro.observe(canvas);
    resize();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildAtlas);
    requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", () => {
      running = !document.hidden;
      if (running) requestAnimationFrame(loop);
    });
    const now = () => performance.now() / 1000;
    return {
      resize,
      wake() { if (wakeT === null) { wakeT = now(); glitchUntil = wakeT + 2.4 + 0.25; } },
      blink() { if (blinkT < 0) blinkT = now(); },
      pupil(scale, hold) { dilTarget = scale; dilHoldUntil = now() + (hold || 0.6); },
      palette(name) { if (PALETTES[name]) { palName = name; PAL = PALETTES[name]; buildAtlas(); glitchUntil = now() + 0.3; } },
      glitch(dur) { glitchUntil = now() + (dur || 0.25); },
      lookAt(x, y) { onMove({ clientX: x, clientY: y }); },
    };
  }

  window.AsciiEye = AsciiEye;
})();
