// Rishipeetam: our services, shown after the walk once the palm-leaf bundle has fully opened (main.js adds the class "opened" to <html> and sends the event "rishipeetam:open").
// Until then every leaf is tied shut with its cord, there but unread. Then each opens as it comes into view: the cord draws back into its hole and the words write themselves in.
// With reduced motion, or without what this needs, the leaves are simply open. The words are always in the page, for screen readers and search; a leaf that gets the keyboard focus opens at once.
(() => {
  const root = document.documentElement, box = document.querySelector(".services");
  if (!box) return;
  const leaves = [...box.querySelectorAll(".svc-leaf")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // nothing is tied: the leaves are open as written
  if (still.matches || !("IntersectionObserver" in window) || !leaves.length) return;

  root.classList.add("svc-js");
  for (const l of leaves) { const c = document.createElement("span"); c.className = "svc-cord"; c.setAttribute("aria-hidden", "true"); l.append(c); }
  let seen = null;
  const open = (l, wait = 0) => {
    if (l.classList.contains("svc-open")) return;
    if (seen) seen.unobserve(l);
    setTimeout(() => { l.classList.add("svc-open"); setTimeout(() => l.classList.add("svc-done"), 1700); }, wait);
  };
  const openAll = () => { leaves.forEach((l) => { l.classList.add("svc-open", "svc-done"); if (seen) seen.unobserve(l); }); };
  // the bundle is open: from now on each leaf opens as it comes into view, a little after the one above it
  const start = () => {
    if (seen) return;
    seen = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top).forEach((e, i) => open(e.target, Math.min(i, 4) * 90));
    }, { rootMargin: "0px 0px -8% 0px" });
    leaves.forEach((l) => { if (!l.classList.contains("svc-open")) seen.observe(l); });
  };
  if (root.classList.contains("opened")) start(); else document.addEventListener("rishipeetam:open", start, { once: true });
  // the keyboard never lands on a tied leaf
  box.addEventListener("focusin", (e) => { const l = e.target.closest && e.target.closest(".svc-leaf"); if (l) { l.classList.add("svc-open", "svc-done"); if (seen) seen.unobserve(l); } });
  still.addEventListener("change", () => { if (still.matches) openAll(); });

  // Should the bundle never open (a part of the cave failed to load), the leaves do not stay tied: half a minute after the visitor has passed the end of the walk, they open anyway
  const walk = document.querySelector(".walk"); let past = 0;
  const watch = setInterval(() => {
    if (seen) return clearInterval(watch);
    const r = walk && walk.getBoundingClientRect();
    if (!r || r.bottom <= innerHeight + 2) { if (!past) past = performance.now(); else if (performance.now() - past > 30000) start(); } else past = 0;
  }, 1000);
})();
