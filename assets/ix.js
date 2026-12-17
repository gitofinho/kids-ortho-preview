// 인터랙션 모음. 두 사이트가 함께 쓰며, 해당 마크업이 있는 기능만 켜진다.
// 조작 기능(비교, 자가 확인, 요일 선택, 단계 선택, 미리 보기, 지도)은 항상 동작하고,
// 움직임 효과(이정표, 떠다니는 소품, 글자 드러내기, 기울기, 자석 단추)는 html.motion 일 때만 동작한다.
(() => {
  const root = document.documentElement;
  const motion = root.classList.contains("motion");
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lang = (root.lang || "ko").slice(0, 2);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const frames = [];           // 스크롤할 때마다 실행할 함수
  let ticking = false;
  function run() { ticking = false; const vh = innerHeight; frames.forEach((f) => f(vh)); }
  function tick() { if (!ticking) { ticking = true; requestAnimationFrame(run); } }
  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", tick);
  addEventListener("load", tick);

  /* 1. 네이버 지도: 화면 가까이 오면 불러온다 */
  $$(".nmap[data-key]").forEach((box) => {
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      const s = document.createElement("script");
      s.src = "https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=" + box.dataset.key;
      s.onload = () => {
        if (!window.naver || !naver.maps) return;
        const pos = new naver.maps.LatLng(+box.dataset.lat, +box.dataset.lng);
        const map = new naver.maps.Map(box, { center: pos, zoom: 17, scrollWheel: false, zoomControl: true, zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT } });
        new naver.maps.Marker({ position: pos, map, title: box.dataset.title });
        box.classList.add("is-live");
      };
      document.head.appendChild(s);
    }, { rootMargin: "400px" });
    io.observe(box);
  });

  /* 2. 비교 막대: 두 그림을 좌우로 끌어 비교한다 */
  $$(".cmp-stage").forEach((st) => {
    const input = st.querySelector("input.cmp");
    const set = (v) => st.style.setProperty("--cx", v + "%");
    input.addEventListener("input", () => { st.dataset.touched = "1"; set(input.value); });
    set(input.value);
  });

  /* 3. 자가 확인: 해당하는 모습을 누르면 안내가 강조되고, 그 그림으로 이동한다 */
  $$("[data-check]").forEach((box) => {
    const btns = $$("button[data-sign]", box), out = box.querySelector(".check-out"), n = box.querySelector(".check-n");
    btns.forEach((b) => b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      const c = btns.filter((x) => x.getAttribute("aria-pressed") === "true").length;
      n.textContent = c; box.classList.toggle("has", c > 0); out.hidden = c === 0;
      const step = document.querySelector(`.flow-steps > li:nth-child(${+b.dataset.sign + 1})`);
      if (on && step && getComputedStyle(step.parentElement).display === "block") step.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "center" });
    }));
  });

  /* 4. 성장 단계: 막대를 움직이면 그림이 이어서 바뀐다 */
  $$("[data-grow]").forEach((g) => {
    const imgs = $$(".grow-stage img", g), labels = $$(".grow-labels li", g), input = g.querySelector("input");
    const set = (v) => {
      const t = v / 100;      // 0 ~ 2
      imgs.forEach((im, i) => (im.style.opacity = clamp(1 - Math.abs(t - i))));
      labels.forEach((l, i) => l.classList.toggle("is-on", Math.round(t) === i));
    };
    input.addEventListener("input", () => { g.dataset.touched = "1"; set(+input.value); });
    labels.forEach((l, i) => l.addEventListener("click", () => { g.dataset.touched = "1"; input.value = i * 100; set(i * 100); }));
    set(+input.value);
    if (motion) frames.push((vh) => {
      if (g.dataset.touched) return;
      const r = g.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const v = Math.round(clamp((vh * 0.85 - r.top) / (vh * 0.7)) * 200);
      input.value = v; set(v);
    });
  });

  /* 5. 요일 선택: 누른 요일의 진료 시간을 보여 준다 */
  $$("[data-daypick]").forEach((box) => {
    const out = box.querySelector(".dayout"), rows = $$(".hours-strip li[data-days]");
    const names = [0, 1, 2, 3, 4, 5, 6].map((d) => new Intl.DateTimeFormat(lang, { weekday: "short" }).format(new Date(2024, 0, 7 + d)));
    $$("button[data-day]", box).forEach((b) => {
      b.textContent = names[+b.dataset.day];
      b.addEventListener("click", () => {
        $$("button[data-day]", box).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        const row = rows.find((r) => r.dataset.days.split(",").includes(b.dataset.day));
        rows.forEach((r) => r.classList.toggle("is-pick", r === row));
        if (row) out.textContent = names[+b.dataset.day] + " · " + row.querySelector("strong").textContent;
      });
    });
  });

  /* 6. 단계 선택: 번호를 누르면 해당 카드로 이동하고, 보고 있는 카드의 번호가 켜진다 */
  $$("[data-stepper]").forEach((nav) => {
    const sec = nav.closest("section"), track = sec.querySelector(".scroller"), cards = $$(".pcard", track), btns = $$("button", nav);
    const go = (i) => {
      if (sec.classList.contains("is-pinned")) {
        const dist = track.scrollWidth - track.parentElement.clientWidth;
        const x = clamp((cards[i].offsetLeft - cards[0].offsetLeft) / Math.max(1, dist));
        scrollTo({ top: sec.offsetTop + x * dist, behavior: motion ? "smooth" : "auto" });
      } else track.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: motion ? "smooth" : "auto" });
    };
    btns.forEach((b, i) => b.addEventListener("click", () => go(i)));
    const mark = () => {
      const mid = track.parentElement.getBoundingClientRect().left + 40;
      let cur = 0;
      cards.forEach((c, i) => { if (c.getBoundingClientRect().left <= mid + 8) cur = i; });
      btns.forEach((b, i) => b.setAttribute("aria-current", i === cur ? "step" : "false"));
      nav.style.setProperty("--sp", cur / Math.max(1, cards.length - 1));
    };
    frames.push(mark); track.addEventListener("scroll", mark, { passive: true }); mark();
  });

  /* 7. 칼럼 미리 보기: 질문에 마우스를 올리거나 초점을 주면 요약이 보인다 */
  $$("[data-qpreview]").forEach((pv) => {
    const list = pv.closest("section").querySelector(".qlinks"), base = pv.textContent;
    $$("a[data-sum]", list).forEach((a) => {
      const show = () => { pv.textContent = a.dataset.sum; pv.classList.add("is-on"); };
      a.addEventListener("pointerenter", show); a.addEventListener("focus", show);
    });
    list.addEventListener("pointerleave", () => { pv.textContent = base; pv.classList.remove("is-on"); });
  });

  /* 8. 가로 목록을 마우스로 끌어 넘긴다 */
  $$(".scroller").forEach((sc) => {
    let down = false, x0 = 0, s0 = 0, moved = false;
    sc.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || sc.closest(".is-pinned")) return; down = true; moved = false; x0 = e.clientX; s0 = sc.scrollLeft; });
    addEventListener("pointermove", (e) => { if (!down) return; const dx = e.clientX - x0; if (Math.abs(dx) > 4) { moved = true; sc.classList.add("is-drag"); sc.scrollLeft = s0 - dx; } });
    addEventListener("pointerup", () => { down = false; sc.classList.remove("is-drag"); });
    sc.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  if (!motion) { run(); return; }

  /* 9. 이정표: 화면 왼쪽에서 구역을 따라 움직이며, 누르면 그 구역으로 이동한다 */
  if (fine && innerWidth >= 1280) {
    const secs = $$("main > section").map((s) => ({ s, h: s.querySelector("h1, h2") })).filter((o) => o.h && !o.h.classList.contains("sr"));
    if (secs.length > 2) {
      const rail = document.createElement("nav"); rail.className = "rail"; rail.setAttribute("aria-label", "Sections");
      rail.innerHTML = '<i class="rail-line"><b></b></i><span class="rail-mark"></span>';
      secs.forEach((o) => {
        const b = document.createElement("button"); b.type = "button";
        const t = o.h.textContent.trim().replace(/\s+/g, " ");
        b.innerHTML = `<span>${t.length > 22 ? t.slice(0, 21) + "…" : t}</span>`;
        b.addEventListener("click", () => o.s.scrollIntoView({ behavior: "smooth", block: "start" }));
        rail.appendChild(b); o.b = b;
      });
      document.body.appendChild(rail);
      const fill = rail.querySelector("b"), mark = rail.querySelector(".rail-mark");
      frames.push((vh) => {
        const y = scrollY + vh * 0.4; let cur = 0;
        secs.forEach((o, i) => { if (o.s.offsetTop <= y) cur = i; });
        const o = secs[cur], next = secs[cur + 1];
        const span = (next ? next.s.offsetTop : o.s.offsetTop + o.s.offsetHeight) - o.s.offsetTop;
        const p = (cur + clamp((y - o.s.offsetTop) / span)) / secs.length;
        fill.style.transform = `scaleY(${p})`; mark.style.top = p * 100 + "%";
        secs.forEach((x, i) => x.b.classList.toggle("is-on", i === cur));
      });
    }
  }

  /* 10. 제목 글자 드러내기: 스크롤 위치에 맞추어 낱말이 차례로 진해진다 */
  $$("main .sec-head > h2, .bandimg h2, .statement h2").forEach((h) => {
    if (h.closest(".hero") || h.querySelector("span.w")) return;
    h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType !== 3) return;
        const parts = lang === "zh" ? [...c.textContent] : c.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p.trim()) { frag.appendChild(document.createTextNode(p)); return; }
          const s = document.createElement("span"); s.className = "w"; s.setAttribute("aria-hidden", "true"); s.textContent = p; frag.appendChild(s);
        });
        c.replaceWith(frag);
      });
    };
    walk(h);
    const ws = $$("span.w", h);
    frames.push((vh) => {
      const r = h.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      const p = clamp((vh * 0.92 - r.top) / (vh * 0.42));
      ws.forEach((w, i) => (w.style.opacity = 0.18 + 0.82 * clamp(p * ws.length - i)));
    });
  });

  /* 11. 떠다니는 소품: 마우스와 스크롤에 따라 깊이감 있게 움직인다 */
  const floats = $$("[data-depth]");
  if (floats.length) {
    let mx = 0, my = 0;
    if (fine) addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; tick(); }, { passive: true });
    frames.push((vh) => floats.forEach((f) => {
      const r = f.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const d = +f.dataset.depth, sc = (r.top + r.height / 2 - vh / 2) / vh;
      f.style.transform = `translate3d(${(-mx * d * 60).toFixed(1)}px, ${(-my * d * 40 - sc * d * 120).toFixed(1)}px, 0) rotate(${(sc * d * 18 + mx * d * 8).toFixed(2)}deg)`;
    }));
  }

  /* 12. 카드 기울기와 빛, 자석 단추 */
  if (fine) {
    $$(".pcard, .rlinks a, .rcard, .grid > li > a, .quick a, .tile, .dev, .drc").forEach((c) => {
      c.classList.add("spot");
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
        if (c.classList.contains("pcard") || c.classList.contains("tile")) c.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 5).toFixed(2)}deg) rotateY(${((x - 0.5) * 6).toFixed(2)}deg)`;
      });
      c.addEventListener("pointerleave", () => { c.style.transform = ""; });
    });
    $$(".btn-fill").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.2).toFixed(1)}px)`;
      });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
  }

  /* 13. 그림이 화면에 들어올 때 닦아 내듯 드러난다 */
  // 가려진 그림은 브라우저가 지연 로딩을 시작하지 않으므로, 드러낼 때 직접 내려받게 한다.
  const wipeIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$("img[loading=lazy]", e.target).forEach((i) => (i.loading = "eager"));
    if (e.target.matches("img[loading=lazy]")) e.target.loading = "eager";
    e.target.classList.add("in"); wipeIO.unobserve(e.target);
  }), { threshold: 0.2, rootMargin: "0px 0px 200px 0px" });
  $$(".bandimg figure, .doctor figure, .visit figure, .grow-stage, .pair img, .compare img, .wipe").forEach((el) => { el.classList.add("wipe"); wipeIO.observe(el); });

  /* 15. 단계 줄: 화면에 들어오면 단계가 차례로 켜진다 */
  $$("[data-stepline]").forEach((ol) => {
    const li = $$("li", ol);
    new IntersectionObserver((es, o) => {
      if (!es[0].isIntersecting) return;
      o.disconnect();
      li.forEach((x, i) => setTimeout(() => x.classList.add("on"), 220 * i));
    }, { threshold: 0.4 }).observe(ol);
  });

  /* 14. 비교 막대가 화면에 들어오면 한 번 좌우로 움직여 조작법을 알려 준다 */
  $$(".cmp-stage").forEach((st) => {
    const input = st.querySelector("input.cmp");
    new IntersectionObserver((es, o) => {
      if (!es[0].isIntersecting || st.dataset.touched) return;
      o.disconnect();
      const t0 = performance.now();
      const step = (t) => {
        if (st.dataset.touched) return;
        const k = (t - t0) / 1400;
        if (k >= 1) { input.value = 50; st.style.setProperty("--cx", "50%"); return; }
        const v = 50 + Math.sin(k * Math.PI * 2) * 22;
        input.value = v; st.style.setProperty("--cx", v + "%");
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 }).observe(st);
  });

  run();
})();
