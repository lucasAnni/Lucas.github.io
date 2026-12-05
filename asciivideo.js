/* Предупреждение о спойлерах с бегущей по краю строкой и ASCII-плеер.
   Видео не конвертируется заранее: каждый кадр рисуется в маленький канвас, яркость → символ, цвет → цвет символа.
   Звук идёт из самого <video>. */
(function () {
  "use strict";
  const RAMP = " .'`,:;-~=+*cox%#&8@";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- бегущая строка по периметру ----------
  function marquee(box, getText) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "mq"); svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path"); path.id = "mq-path-" + Math.random().toString(36).slice(2);
    const text = document.createElementNS(NS, "text");
    const tp = document.createElementNS(NS, "textPath"); tp.setAttribute("href", "#" + path.id);
    text.appendChild(tp); svg.append(path, text); box.prepend(svg);
    let len = 0, unit = 0, raf = 0, off = 0, last = 0;
    function layout() {
      const w = box.clientWidth, h = box.clientHeight, m = 11;
      if (!w || !h) { len = 0; return; }
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      path.setAttribute("d", `M ${m} ${m} H ${w - m} V ${h - m} H ${m} Z`);
      len = path.getTotalLength();
      const chunk = getText() + "  ✦  ";
      tp.textContent = chunk;
      unit = Math.max(1, tp.getComputedTextLength());
      tp.textContent = chunk.repeat(Math.ceil(len / unit) + 2);
    }
    function step(now) {
      raf = requestAnimationFrame(step);
      if (!box.offsetParent && !box.open) { last = 0; return; }   // карточка скрыта
      if (!len && box.clientWidth) layout();
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      off = (off + dt * 70) % unit;
      tp.setAttribute("startOffset", String(off - unit));
    }
    document.addEventListener("langchange", () => { if (box.clientWidth) layout(); });
    return {
      start() { layout(); last = 0; if (!reduce) raf = requestAnimationFrame(step); },
      stop() { cancelAnimationFrame(raf); },
      layout,
    };
  }

  window.SpoilerMarquee = marquee;

  // ---------- ASCII-плеер ----------
  function player(screen, video, opts) {
    const out = screen.getContext("2d");
    const sample = document.createElement("canvas");
    const sx = sample.getContext("2d", { willReadFrequently: true });
    let cols = opts.cols || 110, rows = 0, cw = 0, ch = 0, raf = 0, lastT = -1;

    function layout() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const W = screen.clientWidth, H = screen.clientHeight;
      screen.width = Math.round(W * dpr); screen.height = Math.round(H * dpr);
      out.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = W < 520 ? 72 : (opts.cols || 110);
      cw = W / cols; ch = cw * 1.8;
      rows = Math.floor(H / ch);
      sample.width = cols; sample.height = rows;
      out.font = `700 ${Math.round(ch * .95)}px "IBM Plex Mono", Consolas, monospace`;
      out.textAlign = "center"; out.textBaseline = "middle";
    }
    function draw() {
      raf = requestAnimationFrame(draw);
      if (video.readyState < 2 || !rows) return;
      if (video.currentTime === lastT && !video.paused) return;
      lastT = video.currentTime;
      // кадр вписывается целиком, по краям остаются поля
      const vw = video.videoWidth, vh = video.videoHeight;
      const k = Math.min(cols / vw, (rows * 1.8) / vh);
      const dw = vw * k, dh = vh * k / 1.8;
      const ox = (cols - dw) / 2, oy = (rows - dh) / 2;
      sx.fillStyle = "#000"; sx.fillRect(0, 0, cols, rows);
      sx.drawImage(video, ox, oy, dw, dh);
      const px = sx.getImageData(0, 0, cols, rows).data;
      out.fillStyle = "#07060c"; out.fillRect(0, 0, screen.clientWidth, screen.clientHeight);
      const buckets = new Map();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const p = (j * cols + i) * 4, r = px[p], g = px[p + 1], b = px[p + 2];
        const lum = (r * .3 + g * .59 + b * .11) / 255;
        const gi = Math.round(Math.pow(lum, .8) * (RAMP.length - 1));
        if (gi <= 0) continue;
        // цвет подтягивается к яркому, чтобы символы не тонули в чёрном
        const boost = 1.35;
        const key = (Math.min(255, r * boost) >> 4) << 8 | (Math.min(255, g * boost) >> 4) << 4 | (Math.min(255, b * boost) >> 4);
        let a = buckets.get(key); if (!a) buckets.set(key, a = []);
        a.push(i, j, gi);
      }
      buckets.forEach((a, key) => {
        out.fillStyle = `rgb(${((key >> 8) & 15) * 17},${((key >> 4) & 15) * 17},${(key & 15) * 17})`;
        for (let n = 0; n < a.length; n += 3) out.fillText(RAMP[a[n + 2]], a[n] * cw + cw / 2, a[n + 1] * ch + ch / 2);
      });
    }
    return {
      start() { layout(); cancelAnimationFrame(raf); lastT = -1; raf = requestAnimationFrame(draw); },
      stop() { cancelAnimationFrame(raf); },
      layout,
    };
  }

  // ---------- сборка: карточка → предупреждение → плеер ----------
  window.SpoilerVideo = function (opts) {
    const t = k => (window.siteText ? window.siteText(k) : k);
    const dlg = document.createElement("dialog"); dlg.className = "spoil";
    dlg.innerHTML = `
      <div class="sp-ask">
        <p class="sp-q"></p>
        <div class="sp-btns"><button type="button" class="sp-yes"></button><button type="button" class="sp-no"></button></div>
      </div>
      <div class="sp-play" hidden>
        <canvas class="sp-screen" aria-label="ASCII-видео"></canvas>
        <p class="sp-missing" hidden></p>
        <div class="sp-bar"><button type="button" class="sp-pp" aria-label="пауза">❚❚</button><div class="sp-track"><i></i></div><button type="button" class="sp-x" aria-label="закрыть">✕</button></div>
        <p class="sp-note"></p>
      </div>`;
    document.body.appendChild(dlg);
    const ask = dlg.querySelector(".sp-ask"), play = dlg.querySelector(".sp-play");
    const screen = dlg.querySelector(".sp-screen"), missing = dlg.querySelector(".sp-missing");
    const pp = dlg.querySelector(".sp-pp"), fill = dlg.querySelector(".sp-track i"), track = dlg.querySelector(".sp-track");
    const video = document.createElement("video");
    video.playsInline = true; video.preload = "none"; video.crossOrigin = "anonymous";
    const mq = marquee(dlg, () => t("spoil_run"));
    const pl = player(screen, video, opts);

    function texts() {
      dlg.querySelector(".sp-q").textContent = t("spoil_q");
      dlg.querySelector(".sp-yes").textContent = t("spoil_yes");
      dlg.querySelector(".sp-no").textContent = t("spoil_no");
      missing.textContent = t("spoil_missing");
      dlg.querySelector(".sp-note").textContent = t("spoil_note");
    }
    function open() {
      texts();
      ask.hidden = false; play.hidden = true; dlg.classList.remove("playing");
      dlg.showModal(); mq.start();
      dlg.querySelector(".sp-no").focus();
    }
    function close() { video.pause(); pl.stop(); mq.stop(); if (dlg.open) dlg.close(); }
    function go() {
      ask.hidden = true; play.hidden = false; dlg.classList.add("playing"); missing.hidden = true; screen.hidden = false;
      requestAnimationFrame(() => { mq.layout(); pl.start(); });
      if (!video.src) video.src = opts.src;
      video.currentTime = 0;
      video.play().then(() => { pp.textContent = "❚❚"; }).catch(() => { pp.textContent = "▶"; });
      dlg.querySelector(".sp-x").focus();
    }
    video.addEventListener("error", () => { screen.hidden = true; missing.hidden = false; pl.stop(); });
    video.addEventListener("timeupdate", () => { fill.style.width = (video.duration ? video.currentTime / video.duration * 100 : 0) + "%"; });
    video.addEventListener("ended", () => { pp.textContent = "▶"; });
    pp.addEventListener("click", () => { if (video.paused) { video.play(); pp.textContent = "❚❚"; } else { video.pause(); pp.textContent = "▶"; } });
    screen.addEventListener("click", () => pp.click());
    track.addEventListener("click", e => { const r = track.getBoundingClientRect(); if (video.duration) video.currentTime = (e.clientX - r.left) / r.width * video.duration; });
    dlg.querySelector(".sp-yes").addEventListener("click", go);
    dlg.querySelector(".sp-no").addEventListener("click", close);
    dlg.querySelector(".sp-x").addEventListener("click", close);
    dlg.addEventListener("close", () => { video.pause(); pl.stop(); mq.stop(); });
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });   // клик мимо окна
    addEventListener("resize", () => { if (dlg.open) { mq.layout(); if (!play.hidden) pl.layout(); } });
    return { open, close };
  };
})();
