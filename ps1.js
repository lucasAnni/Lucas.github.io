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
    const shell = ps1(0x1f6b45), gold = ps1(0xd4ad3a), goldDark = ps1(0x9a7a1c);   // зелёный корпус с золотом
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
    const bezel = box(1.9, 1.5, .04, ps1(0x0d1a12)); bezel.position.set(0, .12, .18); g.add(bezel);
    // экран без освещения и без дрожания вершин, вынесен над рамкой: так рамка его не пробивает
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: stex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    screen.position.set(0, .12, .235); g.add(screen);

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


  // ---------- значок Home Assistant ----------
  function ha(root, cam) {
    cam.position.set(0, 2.2, 7.2); cam.lookAt(0, 1.9, 0);
    const g = new THREE.Group(); g.position.y = 1.85; root.add(g);
    const house = new THREE.Shape();
    house.moveTo(-1.3, -1.25); house.lineTo(1.3, -1.25); house.lineTo(1.3, .35); house.lineTo(0, 1.55); house.lineTo(-1.3, .35); house.closePath();
    const hg = new THREE.ExtrudeGeometry(house, { depth: .3, bevelEnabled: false }); hg.translate(0, 0, -.15);
    g.add(new THREE.Mesh(hg, ps1(0x18bcf2)));
    const roofEdge = new THREE.Shape();
    roofEdge.moveTo(-1.42, .3); roofEdge.lineTo(0, 1.7); roofEdge.lineTo(1.42, .3); roofEdge.lineTo(1.3, .3); roofEdge.lineTo(0, 1.55); roofEdge.lineTo(-1.3, .3); roofEdge.closePath();
    const rg = new THREE.ExtrudeGeometry(roofEdge, { depth: .36, bevelEnabled: false }); rg.translate(0, 0, -.18);
    g.add(new THREE.Mesh(rg, ps1(0x0f8fc0)));
    // «схема» внутри: ствол, две ветки, три узла
    const lineMat = ps1(0xffffff), nodeMat = ps1(0xffffff, { emissive: 0x7fdcff, emissiveIntensity: .3 });
    const nodes = [];
    [1, -1].forEach(side => {
      const z = side * .17;
      const seg = (x1, y1, x2, y2) => {
        const len = Math.hypot(x2 - x1, y2 - y1);
        const b = box(.1, len, .05, lineMat); b.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
        b.rotation.z = Math.atan2(x1 - x2, y2 - y1); g.add(b);
      };
      seg(0, -1.25, 0, .35);
      seg(0, -.55, -.5, -.05);
      seg(0, -.15, .5, .35);
      [[0, .5], [-.62, .07], [.62, .47]].forEach(([x, y]) => {
        const n = new THREE.Mesh(new THREE.TorusGeometry(.13, .05, 4, 8), nodeMat); n.position.set(x, y, z); g.add(n); nodes.push(n);
      });
    });
    return t => {
      g.position.y = 1.85 + Math.sin(t * 1.5) * .1;
      g.rotation.z = Math.sin(t * .8) * .06;
      nodeMat.emissiveIntensity = .3 + .7 * Math.max(0, Math.sin(t * 2.4));
    };
  }

  // ---------- церквушка со свечками (Candles 3DS) ----------
  function ch(root, cam) {
    cam.position.set(0, 2.6, 7.6); cam.lookAt(0, 1.8, 0);
    const g = new THREE.Group(); g.position.y = .35; root.add(g);
    const wall = ps1(0xf1ede2), trim = ps1(0xc9c1ad), roof = ps1(0x2f6b4f), gold = ps1(0xe0b53a, { emissive: 0x6b4a00, emissiveIntensity: .35 }), dark = ps1(0x3a2a22);
    // основной объём и притвор
    const body = box(2.2, 1.6, 1.8, wall); body.position.y = .8; g.add(body);
    const porch = box(1.1, 1.1, .7, wall); porch.position.set(0, .55, 1.2); g.add(porch);
    const cornice = box(2.3, .1, 1.9, trim); cornice.position.y = 1.62; g.add(cornice);
    // двускатная крыша
    const rs = new THREE.Shape(); rs.moveTo(-1.25, 0); rs.lineTo(1.25, 0); rs.lineTo(0, .7); rs.closePath();
    const rgeo = new THREE.ExtrudeGeometry(rs, { depth: 2, bevelEnabled: false }); rgeo.translate(0, 1.67, -1);
    g.add(new THREE.Mesh(rgeo, roof));
    const ps = new THREE.Shape(); ps.moveTo(-.65, 0); ps.lineTo(.65, 0); ps.lineTo(0, .45); ps.closePath();
    const pgeo = new THREE.ExtrudeGeometry(ps, { depth: .8, bevelEnabled: false }); pgeo.translate(0, 1.1, .85);
    g.add(new THREE.Mesh(pgeo, roof));
    // дверь и окна
    const door = box(.4, .65, .05, dark); door.position.set(0, .33, 1.56); g.add(door);
    [-.65, .65].forEach(x => { const w = box(.22, .42, .05, ps1(0x241a3d, { emissive: 0xffb347, emissiveIntensity: .5 })); w.position.set(x, 1.0, .92); g.add(w); });
    // барабан и луковка
    const drum = cyl(.42, .42, .7, 8, wall); drum.position.y = 2.55; g.add(drum);
    const drumTop = cyl(.48, .48, .08, 8, trim); drumTop.position.y = 2.92; g.add(drumTop);
    const pts = [[0, 0], [.46, .05], [.58, .3], [.52, .58], [.3, .85], [.1, 1.05], [0, 1.15]].map(([x, y]) => new THREE.Vector2(x, y));
    const dome = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), gold); dome.position.y = 2.96; g.add(dome);
    // крест
    const cross = new THREE.Group(); cross.position.y = 4.1; g.add(cross);
    const cv = box(.06, .6, .06, gold); cross.add(cv);
    const ch1 = box(.36, .06, .06, gold); ch1.position.y = .1; cross.add(ch1);
    const ch2 = box(.2, .05, .05, gold); ch2.position.y = -.16; ch2.rotation.z = -.35; cross.add(ch2);
    // свечки перед входом: фитили мерцают
    const wax = ps1(0xf2d27a), flames = [];
    [[-.75, .45], [-.45, .75], [.5, .6], [.8, .35]].forEach(([x, h], i) => {
      const c = cyl(.06, .06, h, 6, wax); c.position.set(x, h / 2, 1.75 + (i % 2) * .2); g.add(c);
      const f = new THREE.Mesh(new THREE.OctahedronGeometry(.08, 0), new THREE.MeshBasicMaterial({ color: 0xffc23d }));
      f.position.set(x, h + .1, c.position.z); f.scale.y = 1.6; g.add(f); flames.push(f);
    });
    return t => {
      g.rotation.y = Math.sin(t * .5) * .5;
      flames.forEach((f, i) => { const k = .8 + .3 * Math.sin(t * 11 + i * 2.3) + .15 * Math.sin(t * 23 + i); f.scale.set(k, 1.6 * k, k); });
    };
  }

  // ---------- блестящая открытка «Доброе утро!» (Блестяшки 3DS) ----------
  function bl(root, cam) {
    cam.position.set(0, 2.1, 7.2); cam.lookAt(0, 1.9, 0);
    const g = new THREE.Group(); g.position.y = 1.95; root.add(g);
    // лицо открытки рисуется в канвас: розовое небо, роза, золотая надпись; блёстки мигают
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 96;
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const R = rnd(7), glit = Array.from({ length: 40 }, () => [R() * 128, R() * 96, R() * 6.28]);
    function paint(t) {
      const x = cv.getContext("2d");
      const sky = x.createLinearGradient(0, 0, 0, 96); sky.addColorStop(0, "#ffd1e3"); sky.addColorStop(1, "#ff7fb0"); x.fillStyle = sky; x.fillRect(0, 0, 128, 96);
      // роза: несколько лепестков-кругов и листья
      x.fillStyle = "#3f9c4a"; x.beginPath(); x.ellipse(46, 70, 14, 5, -.5, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(82, 72, 14, 5, .5, 0, 6.3); x.fill();
      [["#c2185b", 64, 56, 20], ["#e91e63", 56, 52, 13], ["#e91e63", 72, 52, 13], ["#f06292", 64, 46, 11], ["#ad1457", 64, 54, 6]].forEach(([c, cx, cy, r]) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); });
      // золотая надпись
      x.font = 'italic 900 17px "Fira Sans Extra Condensed", serif'; x.textAlign = "center";
      x.fillStyle = "#7a4a00"; x.fillText("Доброе утро!", 65, 23);
      x.fillStyle = "#ffd54a"; x.fillText("Доброе утро!", 64, 22);
      // блёстки
      glit.forEach(([gx, gy, ph]) => { const k = Math.sin(t * 5 + ph); if (k > .3) { x.fillStyle = k > .8 ? "#ffffff" : "#ffe9a8"; x.fillRect(gx | 0, gy | 0, k > .8 ? 2 : 1, k > .8 ? 2 : 1); } });
      tex.needsUpdate = true;
    }
    paint(0);
    const gold = ps1(0xe8b93a, { emissive: 0x6b4a00, emissiveIntensity: .4 });
    g.add(box(3.4, 2.6, .12, gold));   // золотая рамка
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.3), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    face.position.z = .075; g.add(face);
    const back = face.clone(); back.position.z = -.075; back.rotation.y = Math.PI; g.add(back);   // открытка с двух сторон, чтобы при повороте не было пустой изнанки
    // конверт улетает по кругу
    const env = new THREE.Group(); root.add(env);
    env.add(box(.9, .6, .05, ps1(0xfaf6ee)));
    const fs = new THREE.Shape(); fs.moveTo(-.45, .3); fs.lineTo(.45, .3); fs.lineTo(0, -.05); fs.closePath();
    const flap = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: .02, bevelEnabled: false }), ps1(0xe9e0cf)); flap.position.z = .03; env.add(flap);
    const seal = cyl(.08, .08, .03, 6, ps1(0xc62828)); seal.rotation.x = Math.PI / 2; seal.position.set(0, .03, .06); env.add(seal);
    // блёстки вокруг открытки
    const sparks = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.07, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xffd54a })); root.add(s); return s; });
    let lastPaint = -1;
    return t => {
      const f = Math.floor(t * 8); if (f !== lastPaint) { lastPaint = f; paint(t); }
      g.position.y = 1.95 + Math.sin(t * 1.3) * .08;
      g.rotation.y = Math.sin(t * .6) * .35; g.rotation.z = Math.sin(t * .9) * .03;
      const a = t * .9;
      env.position.set(Math.cos(a) * 2.4, 2.9 + Math.sin(a * 2) * .3, Math.sin(a) * 1.2 + .4);
      env.rotation.set(0, -a + Math.PI / 2, Math.sin(a * 3) * .2);
      sparks.forEach((s, i) => {
        const b = t * .5 + i * .63;
        s.position.set(Math.cos(b) * (1.9 + (i % 3) * .2), 1.95 + Math.sin(b * 1.7 + i) * 1.3, Math.sin(b) * .8 + .5);
        const k = .5 + .5 * Math.sin(t * 6 + i * 1.7); s.scale.setScalar(.4 + k); s.rotation.y = t * 3;
      });
    };
  }

  // ---------- коробки игр ----------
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

  const MODELS = { gw, tg, ha, ch, bl, cp: jewel(drawCP, "#f5e94a", "cyberpunk.webp"), wi: jewel(drawWI, "#d0574f", "witcher.jpg") };

  const THEMES = {
    soft:    { bg: 0x100e1a, rim: 0xb9a8f0, floor: 0x1c1830, ring: 0x4a4170 },
    crimson: { bg: 0x070304, rim: 0xe8324d, floor: 0x1a0d10, ring: 0x5a1420 },
    stage:   { bg: 0xdfe5ff, rim: 0xff8fab, floor: 0xc3cdfa, ring: 0x4a63e7 },
    stageDark: { bg: 0x0b1240, rim: 0x5fe1ff, floor: 0x16205a, ring: 0x5fe1ff },
  };
  let currentTheme = THEMES[document.documentElement.dataset.palette] ? document.documentElement.dataset.palette : "soft";

  function viewer(canvas, build) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch (e) { return null; }
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    const T = THEMES[currentTheme];
    const bg = T.bg;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 9, 18);
    const cam = new THREE.PerspectiveCamera(36, 4 / 3, .1, 60);
    scene.add(new THREE.HemisphereLight(0xfff0e0, 0x1a1018, .75));
    const key = new THREE.DirectionalLight(0xffffff, .75); key.position.set(4, 6, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(T.rim, .45); rim.position.set(-5, 2, -4); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 10), ps1(T.floor)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.35, 10), ps1(T.ring)); ring.rotation.x = -Math.PI / 2; ring.position.y = .005; scene.add(ring);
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
    return { canvas, renderer, scene, cam, root, tick, rim, floor, ring };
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

  window.PS1Theme = name => {
    if (!THEMES[name]) return;
    currentTheme = name;
    const T = THEMES[name];
    views.forEach(v => {
      v.scene.background.setHex(T.bg); v.scene.fog.color.setHex(T.bg);
      v.rim.color.setHex(T.rim); v.floor.material.color.setHex(T.floor); v.ring.material.color.setHex(T.ring);
    });
  };
})();
