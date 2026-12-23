// Rishipeetam: our services (round 27). Every word of them is the owner's own, from rishipeetam.com.
// On the home page, once the palm-leaf bundle in the cave has fully opened (main.js adds the class "opened" to <html> and sends "rishipeetam:open"), a short overview comes up, panel by panel as each comes into view.
// Each group of services has its own page at its own address (#/pujas, #/tantric-services, #/products, #/pdfs, #/services and #/services/<name>), shown over the cave; the header menu leads to every page.
// A page that opens sends "rishipeetam:pause" (main.js then stops drawing the cave and holding the scroll); going home sends "rishipeetam:resume", with the walk exactly where the visitor left it.
// The browser's back and forward buttons move between the pages and home, and an address ending in #/pujas opens that page straight away.
(() => {
  const root = document.documentElement, view = document.getElementById("svc-view"), box = document.querySelector(".services");
  const nav = document.querySelector(".svc-nav");
  if (!view || !nav) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const main = document.querySelector("main"), foot = document.querySelector("body > footer"), skip = document.querySelector(".skip"), brand = document.querySelector(".top .brand");
  const pages = new Map([...view.querySelectorAll(".svc-page")].map((p) => [p.dataset.route, p]));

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
  let current = null, homeY = scrollY, opener = null;
  const homeTitle = { [root.dataset.lang]: document.title };
  addEventListener("scroll", () => {
    if (!current) homeY = scrollY;
    else if (Math.abs(scrollY - homeY) > 1) scrollTo({ top: homeY, behavior: "instant" });
  }, { passive: true });
  const routeOf = () => {
    let r = "";
    try { r = decodeURIComponent(location.hash.slice(1)); } catch {}
    r = r.startsWith("/") ? r.replace(/\/+$/, "") : "";
    return pages.has(r) ? r : null;
  };
  const mark = (route) => nav.querySelectorAll("a[data-route]").forEach((a) => {
    if (a.dataset.route === route) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const clean = () => { if (/^#\/?$/.test(location.hash) || location.href.endsWith("#")) { try { history.replaceState(history.state, "", location.pathname + location.search); } catch {} } };
  const shut = (on) => { for (const e of [main, foot, skip]) if (e) e.inert = on; };
  function show(route, traversal) {
    const page = route ? pages.get(route) : null;
    if (page) {
      if (!current) {
        if (!traversal) homeY = scrollY; // on back or forward the browser may already have moved the page underneath: the last place seen at home counts
        opener = document.activeElement;
        homeTitle[root.dataset.lang] = document.title;
        root.classList.add("svc-on"); view.hidden = false; shut(true);
        document.dispatchEvent(new CustomEvent("rishipeetam:pause"));
      }
      pages.forEach((p) => { p.hidden = p !== page; });
      view.scrollTop = 0; current = route; mark(route);
      document.title = page.dataset.title + " | Rishipeetam";
      page.querySelector("h1").focus({ preventScroll: true });
      return;
    }
    const was = current; current = null; mark(null);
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
  const sync = (e) => { const r = routeOf(); if (r !== current) show(r, !!e && e.type === "popstate"); else if (!r) clean(); };
  addEventListener("popstate", sync); // on back and forward this comes in the same moment as the browser's own scrolling, before anything is drawn
  addEventListener("hashchange", sync);
  brand.addEventListener("click", (e) => { if (current) { e.preventDefault(); location.hash = "/"; } }); // on a page the name of the site leads home, to the same place in the walk
  const langBtn = document.querySelector(".lang:not(.sound)");
  if (langBtn) langBtn.addEventListener("click", () => setTimeout(() => {
    if (!current) return;
    homeTitle[root.dataset.lang] = document.title; // main.js has just given the page its home title in the other language
    document.title = pages.get(current).dataset.title + " | Rishipeetam";
  }, 0));
  sync();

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
