// Rishipeetam: our services (round 27; round 29 puts the owner's three main services first). Every word of them is the owner's own.
// On the home page, once the palm-leaf bundle in the cave has fully opened (main.js adds the class "opened" to <html> and sends "rishipeetam:open"), a short overview comes up, panel by panel as each comes into view.
// Each main service has its own page (#/tantra, #/astrology, #/pooja), and so do all services together (#/services) and each of the other five (#/services/<name>), shown over the cave.
// An address may also name a part of a page (#/pooja/pdfs): the page opens there. The old addresses (#/pujas, #/tantric-services, #/products, #/pdfs ...) lead to their new places:
// each page or part names its old address in data-alias.
// A page that opens sends "rishipeetam:pause" (main.js then stops drawing the cave and holding the scroll); going home sends "rishipeetam:resume", with the walk exactly where the visitor left it.
// The browser's back and forward buttons move between the pages and home, and an address ending in #/pujas opens that page straight away.
// Round 30: a page may take a word after its address (data-params lists them): #/book/durga-puja opens the booking page for Durga Puja. Each time such a page
// opens, or its word changes, it is sent "rishipeetam:page" (detail: route, param, and asked, an unknown word) before its title is read, so that booking.js
// can fill it in first. An unknown word leads to the page itself (#/book), which says so.
(() => {
  const root = document.documentElement, view = document.getElementById("svc-view"), box = document.querySelector(".services");
  const nav = document.querySelector(".svc-nav");
  if (!view || !nav) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const main = document.querySelector("main"), foot = document.querySelector("body > footer"), skip = document.querySelector(".skip"), brand = document.querySelector(".top .brand");
  const pages = new Map([...view.querySelectorAll(".svc-page")].map((p) => [p.dataset.route, p]));
  const alias = new Map();
  view.querySelectorAll("[data-alias]").forEach((el) => {
    const pg = el.closest(".svc-page");
    if (pg) alias.set(el.dataset.alias, el === pg ? pg.dataset.route : pg.dataset.route + "/" + el.dataset.sec);
  });

  // ---- The header menu: a button that shows the list of pages (a dropdown on wide screens, a panel on phones) ----
  const menuBtn = nav.querySelector(".svc-menu"), drop = document.getElementById("svc-menu");
  const setMenu = (on, back) => {
    menuBtn.setAttribute("aria-expanded", String(on)); drop.hidden = !on; root.classList.toggle("svc-menu-on", on); /* the header then lies above everything of the walk */
    if (!on && back) menuBtn.focus({ preventScroll: true });
  };
  menuBtn.addEventListener("click", () => setMenu(drop.hidden));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drop.hidden) { e.preventDefault(); setMenu(false, true); } });
  document.addEventListener("pointerdown", (e) => { if (!drop.hidden && !nav.contains(e.target)) setMenu(false); });
  nav.addEventListener("focusout", (e) => { if (!drop.hidden && e.relatedTarget && !nav.contains(e.relatedTarget)) setMenu(false); });
  drop.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });

  // ---- The pages ----
  // While a page is open the walk underneath must not move: homeY is where the visitor was at home, and any scroll of the page underneath (such as the browser restoring a position on back or forward) is put back at once
  let current = null, currentRoute = null, currentParam = "", homeY = scrollY, opener = null;
  const homeTitle = { [root.dataset.lang]: document.title };
  addEventListener("scroll", () => {
    if (!current) homeY = scrollY;
    else if (Math.abs(scrollY - homeY) > 1) scrollTo({ top: homeY, behavior: "instant" });
  }, { passive: true });
  // where an address leads: a page, or a part of a page (its last word names the part: data-sec)
  const targetOf = (r) => {
    if (alias.has(r)) r = alias.get(r);
    if (pages.has(r)) return { route: r, page: r, sec: null, param: "" };
    const i = r.lastIndexOf("/"), base = r.slice(0, i), part = r.slice(i + 1), pg = i > 0 ? pages.get(base) : null;
    const el = pg && part ? pg.querySelector(`[data-sec="${part}"]`) : null;
    if (el) return { route: r, page: base, sec: el, param: "" };
    if (pg && part && pg.dataset.params != null) {
      return pg.dataset.params.split(" ").includes(part) ? { route: r, page: base, sec: null, param: part } : { route: base, page: base, sec: null, param: "", asked: part };
    }
    return null;
  };
  const routeOf = () => {
    let r = "";
    try { r = decodeURIComponent(location.hash.slice(1)); } catch {}
    r = r.startsWith("/") ? r.replace(/\/+$/, "") : "";
    if (!/^\/[a-z0-9/-]{1,80}$/.test(r)) return null;
    const t = targetOf(r);
    if (t && t.route !== r) { try { history.replaceState(history.state, "", "#" + t.route); } catch {} } // an old address: the new one is shown
    return t;
  };
  const mark = (route) => nav.querySelectorAll("a[data-route]").forEach((a) => {
    if (a.dataset.route === route) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  // a part of a page: brought up under the header, its heading takes the focus, and a row or card glows once
  const bar = document.querySelector(".top");
  // the glow is taken off after it has played, by a timer, not by animationend: that never comes if the page is left mid-glow (a hidden page
  // cancels its animations) or with reduced motion (no animation, a still outline instead), and the row would glow again, or stay outlined
  let lit = null, litTimer = 0;
  const unlight = () => { clearTimeout(litTimer); if (lit) lit.classList.remove("svc-flash"); lit = null; };
  const light = (el) => { unlight(); void el.offsetWidth; el.classList.add("svc-flash"); lit = el; litTimer = setTimeout(unlight, 2600); };
  const goTo = (el, smooth) => {
    const top = Math.max(0, el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - (bar ? bar.getBoundingClientRect().height : 0) - 18);
    view.scrollTo({ top, behavior: smooth && !still.matches ? "smooth" : "instant" });
    const head = el.querySelector("h2, h3, dt, .svc-name") || el;
    if (!head.hasAttribute("tabindex")) head.setAttribute("tabindex", "-1");
    head.focus({ preventScroll: true });
    if (el.matches(".svc-row, .svc-card")) light(el); else unlight();
  };
  const clean = () => { if (/^#\/?$/.test(location.hash) || location.href.endsWith("#")) { try { history.replaceState(history.state, "", location.pathname + location.search); } catch {} } };
  const shut = (on) => { for (const e of [main, foot, skip]) if (e) e.inert = on; };
  function show(t, traversal) {
    const page = t ? pages.get(t.page) : null;
    if (page) {
      const fresh = current !== t.page || currentParam !== t.param || !!t.asked;
      if (!current) {
        if (!traversal) homeY = scrollY; // on back or forward the browser may already have moved the page underneath: the last place seen at home counts
        opener = document.activeElement;
        homeTitle[root.dataset.lang] = document.title;
        root.classList.add("svc-on"); view.hidden = false; shut(true);
        document.dispatchEvent(new CustomEvent("rishipeetam:pause"));
      }
      if (fresh) {
        pages.forEach((p) => { p.hidden = p !== page; });
        view.scrollTop = 0; current = t.page; currentParam = t.param; mark(t.page);
        page.dispatchEvent(new CustomEvent("rishipeetam:page", { detail: { route: t.route, param: t.param, asked: t.asked || "" } }));
        document.title = page.dataset.title + " | Rishipeetam";
      }
      currentRoute = t.route;
      if (t.sec) goTo(t.sec, !fresh);
      else {
        unlight();
        if (!fresh) view.scrollTo({ top: 0, behavior: still.matches ? "instant" : "smooth" });
        page.querySelector("h1").focus({ preventScroll: true });
      }
      return;
    }
    const was = current; current = currentRoute = null; currentParam = ""; mark(null); unlight();
    if (was) {
      pages.forEach((p) => { p.hidden = true; }); view.hidden = true; shut(false);
      root.classList.remove("svc-on");
      scrollTo({ top: homeY, behavior: "instant" });
      if (homeTitle[root.dataset.lang]) document.title = homeTitle[root.dataset.lang];
      document.dispatchEvent(new CustomEvent("rishipeetam:resume"));
      const back = opener && opener !== document.body && opener.isConnected && !opener.closest(".svc-view") ? (opener.closest(".svc-drop") ? menuBtn : opener) : brand;
      if (back) back.focus({ preventScroll: true });
    }
    clean();
  }
  const sync = (e) => { const t = routeOf(); if ((t ? t.route : null) !== currentRoute || (t && t.asked)) show(t, !!e && e.type === "popstate"); else if (!t) clean(); };
  addEventListener("popstate", sync); // on back and forward this comes in the same moment as the browser's own scrolling, before anything is drawn
  addEventListener("hashchange", sync);
  brand.addEventListener("click", (e) => { if (current) { e.preventDefault(); location.hash = "/"; } }); // on a page the name of the site leads home, to the same place in the walk
  // a link to the very place already shown changes no address: it is brought up again
  document.addEventListener("click", (e) => {
    const a = current && e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || a.getAttribute("href") !== location.hash) return;
    const t = routeOf();
    if (!t || t.page !== current) return;
    e.preventDefault(); setMenu(false);
    if (t.sec) goTo(t.sec, true); else { view.scrollTo({ top: 0, behavior: still.matches ? "instant" : "smooth" }); pages.get(current).querySelector("h1").focus({ preventScroll: true }); }
  });
  const langBtn = document.querySelector(".lang:not(.sound)");
  if (langBtn) langBtn.addEventListener("click", () => setTimeout(() => {
    if (!current) return;
    homeTitle[root.dataset.lang] = document.title; // main.js has just given the page its home title in the other language
    document.title = pages.get(current).dataset.title + " | Rishipeetam";
  }, 0));
  sync();

  // ---- Phones: on the three main pages the way to book waits at the foot of the screen, from the moment the buttons under the title have gone up out of view ----
  if ("IntersectionObserver" in window) {
    const docks = new IntersectionObserver((es) => es.forEach((e) => {
      const pg = e.target.closest(".svc-page");
      if (pg) pg.classList.toggle("svc-dock-on", !e.isIntersecting && e.boundingClientRect.top < e.rootBounds.top + 1);
    }), { root: view });
    pages.forEach((p) => { const a = p.querySelector(".svc-band .svc-acts"); if (a && p.querySelector(".svc-dock")) docks.observe(a); });
    root.classList.add("svc-dockjs");
  }

  // ---- The overview on the home page, after the bundle has opened ----
  // Until then nothing of it shows, not even the frames; with reduced motion, or without what this needs, all is simply there
  const panes = box ? [...box.querySelectorAll(".svc-reveal")] : [];
  if (!panes.length || still.matches || !("IntersectionObserver" in window)) return;
  root.classList.add("svc-js");
  let seen = null;
  const reveal = (el, wait = 0) => {
    if (el.classList.contains("svc-shown")) return;
    if (seen) seen.unobserve(el);
    setTimeout(() => el.classList.add("svc-shown"), wait);
  };
  const start = () => {
    if (seen) return;
    seen = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top).forEach((e, i) => reveal(e.target, Math.min(i, 4) * 110));
    }, { rootMargin: "0px 0px -8% 0px" });
    panes.forEach((el) => { if (!el.classList.contains("svc-shown")) seen.observe(el); });
  };
  if (root.classList.contains("opened")) start(); else document.addEventListener("rishipeetam:open", start, { once: true });
  box.addEventListener("focusin", (e) => { const el = e.target.closest && e.target.closest(".svc-reveal"); if (el) reveal(el); }); // the keyboard never lands on a hidden panel
  still.addEventListener("change", () => { if (still.matches) panes.forEach((el) => reveal(el)); });
  // Should the bundle never open (a stalled view), half a minute after the visitor has passed the end of the walk the overview comes anyway
  const walk = document.querySelector(".walk"); let past = 0;
  const watch = setInterval(() => {
    if (seen) return clearInterval(watch);
    const r = walk && walk.getBoundingClientRect();
    if (!current && (!r || r.bottom <= innerHeight + 2)) { if (!past) past = performance.now(); else if (performance.now() - past > 30000) start(); } else past = 0;
  }, 1000);
})();
