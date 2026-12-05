/* Низкополигональные модели в стиле PS1: освещение по вершинам, дрожание вершин, низкое разрешение.
   Каждый <canvas class="ps1" data-model="..."> получает свою сцену. */
(function () {
  "use strict";
  const canvases = [...document.querySelectorAll("canvas.ps1")];
  const fail = () => canvases.forEach(c => {
    const d = document.createElement("div"); d.className = "nogl";
    d.textContent = "3D не запустилось в этом браузере";
    c.replaceWith(d);
  });
  if (typeof THREE === "undefined") { fail(); return; }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SNAP = { value: 70 };   // сетка прилипания вершин
  const PIXEL = 3;              // во сколько раз рендер грубее экрана

  function ps1(color, extra) {
    const m = new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
    m.onBeforeCompile = s => {
      s.uniforms.uSnap = SNAP;
      s.vertexShader = "uniform float uSnap;\n" + s.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vec4 sp = gl_Position; sp.xyz /= sp.w;
         sp.xy = floor(sp.xy * uSnap + 0.5) / uSnap;
         sp.xyz *= sp.w; gl_Position = sp;`);
    };
    return m;
  }
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const cyl = (rt, rb, h, seg, mat) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);

  // ---------- Game & Watch с дашбордом умного дома ----------
  function gw(root, cam) {
    cam.position.set(0, 2.3, 7.4); cam.lookAt(0, 1.9, 0);
    const g = new THREE.Group(); g.position.y = 1.95; root.add(g);
    const shell = ps1(0x1b1b1f), gold = ps1(0xc9a227), goldDark = ps1(0x8a6d17);
    g.add(box(3.6, 2.3, .34, shell));
    // золотая окантовка по краю
    [[0, 1.13, 3.6, .06], [0, -1.13, 3.6, .06]].forEach(([x, y, w, h]) => { const b = box(w, h, .36, gold); b.position.set(x, y, 0); g.add(b); });
    [[-1.78], [1.78]].forEach(([x]) => { const b = box(.06, 2.3, .36, gold); b.position.set(x, 0, 0); g.add(b); });

    // экран: дашборд, перерисовывается каждую секунду
    const sc = document.createElement("canvas"); sc.width = 160; sc.height = 120;
    const stex = new THREE.CanvasTexture(sc);
    stex.magFilter = THREE.NearestFilter; stex.minFilter = THREE.NearestFilter; stex.generateMipmaps = false;
    let lastSec = -1;
    function paintScreen(t) {
      const x = sc.getContext("2d"), W = sc.width, H = sc.height;
      x.fillStyle = "#0b1410"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#c9a227"; x.fillRect(0, 0, W, 14);
      x.fillStyle = "#0b1410"; x.font = '700 10px "JetBrains Mono", monospace'; x.fillText("HOME", 4, 11);
      const d = new Date(); const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
      x.fillText(hh + (d.getSeconds() % 2 ? ":" : " ") + mm, W - 34, 11);
      const tile = (tx, ty, label, val, col) => {
        x.fillStyle = "#13241c"; x.fillRect(tx, ty, 74, 32);
        x.fillStyle = "#6f8f7f"; x.font = '600 8px "JetBrains Mono", monospace'; x.fillText(label, tx + 4, ty + 10);
        x.fillStyle = col; x.font = '700 13px "JetBrains Mono", monospace'; x.fillText(val, tx + 4, ty + 26);
      };
      const temp = (22.4 + Math.sin(t * .05) * .3).toFixed(1);
      tile(4, 18, "TEMP", temp + "°", "#f3e7b0");
      tile(82, 18, "LIGHT", (Math.floor(t / 6) % 2) ? "ON" : "OFF", (Math.floor(t / 6) % 2) ? "#ffd54a" : "#6f8f7f");
      tile(4, 54, "HUMID", "41%", "#8fd3ff");
      tile(82, 54, "PRINT", (Math.floor(t * 2) % 100) + "%", "#e8324d");
      // мини-график
      x.strokeStyle = "#4fd18b"; x.lineWidth = 1; x.beginPath();
      for (let i = 0; i < 38; i++) { const px = 4 + i * 4, py = 106 - (Math.sin(i * .5 + t * .4) * 6 + Math.sin(i * 1.3) * 3 + 6); i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
      stex.needsUpdate = true;
    }
    paintScreen(0);
    const bezel = box(1.9, 1.5, .04, ps1(0x0d0d10)); bezel.position.set(0, .12, .18); g.add(bezel);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), ps1(0xffffff, { map: stex, emissive: 0x222222 }));
    screen.position.set(0, .12, .205); g.add(screen);

    // крестовина
    const dp = new THREE.Group(); dp.position.set(-1.3, -.15, .19); g.add(dp);
    dp.add(box(.5, .15, .08, ps1(0x2a2a2f))); dp.add(box(.15, .5, .08, ps1(0x2a2a2f)));
    // кнопки A и B
    [[1.12, -.28], [1.45, .02]].forEach(([bx, by]) => { const b = cyl(.15, .15, .1, 8, goldDark); b.rotation.x = Math.PI / 2; b.position.set(bx, by, .2); g.add(b); });
    // маленькие кнопки сверху справа
    [[1.3, .75], [1.3, .55]].forEach(([bx, by]) => { const b = box(.3, .08, .06, ps1(0x3a3a40)); b.position.set(bx, by, .19); g.add(b); });
    // динамик
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const h = box(.04, .04, .02, ps1(0x050506)); h.position.set(-1.45 + i * .1, .75 - j * .1, .18); g.add(h); }
    // светодиод Wi-Fi от NodeMCU
    const ledMat = ps1(0x0a2010, { emissive: 0x2bff7a, emissiveIntensity: 1 });
    const led = box(.06, .06, .04, ledMat); led.position.set(-1.0, .8, .19); g.add(led);

    return t => {
      const s = Math.floor(t);
      if (s !== lastSec) { lastSec = s; paintScreen(t); }
      ledMat.emissiveIntensity = (Math.sin(t * 9) > .3) ? 1 : .15;
      g.position.y = 1.95 + Math.sin(t * 1.3) * .08;
      g.rotation.x = -.1 + Math.sin(t * .7) * .05;
    };
  }

  // ---------- значок Telegram ----------
  function tg(root, cam) {
    cam.position.set(0, 2.2, 7.2); cam.lookAt(0, 1.9, 0);
    const g = new THREE.Group(); g.position.y = 1.95; root.add(g);
    const disc = cyl(1.5, 1.5, .26, 14, ps1(0x2aa3e0)); disc.rotation.x = Math.PI / 2; g.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, .07, 4, 14), ps1(0x1a7fb3)); g.add(rim);
    // бумажный самолётик
    const s = new THREE.Shape();
    s.moveTo(-0.88, 0.02); s.lineTo(0.72, 0.64); s.lineTo(0.42, -0.62); s.lineTo(0.02, -0.26); s.lineTo(-0.12, -0.58); s.lineTo(-0.2, -0.16); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false });
    const white = ps1(0xf6f8fb), fold = ps1(0xc9dbe8);
    const f = new THREE.Shape(); f.moveTo(-0.2, -0.16); f.lineTo(0.02, -0.26); f.lineTo(-0.12, -0.58); f.closePath();
    const fgeo = new THREE.ExtrudeGeometry(f, { depth: .14, bevelEnabled: false });
    [1, -1].forEach(side => {
      const pg = new THREE.Group();
      const p = new THREE.Mesh(geo, white); pg.add(p);
      const fp = new THREE.Mesh(fgeo, fold); fp.position.z = .005; pg.add(fp);
      pg.position.set(-.05, .02, side > 0 ? .12 : -.12);
      if (side < 0) { pg.rotation.y = Math.PI; pg.position.z = -.12; }
      g.add(pg);
    });
    // «сообщения» вокруг
    const dots = [0, 1, 2].map(i => { const d = box(.22, .22, .22, ps1(0xbfe6fa, { emissive: 0x2aa3e0, emissiveIntensity: .4 })); g.add(d); return d; });
    return t => {
      g.position.y = 1.95 + Math.sin(t * 1.6) * .12;
      g.rotation.z = Math.sin(t * .9) * .08;
      dots.forEach((d, i) => {
        const a = t * 1.2 + i * 2.09;
        d.position.set(Math.cos(a) * 2.1, Math.sin(a * 1.3) * .5, Math.sin(a) * 2.1);
        d.rotation.set(t * 2 + i, t * 1.5, 0);
      });
    };
  }

  // ---------- Яндекс Станция Лайт ----------
  function alice(root, cam) {
    cam.position.set(0, 3.0, 7.6); cam.lookAt(0, 1.0, 0);
    const g = new THREE.Group(); root.add(g);
    const body = cyl(1.35, 1.45, 1.7, 10, ps1(0x7a4fd8)); body.position.y = .95; g.add(body);
    for (let i = 0; i < 3; i++) { const b = cyl(1.37 + i * .02, 1.39 + i * .02, .06, 10, ps1(0x6a42c2)); b.position.y = .45 + i * .5; g.add(b); }
    const bottom = cyl(1.3, 1.25, .12, 10, ps1(0x17161c)); bottom.position.y = .06; g.add(bottom);
    const cap = cyl(1.33, 1.35, .14, 10, ps1(0x1b1a22)); cap.position.y = 1.87; g.add(cap);
    const ringMat = ps1(0x221840, { emissive: 0x9b6bff, emissiveIntensity: 1 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.72, .09, 4, 12), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 1.95; g.add(ring);
    [[0, .35], [.35, 0], [0, -.35], [-.35, 0]].forEach(([x, z]) => { const b = box(.16, .05, .16, ps1(0x3a3946)); b.position.set(x, 1.96, z); g.add(b); });
    const waves = [0, 1, 2].map(() => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(1.7, .03, 3, 14), ps1(0x000000, { emissive: 0x7aa8ff, transparent: true, opacity: .6 }));
      w.rotation.x = Math.PI / 2; w.position.y = 1.95; g.add(w); return w;
    });
    const c1 = new THREE.Color(0x9b6bff), c2 = new THREE.Color(0x4fb7ff);
    return t => {
      ringMat.emissive.copy(c1).lerp(c2, .5 + .5 * Math.sin(t * 2.2));
      ringMat.emissiveIntensity = .7 + .5 * Math.abs(Math.sin(t * 5));
      waves.forEach((w, i) => {
        const p = (t * .45 + i / 3) % 1;
        w.scale.setScalar(.6 + p * 1.1); w.position.y = 1.95 + p * .4; w.material.opacity = (1 - p) * .55;
      });
      g.position.y = Math.sin(t * 1.4) * .06;
    };
  }

  // ---------- обложки (оригинальные фан-рисунки, без логотипов) ----------
  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function coverTexture(draw) {
    const c = document.createElement("canvas"); c.width = 192; c.height = 168;
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const paint = () => { draw(c.getContext("2d"), c.width, c.height); tex.needsUpdate = true; };
    paint();
    if (document.fonts && document.fonts.load) document.fonts.load('900 20px "Unbounded"').then(paint, () => {});
    return tex;
  }
  const FONT = (w, px) => `${w} ${px}px "Unbounded", "Arial Black", sans-serif`;

  function drawCP(x, W, H) {
    const r = rnd(2077);
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1b0d33"); sky.addColorStop(.6, "#3a0f3a"); sky.addColorStop(1, "#0b0610");
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    // солнце-диск в дымке
    x.fillStyle = "rgba(255, 70, 120, .35)"; x.beginPath(); x.arc(W * .66, H * .52, 34, 0, Math.PI * 2); x.fill();
    // небоскрёбы с окнами
    for (let i = 0; i < 26; i++) {
      const bw = 8 + r() * 18, bx = r() * W, bh = 40 + r() * 90, by = H - bh;
      x.fillStyle = i % 3 ? "#0c0a14" : "#141022"; x.fillRect(bx, by, bw, bh);
      for (let wy = by + 4; wy < H - 4; wy += 5) for (let wx = bx + 2; wx < bx + bw - 2; wx += 4)
        if (r() > .72) { x.fillStyle = r() > .5 ? "#f5e94a" : "#43e6ff"; x.fillRect(wx, wy, 2, 2); }
    }
    // неоновые полосы
    x.fillStyle = "#43e6ff"; x.fillRect(0, H * .72, W, 1);
    x.fillStyle = "#ff3d81"; x.fillRect(0, H * .78, W, 1);
    // чёрная полоса слева, как у PAL-обложек
    x.fillStyle = "#000"; x.fillRect(0, 0, 20, H);
    x.save(); x.translate(13, H - 8); x.rotate(-Math.PI / 2);
    x.fillStyle = "#f5e94a"; x.font = '600 9px "JetBrains Mono", monospace'; x.fillText("FAN EDITION · DISC 1", 0, 0); x.restore();
    // название
    x.fillStyle = "#f5e94a"; x.font = FONT(900, 19); x.fillText("CYBERPUNK", 28, 30);
    x.fillStyle = "#43e6ff"; x.font = FONT(900, 26); x.fillText("2077", 28, 58);
    x.fillStyle = "#ff3d81"; x.fillRect(28, 64, 70, 3);
  }
  function drawWI(x, W, H) {
    const r = rnd(1503);
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#2d2a33"); sky.addColorStop(.55, "#4a2222"); sky.addColorStop(1, "#120c0c");
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    x.fillStyle = "#e9e1d4"; x.beginPath(); x.arc(W * .72, H * .3, 18, 0, Math.PI * 2); x.fill();
    // горы
    const ridge = (base, amp, col) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= 12; i++) x.lineTo(i * W / 12, base - r() * amp);
      x.lineTo(W, H); x.closePath(); x.fill();
    };
    ridge(H * .62, 40, "#3a2a2e"); ridge(H * .74, 30, "#24181b"); ridge(H * .86, 18, "#120c0e");
    // красный туман
    x.fillStyle = "rgba(190, 40, 40, .25)"; x.fillRect(0, H * .66, W, 18);
    // голые деревья
    x.strokeStyle = "#0b0708"; x.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const tx = 30 + r() * (W - 40), ty = H * .9; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + r() * 4 - 2, ty - 26 - r() * 14); x.stroke(); }
    x.fillStyle = "#000"; x.fillRect(0, 0, 20, H);
    x.save(); x.translate(13, H - 8); x.rotate(-Math.PI / 2);
    x.fillStyle = "#d0574f"; x.font = '600 9px "JetBrains Mono", monospace'; x.fillText("FAN EDITION · DISC 1", 0, 0); x.restore();
    x.fillStyle = "#eee7dc"; x.font = FONT(900, 17); x.fillText("ВЕДЬМАК 3", 28, 30);
    x.fillStyle = "#d0574f"; x.font = FONT(800, 11); x.fillText("ДИКАЯ ОХОТА", 28, 48);
  }
  function drawBack(accent) {
    return (x, W, H) => {
      const r = rnd(42);
      x.fillStyle = "#121014"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#000"; x.fillRect(W - 20, 0, 20, H);
      x.fillStyle = accent; x.fillRect(12, 12, 90, 6);
      for (let i = 0; i < 9; i++) { x.fillStyle = "#5b5560"; x.fillRect(12, 28 + i * 9, 60 + r() * 90, 3); }
      x.fillStyle = "#2a2630"; x.fillRect(12, 116, 64, 40); x.fillRect(84, 116, 64, 40);
      x.fillStyle = "#e8e4dc"; for (let i = 0; i < 26; i++) x.fillRect(110 + i * 2, 20, r() > .5 ? 1 : 2, 22);
    };
  }

  function jewel(drawFront, accent, coverFile) {
    return (root, cam) => {
      cam.position.set(0, 2.0, 7.4); cam.lookAt(0, 1.75, 0);
      const g = new THREE.Group(); g.position.y = 1.8; root.add(g);
      const front = ps1(0xffffff, { map: coverTexture(drawFront) });
      // своя обложка: если рядом лежит файл covers/<имя>, берём её вместо нарисованной
      if (coverFile) {
        new THREE.TextureLoader().load("covers/" + coverFile, tex => {
          tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
          const img = tex.image, aspect = img.height / img.width;
          // уменьшаем до PS1-разрешения, чтобы обложка выглядела пиксельно
          const c = document.createElement("canvas"); c.width = 160; c.height = Math.round(160 * aspect);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const small = new THREE.CanvasTexture(c);
          small.magFilter = THREE.NearestFilter; small.minFilter = THREE.NearestFilter; small.generateMipmaps = false;
          front.map = small; front.needsUpdate = true;
          // коробка вытягивается под пропорции обложки, чтобы картинка не сплющилась
          const hNew = 2.84 * aspect, fit = Math.min(1, 3.1 / hNew);
          g.scale.set(fit, fit * hNew / 2.5, fit);
        }, undefined, () => {});
      }
      const back = ps1(0xffffff, { map: coverTexture(drawBack(accent)) });
      const side = ps1(0x9aa2ab, { transparent: true, opacity: .85 });
      const spine = ps1(0x0a0a0c);
      const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.84, 2.5, .22), [side, spine, side, side, front, back]);
      g.add(caseMesh);
      // петли футляра
      [-1, 1].forEach(s => { const h = box(.08, .5, .26, ps1(0x6b7178)); h.position.set(-1.42, s * .8, 0); g.add(h); });
      return t => {
        g.rotation.x = -.12 + Math.sin(t * .8) * .06;
        g.position.y = 1.8 + Math.sin(t * 1.3) * .08;
      };
    };
  }

  const MODELS = { gw, tg, alice, cp: jewel(drawCP, "#f5e94a", "cyberpunk.webp"), wi: jewel(drawWI, "#d0574f", "witcher.jpg") };

  function viewer(canvas, build) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch (e) { return null; }
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    const bg = 0x070304;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 9, 18);
    const cam = new THREE.PerspectiveCamera(36, 4 / 3, .1, 60);
    scene.add(new THREE.HemisphereLight(0xfff0e0, 0x1a1018, .75));
    const key = new THREE.DirectionalLight(0xffffff, .75); key.position.set(4, 6, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe8324d, .45); rim.position.set(-5, 2, -4); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 10), ps1(0x1a0d10)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.35, 10), ps1(0x5a1420)); ring.rotation.x = -Math.PI / 2; ring.position.y = .005; scene.add(ring);
    const root = new THREE.Group(); scene.add(root);
    const tick = build(root, cam);
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(Math.max(1, Math.round(w / PIXEL)), Math.max(1, Math.round(h / PIXEL)), false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    resize();
    return { canvas, renderer, scene, cam, root, tick };
  }

  const views = canvases.map(c => MODELS[c.dataset.model] && viewer(c, MODELS[c.dataset.model])).filter(Boolean);
  if (!views.length) { fail(); return; }

  const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000;
    views.forEach((v, i) => {
      if (v.canvas.offsetParent === null || !v.canvas.clientWidth) return;   // раздел скрыт
      v.root.rotation.y = reduce ? .6 : t * .5 + i * 1.3;
      v.tick(reduce ? 4 : t);
      v.renderer.render(v.scene, v.cam);
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
