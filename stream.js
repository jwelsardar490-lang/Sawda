(() => {
  "use strict";
  if (window.__RA_WIN_STREAM_ACTIVE__) {
    const existing = document.getElementById("ra-win-root");
    if (existing) existing.remove();
    delete window.__RA_WIN_STREAM_ACTIVE__;
    return;
  }
  window.__RA_WIN_STREAM_ACTIVE__ = true;
  const BASE = new URL(document.currentScript.src).origin;
  fetch(BASE + "/", { credentials: "include" })
    .then(r => { if (!r.ok) throw new Error("Could not load RA WIN app"); return r.text(); })
    .then(html => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const rootMarkup = doc.querySelector("#ra-win-root");
      const style = doc.querySelector("style");
      if (!rootMarkup || !style) throw new Error("RA WIN overlay assets are missing");
      if (document.getElementById("ra-win-root")) document.getElementById("ra-win-root").remove();
      const css = document.createElement("style");
      css.id = "ra-win-overlay-style";
      css.textContent = style.textContent +
        "\nhtml,body{overflow:auto!important;background:initial!important}" +
        "\n#ra-win-root{position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important}" +
        "\n#ra-win-root .float-badge,#ra-win-root .panel-backdrop,#ra-win-root .mode-backdrop{pointer-events:auto!important}";
      document.head.appendChild(css);
      const root = rootMarkup.cloneNode(true);
      document.body.appendChild(root);
      const script = document.createElement("script");
      script.src = BASE + "/bot.js";
      script.onload = () => { console.info("[RA WIN] Overlay loaded."); };
      script.onerror = () => { root.remove(); css.remove(); window.__RA_WIN_STREAM_ACTIVE__ = false; alert("RA WIN: bot.js could not load."); };
      document.head.appendChild(script);
    })
    .catch(err => {
      window.__RA_WIN_STREAM_ACTIVE__ = false;
      alert("RA WIN: " + err.message);
    });
})();