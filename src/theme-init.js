// Loaded as a plain script in <head>, before the page is drawn, so a chosen
// theme never flashes the other one first. It stores only "dark" or "light".
(function () {
  var stored = null;
  try { stored = window.localStorage.getItem("rundiff-theme"); } catch (error) { stored = null; }
  var dark = stored === "dark" || (stored !== "light" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#0b111c" : "#f1f4f9");
}());
