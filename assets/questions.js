// 치과 wiki: 정적으로 출력된 질문 목록에 검색, 분류, 펼치기, 링크 복사 기능을 더한다.
(() => {
  const $ = (id) => document.getElementById(id);
  const nav = $("nav"), list = $("list"), inp = $("q"), cnt = $("count"), tog = $("toggle");
  if (!list) return;
  const items = [...list.querySelectorAll("details")].map((e) => ({
    e, c: e.dataset.cat,
    t: (e.querySelector("summary").textContent + [...e.querySelectorAll(".ans > p")].map((p) => p.textContent).join("")).toLowerCase(),
  }));
  const groups = [...list.querySelectorAll(".grp")];
  const btns = [...nav.querySelectorAll("button")];
  const empty = $("empty");
  let sel = "전체", allOpen = false;
  const L = {
    ko: { count: (n) => "질문 " + n + "개", open: "모두 펼치기", close: "모두 접기", copied: "복사했습니다" },
    en: { count: (n) => n + " questions", open: "Expand all", close: "Collapse all", copied: "Link copied" },
    zh: { count: (n) => "共 " + n + " 个问题", open: "全部展开", close: "全部收起", copied: "已复制链接" },
    vi: { count: (n) => n + " câu hỏi", open: "Mở tất cả", close: "Thu gọn tất cả", copied: "Đã sao chép liên kết" },
  }[(document.documentElement.lang || "ko").slice(0, 2)] || null;

  function render() {
    const t = inp.value.trim().toLowerCase(), k = {};
    let shown = 0, total = 0;
    btns.forEach((b) => (k[b.dataset.cat] = 0));
    items.forEach((d) => {
      const match = !t || d.t.indexOf(t) >= 0;
      if (match) { total++; k[d.c]++; }
      const vis = match && (sel === "전체" || sel === d.c);
      d.e.hidden = !vis;
      if (vis) shown++;
    });
    k["전체"] = total;
    btns.forEach((b) => (b.querySelector("span").textContent = k[b.dataset.cat]));
    groups.forEach((g) => (g.hidden = sel !== "전체" || !items.some((d) => d.c === g.dataset.cat && !d.e.hidden)));
    if (t && total <= 5) items.forEach((d) => { if (!d.e.hidden) d.e.open = true; });
    empty.hidden = shown > 0;
    cnt.textContent = L.count(shown);
    tog.hidden = !shown;
    allOpen = false; tog.textContent = L.open;
  }
  function goHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const d = items.find((x) => x.e.id === id);
    if (!d) return;
    inp.value = ""; sel = "전체";
    btns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.cat === "전체"));
    render();
    items.forEach((x) => x.e.classList.remove("hit"));
    d.e.open = true; d.e.classList.add("hit"); d.e.scrollIntoView({ block: "start" });
  }
  btns.forEach((b) => b.addEventListener("click", () => {
    sel = b.dataset.cat;
    btns.forEach((x) => x.setAttribute("aria-pressed", x === b));
    render();
  }));
  tog.addEventListener("click", () => {
    allOpen = !allOpen;
    items.forEach((d) => { if (!d.e.hidden) d.e.open = allOpen; });
    tog.textContent = allOpen ? L.close : L.open;
  });
  list.querySelectorAll(".meta button").forEach((cp) => {
    const msg = cp.nextElementSibling;
    cp.addEventListener("click", async () => {
      const u = location.href.split("#")[0] + "#" + cp.closest("details").id;
      try { await navigator.clipboard.writeText(u); msg.className = "copied"; msg.textContent = L.copied; }
      catch (err) { msg.className = "linkbox"; msg.textContent = u; }
    });
  });
  inp.addEventListener("input", render);
  $("sform").addEventListener("submit", (e) => { e.preventDefault(); render(); inp.blur(); cnt.scrollIntoView({ block: "start" }); });
  window.addEventListener("hashchange", goHash);
  render(); goHash();
})();
