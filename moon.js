/* ASCII-сцена для раздела игр: огромная Земля над Луной, двое сидят на краю и смотрят на неё.
   Всё считается на лету: облака плывут, Земля медленно вращается, звёзды мерцают, символы перебираются. */
(function () {
  "use strict";
  const RAMP = " .,:;-~=+*o%#&@";
  const STARS = ".·*+";

  // шум для материков и облаков
  function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }

  const PAL = {
    soft:    { figA: [242, 167, 195], figB: [159, 227, 208] },
    crimson: { figA: [232, 50, 77],   figB: [80, 220, 255] },
    stage:   { figA: [255, 255, 255], figB: [255, 143, 171], bg: "#0a1f8f", tint: [.7, .85, 1.2] },   // синяя гамма
    stageDark: { figA: [255, 255, 255], figB: [255, 143, 171], bg: "#060c33", tint: [.6, .75, 1.15] },
  };

  window.AsciiMoon = function (canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pal = PAL[opts.palette] || PAL.soft;
    let W = 0, H = 0, cw = 8, ch = 14, cols = 0, rows = 0, dpr = 1;
    let active = false, last = 0, mx = 0, my = 0, px = 0, py = 0;
    const FPS = opts.fps || 15;

    // своя ASCII-картинка (art/games.txt), если она лежит рядом. Иначе рисуется сцена ниже
    let art = null;
    if (opts.art) fetch(opts.art, { cache: "no-cache" }).then(r => r.ok ? r.text() : null).then(txt => {
      if (!txt || !txt.trim()) return;
      const lines = txt.replace(/\r/g, "").replace(/\t/g, "    ").split("\n");
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      art = { lines, w: Math.max(...lines.map(l => l.length)), h: lines.length };
      if (active) resize();
    }).catch(() => {});
    const DENS = " .'`^\",:;Il!i><~+_-?][}{1)(|\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cw = W < 700 ? 6 : 8; ch = Math.round(cw * 1.75);
      if (art) {   // картинка целиком закрывает экран, как background-size: cover
        const k = Math.max(W / (art.w * .58), H / art.h);
        ch = k; cw = k * .58;
      }
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
      ctx.font = `600 ${Math.max(4, Math.round(ch * .9))}px "IBM Plex Mono", Consolas, monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
    }
    addEventListener("resize", () => { if (active) resize(); });
    addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

    // фигура со спины, сидит: голова, плечи, спина. Возвращает 0 — снаружи, иначе «освещённость» края
    // a: капюшон с острым верхом; b: короткие волосы и пучок
    function figure(x, y, kind) {
      // x, y в долях роста фигуры, y=0 — макушка, y=1 — земля
      const hx = Math.abs(x);
      let inside = false, top = 0;
      // голова
      const hy = kind === "a" ? .2 : .19, hr = kind === "a" ? .15 : .13;
      if (hx * hx + (y - hy) * (y - hy) < hr * hr) { inside = true; top = .1; }
      if (kind === "a" && y > -.02 && y < .2 && hx < (y + .02) * .75) { inside = true; top = .05; }   // остриё капюшона
      if (kind === "b" && (x - .02) * (x - .02) + (y - .06) * (y - .06) < .05 * .05) { inside = true; top = .03; } // пучок
      // плечи и спина: трапеция, шире к низу
      if (y > .3 && y < 1) {
        const half = .22 + (y - .3) * .18 + (y < .42 ? (y - .42) * .9 : 0);
        if (hx < half) inside = true;
      }
      // руки, упёртые в землю по бокам
      if (y > .55 && y < 1 && hx > .26 && hx < .26 + .1 + (y - .55) * .25) inside = true;
      if (!inside) return 0;
      // край, на который падает свет Земли (сверху): чем ближе к верхнему контуру, тем ярче
      return 1 + (y < .45 ? (.45 - y) * 1.6 : 0);
    }

    function frame(now) {
      requestAnimationFrame(frame);
      if (!active) return;
      if (now - last < 1000 / FPS) return;
      last = now;
      const t = reduce ? 10 : now / 1000;
      px += (mx - px) * .05; py += (my - py) * .05;

      ctx.fillStyle = pal.bg || "#05040a"; ctx.fillRect(0, 0, W, H);
      if (art) { drawArt(t); return; }
      const R = Math.min(W * .4, H * .5);
      const ex = W * .5 - px * 30, ey = H * .4 - py * 18;
      const horizon = H * .78;
      const L = [-.45, -.55, .7]; { const l = Math.hypot(...L); L[0] /= l; L[1] /= l; L[2] /= l; }
      const figH = Math.min(H * .24, 240), figW = figH;
      const figs = [{ x: W * .5 - figH * .5, k: "a", c: pal.figA }, { x: W * .5 + figH * .5, k: "b", c: pal.figB }];
      const buckets = new Map();
      const tn = pal.tint;
      const put = (i, j, g, r, gg, b) => {
        if (tn) { r = Math.min(255, r * tn[0]); gg = Math.min(255, gg * tn[1]); b = Math.min(255, b * tn[2]); }
        const key = ((r >> 3) << 10) | ((gg >> 3) << 5) | (b >> 3);
        let arr = buckets.get(key); if (!arr) buckets.set(key, arr = []);
        arr.push(i, j, g);
      };
      const glyph = (v, i, j) => {
        const k = Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))));
        if (k <= 0) return "";
        // перебор символов: соседние по плотности знаки меняются местами
        const jitter = hash(i + Math.floor(t * 3), j) > .82 ? (hash(i, j + Math.floor(t * 5)) > .5 ? 1 : -1) : 0;
        return RAMP[Math.max(1, Math.min(RAMP.length - 1, k + jitter))];
      };

      for (let j = 0; j < rows; j++) {
        const y = j * ch + ch / 2;
        for (let i = 0; i < cols; i++) {
          const x = i * cw + cw / 2;

          // фигуры поверх всего
          let drawn = false;
          for (const f of figs) {
            const fx = (x - f.x) / figW, fy = (y - (horizon - figH * .92)) / figH;
            if (fx < -.5 || fx > .5 || fy < -.1 || fy > 1.02) continue;
            const e = figure(fx, fy, f.k);
            if (e) {
              const v = Math.min(1, .45 + (e - 1) * .9);
              const g = glyph(.35 + v * .5, i, j);
              const m = .35 + v * .65;
              put(i, j, g || "#", f.c[0] * m | 0, f.c[1] * m | 0, f.c[2] * m | 0);
              drawn = true;
            }
          }
          if (drawn) continue;

          if (y > horizon) {
            // лунная поверхность: светлее у горизонта, кратеры сплюснуты перспективой
            const d = (y - horizon) / (H - horizon);
            const gx = x / W * 9, gy = (y - horizon) / (H - horizon + 1);
            let v = .75 - d * .35 + (fbm(gx * 2, gy * 6 + 3) - .5) * .5;
            const cr = vnoise(gx * 1.3 + 7, gy * 4.5);
            if (cr > .72) v -= (cr - .72) * 2.2; else if (cr > .64) v += (cr - .64) * 2;
            const glowK = Math.max(0, 1 - d * 2.5) * .25;   // отсвет Земли у горизонта
            v = Math.max(.08, Math.min(1, v));
            const g = glyph(v, i, j); if (!g) continue;
            const s = 120 + v * 120;
            put(i, j, g, s * (1 - glowK * .3) | 0, s * (1 - glowK * .1) | 0, Math.min(255, s * (1 + glowK)) | 0);
            continue;
          }

          const dx = (x - ex) / R, dy = (y - ey) / R, r2 = dx * dx + dy * dy;
          if (r2 < 1) {
            const nz = Math.sqrt(1 - r2);
            const lit = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
            const lon = Math.atan2(dx, nz) + t * .015, lat = Math.asin(-dy);
            const land = fbm(lon * 2.2 + 11, lat * 2.6) > .55;
            const cloud = fbm(lon * 4 + t * .02 + 40, lat * 7) ;
            let r, g, b, v;
            if (cloud > .56) { v = lit * (.75 + (cloud - .56) * 1.5); r = 236; g = 238; b = 248; }
            else if (land) { v = lit * .7; r = 200; g = 178; b = 130; }
            else { v = lit * .55; r = 46; g = 98; b = 176; }
            const rim = Math.pow(1 - nz, 3);                      // атмосфера по краю
            v = Math.min(1, v + rim * .6);
            r = r + (120 - r) * rim; g = g + (200 - g) * rim; b = b + (255 - b) * rim;
            const gl = glyph(v, i, j); if (!gl) continue;
            const m = .35 + v * .75;
            put(i, j, gl, Math.min(255, r * m) | 0, Math.min(255, g * m) | 0, Math.min(255, b * m) | 0);
            continue;
          }
          if (r2 < 1.09) {   // ореол
            const k = 1 - (Math.sqrt(r2) - 1) / .044;
            if (hash(i, j + Math.floor(t * 4)) < k * .75) put(i, j, k > .6 ? ":" : ".", 90, 170, 255);
            continue;
          }
          // звёзды
          const s = hash(i * 1.7, j * 3.1);
          if (s > .985) {
            const tw = .5 + .5 * Math.sin(t * (1 + s * 4) + i);
            if (tw > .25) { const c = 140 + tw * 110 | 0; put(i, j, STARS[(s * 997 | 0) % STARS.length], c, c, Math.min(255, c + 20)); }
          }
        }
      }
      buckets.forEach((arr, key) => {
        ctx.fillStyle = `rgb(${(key >> 10) << 3},${((key >> 5) & 31) << 3},${(key & 31) << 3})`;
        for (let k = 0; k < arr.length; k += 3) ctx.fillText(arr[k + 2], arr[k] * cw + cw / 2, arr[k + 1] * ch + ch / 2);
      });
    }
    function drawArt(t) {
      const ox = (W - art.w * cw) / 2 - px * 14, oy = (H - art.h * ch) / 2 - py * 10;
      const buckets = new Map();
      for (let j = 0; j < art.h; j++) {
        const line = art.lines[j];
        for (let i = 0; i < line.length; i++) {
          let c = line[i]; if (c === " ") continue;
          const d = Math.max(0, DENS.indexOf(c)) / (DENS.length - 1);
          // лёгкое мерцание символов
          if (!reduce && hash(i + Math.floor(t * 3), j) > .9) { const n = DENS.indexOf(c) + (hash(i, j + Math.floor(t * 5)) > .5 ? 1 : -1); if (n > 0 && n < DENS.length) c = DENS[n]; }
          const m = .45 + d * .55;
          const key = ((m * 31) | 0);
          let arr = buckets.get(key); if (!arr) buckets.set(key, arr = []);
          arr.push(ox + i * cw + cw / 2, oy + j * ch + ch / 2, c);
        }
      }
      buckets.forEach((arr, key) => {
        const m = key / 31;
        ctx.fillStyle = `rgb(${200 * m + 40 | 0},${210 * m + 40 | 0},${235 * m + 20 | 0})`;
        for (let k = 0; k < arr.length; k += 3) ctx.fillText(arr[k + 2], arr[k], arr[k + 1]);
      });
    }
    requestAnimationFrame(frame);

    return {
      resize,
      active(on) { if (on && !active) resize(); active = !!on; if (!on) ctx.clearRect(0, 0, canvas.width, canvas.height); },
      palette(name) { if (PAL[name]) pal = PAL[name]; },
    };
  };
})();
