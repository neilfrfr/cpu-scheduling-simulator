/*
 * transitions.js
 * Fades the page content out before going to the other page (landing <-> simulator).
 * The fade-in on arrival is pure CSS (see "Page transitions" in style.css).
 * The nav bar is left alone so it stays still while the content changes.
 */

(function () {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const LEAVE_MS = 180;

  // True for a plain left-click on a link to another page of this site.
  function isPageLink(link, event) {
    if (!link || event.defaultPrevented) return false;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (link.target && link.target !== "_self") return false;
    if (link.hasAttribute("download")) return false;

    const url = new URL(link.href, location.href);
    if (url.protocol !== location.protocol || url.host !== location.host) return false;
    // Same page (only the #hash changes): let the browser scroll as usual.
    return url.pathname !== location.pathname;
  }

  document.addEventListener("click", function (event) {
    const link = event.target.closest("a[href]");
    if (!isPageLink(link, event) || reduceMotion.matches) return;

    event.preventDefault();
    root.classList.add("is-leaving");
    setTimeout(function () { location.href = link.href; }, LEAVE_MS);
  });

  // Coming back with the browser's Back/Forward button can restore the faded-out page
  // from cache. Show it again.
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) root.classList.remove("is-leaving");
  });
})();
