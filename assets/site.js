// 기장뉴욕치과의원 공통 스크립트
// 1) 진료 시간 표의 오늘 요일 표시  2) 모바일 메뉴  3) 스크롤에 따른 화면 흐름
(() => {
  // 가로 목록에 이전·다음 단추를 붙인다(화면 고정 방식이 아닐 때 사용).
  const NAVL = { ko: ["이전", "다음"], en: ["Previous", "Next"], zh: ["上一个", "下一个"], vi: ["Trước", "Sau"] }[(document.documentElement.lang || "ko").slice(0, 2)] || ["이전", "다음"];
  document.querySelectorAll(".scroller").forEach((sc) => {
    const nav = document.createElement("div"); nav.className = "scroll-nav";
    [-1, 1].forEach((dir, i) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", NAVL[i]); b.textContent = dir < 0 ? "\u2039" : "\u203A";
      b.addEventListener("click", () => sc.scrollBy({ left: dir * Math.max(240, sc.clientWidth * 0.8), behavior: "smooth" }));
      nav.appendChild(b);
    });
    sc.after(nav);
  });
  document.querySelectorAll(".lang").forEach((lg) => {
    document.addEventListener("click", (e) => { if (lg.open && !lg.contains(e.target)) lg.open = false; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && lg.open) { lg.open = false; lg.querySelector("summary").focus(); } });
  });
  // 채널 위젯: 좁은 화면에서는 접어 두었다가 단추로 펼친다.
  const fab = document.querySelector(".fab");
  if (fab) {
    fab.classList.add("js", "closed");
    [fab.querySelector(".fab-toggle"), document.querySelector(".dock-ch")].forEach((tg) => {
      if (tg) tg.addEventListener("click", () => { tg.setAttribute("aria-expanded", String(!fab.classList.toggle("closed"))); });
    });
  }
  // 상단 드롭다운: 마우스를 올리거나 키보드로 들어오면 CSS가 펼치고, 누르면 열림 상태를 고정한다.
  const dds = [...document.querySelectorAll(".dd")];
  dds.forEach((dd) => {
    const b = dd.querySelector("button");
    b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      dds.forEach((o) => o.querySelector("button").setAttribute("aria-expanded", "false"));
      b.setAttribute("aria-expanded", String(open));
    });
    dd.addEventListener("focusout", (e) => { if (!dd.contains(e.relatedTarget)) b.setAttribute("aria-expanded", "false"); });
  });
  document.addEventListener("click", (e) => { dds.forEach((dd) => { if (!dd.contains(e.target)) dd.querySelector("button").setAttribute("aria-expanded", "false"); }); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    dds.forEach((dd) => { const b = dd.querySelector("button"); if (b.getAttribute("aria-expanded") === "true" || dd.contains(document.activeElement)) { b.setAttribute("aria-expanded", "false"); if (dd.contains(document.activeElement)) b.focus(); } });
  });
  const menu = document.querySelector(".menu");
  if (menu) {
    document.addEventListener("click", (e) => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
  }

  // 후기 카드: 본문이 카드보다 길면 "전체 보기" 단추를 보여 주고, 누르면 전체 화면을 연다.
  const dlg = document.getElementById("rdialog");
  if (dlg && dlg.showModal) {
    const cards = [...document.querySelectorAll(".rcard")];
    const check = () => cards.forEach((c) => {
      const im = c.querySelector("img"), long = im.offsetHeight > c.querySelector(".rbody").clientHeight;
      c.classList.toggle("long", long); c.querySelector(".rmore").hidden = !long;
    });
    cards.forEach((c) => {
      c.querySelector("img").addEventListener("load", check);
      c.querySelector(".rmore").addEventListener("click", () => {
        const im = c.querySelector("img"); let big = dlg.querySelector("img"); if (!big) { big = document.createElement("img"); dlg.appendChild(big); }
        big.src = im.currentSrc || im.src; big.alt = im.alt; dlg.showModal();
      });
    });
    dlg.querySelector("button").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    addEventListener("load", check); addEventListener("resize", check); check();
  }

  // 움직임 줄이기를 설정한 사용자에게는 아래의 흐름을 적용하지 않는다.
  const root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const wide = matchMedia("(min-width: 821px)");

  // 순차 등장: 구역 안의 항목이 화면에 들어올 때 차례로 나타난다.
  const rvSel = ".sec-head, .grid > li, .list > li, .qlinks > li, .compare > div, .quick li, .rows > li, .doctor, .pair img, .notice, .quote, .visit dl, .visit figure, .statement .btn, .follow .prose, .hours, .lib";
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  document.querySelectorAll(rvSel).forEach((el) => {
    if (el.closest(".flow") || el.closest(".hero")) return;
    const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
    el.style.setProperty("--i", Math.min(i, 6));
    el.classList.add("rv");
    io.observe(el);
  });

  // 고정 무대 전환: 화면 가운데를 지나는 단계에 맞추어 사진을 바꾼다.
  const flows = [...document.querySelectorAll(".flow")].map((f) => ({
    f, steps: [...f.querySelectorAll(".flow-steps > li")], figs: [...f.querySelectorAll(".flow-stage figure")],
    count: f.querySelector(".flow-count b"), cur: -1,
  }));
  function setFlow(o, n) {
    if (o.cur === n) return;
    o.cur = n;
    o.steps.forEach((s, i) => s.classList.toggle("is-on", i === n));
    o.figs.forEach((g, i) => { g.classList.toggle("is-on", i === n); g.classList.toggle("past", i < n); });
    if (o.count) o.count.textContent = String(n + 1).padStart(2, "0");
  }

  // 가로 흐름: 세로 스크롤 거리만큼 사진 줄을 가로로 옮긴다.
  const hs = [...document.querySelectorAll(".hscroll")].map((s) => ({ s, pin: s.querySelector(".pin"), track: s.querySelector(".scroller"), dist: 0 }));
  function measure() {
    hs.forEach((o) => {
      const on = wide.matches;
      o.s.classList.toggle("is-pinned", on);
      if (!on) { o.s.style.height = ""; o.track.style.transform = ""; o.dist = 0; return; }
      o.dist = Math.max(0, o.track.scrollWidth - o.track.parentElement.clientWidth);
      o.s.style.height = innerHeight + o.dist + "px";
    });
  }

  const bar = document.querySelector(".progress i");
  const pars = [...document.querySelectorAll(".rows figure, .split figure, .hero.wide figure, .doctor figure")];
  pars.forEach((p) => p.classList.add("par"));
  const expands = [...document.querySelectorAll(".expand")];
  let ticking = false;
  function frame() {
    ticking = false;
    const vh = innerHeight, max = root.scrollHeight - vh;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? clamp(scrollY / max) : 0})`;
    expands.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      el.style.setProperty("--p", clamp((vh - r.top) / (vh * 0.85)).toFixed(3));
    });
    pars.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      el.style.setProperty("--py", ((clamp((r.top + r.height / 2) / vh) - 0.5) * -8).toFixed(2) + "%");
    });
    flows.forEach((o) => {
      const line = vh * (wide.matches ? 0.5 : 0.72);
      let n = 0;
      o.steps.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) n = i; });
      setFlow(o, n);
      const r = o.steps[0].parentElement.getBoundingClientRect();
      o.f.style.setProperty("--fp", clamp((line - r.top) / r.height).toFixed(3));
    });
    hs.forEach((o) => {
      if (!o.dist) return;
      const r = o.s.getBoundingClientRect();
      o.track.style.transform = `translate3d(${(-clamp(-r.top / o.dist) * o.dist).toFixed(1)}px,0,0)`;
    });
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { measure(); onScroll(); });
  addEventListener("load", () => { measure(); onScroll(); });
  wide.addEventListener("change", () => { measure(); onScroll(); });
  measure(); frame();
})();
