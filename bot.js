(() => {
  "use strict";
  const SERVICE_ORIGIN = new URL(document.currentScript.src).origin;
  const endpoint = path => SERVICE_ORIGIN + path;
  const badge = document.getElementById("badge");
  const ui = document.getElementById("ui");
  if (!badge || !ui || window.__RA_WIN_LOADED__) return;
  window.__RA_WIN_LOADED__ = true;

  let verified = false, busy = false, dragging = false, pointer = null;
  let mode = "manual"; // Safe default: no automatic order execution.
  let candle = null;

  const api = async (url, body={}) => {
    const r = await fetch(endpoint(url), {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"include", body:JSON.stringify(body)});
    const data = await r.json().catch(()=>({}));
    if (!r.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  function showKeyPanel() {
    const backdrop = document.createElement("div");
    backdrop.className = "panel-backdrop";
    backdrop.innerHTML = `<section class="key-panel" role="dialog" aria-modal="true" aria-label="RA WIN access verification">
      <h2 class="key-title">RA WIN</h2><p class="key-sub">SECURE ACCESS VERIFICATION</p>
      <form id="key-form"><input class="key-input" id="key-input" type="password" autocomplete="current-password" placeholder="ENTER ACCESS KEY" required maxlength="160">
      <button class="verify-btn" type="submit">VERIFY ACCESS</button><p class="panel-message" id="panel-message"></p></form></section>`;
    ui.appendChild(backdrop);
    const form = backdrop.querySelector("#key-form"), input = backdrop.querySelector("#key-input"), msg = backdrop.querySelector("#panel-message");
    input.focus();
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true; btn.textContent = "VERIFYING...";
      try {
        await api("/api/verify-key", {key:input.value});
        verified = true;
        backdrop.remove();
        showModePermission();
      } catch (err) {
        msg.textContent = err.message;
        btn.disabled = false; btn.textContent = "VERIFY ACCESS";
      }
    });
  }

  function showModePermission() {
    const backdrop = document.createElement("div");
    backdrop.className = "mode-backdrop";
    backdrop.innerHTML = `<section class="mode-panel" role="dialog" aria-modal="true" aria-label="Trading mode permission">
      <div class="mode-head"><div class="mode-title">RA WIN CONTROL</div><span style="font-size:9px;color:#00f59b;font-weight:900">ACCESS OK</span></div>
      <div class="mode-caption">CHOOSE HOW YOU WANT TO TRADE</div>
      <label class="mode-option selected" id="manual-option">
        <input class="mode-radio" type="radio" name="trade-mode" value="manual" checked>
        <span class="mode-copy"><span class="mode-option-title">MANUAL MODE</span><div class="mode-option-desc">Receive signals and place trades yourself.</div></span>
      </label>
      <label class="mode-option" id="auto-option">
        <input class="mode-radio" type="radio" name="trade-mode" value="auto">
        <span class="mode-copy"><span class="mode-option-title">AUTO TRADE</span><div class="mode-option-desc">Allow RA WIN to send trades through your connected broker integration.</div></span>
      </label>
      <div class="mode-status" id="mode-status"></div>
      <div class="mode-actions"><button class="mode-btn" id="cancel-mode" type="button">CANCEL</button><button class="mode-btn primary" id="confirm-mode" type="button">CONFIRM</button></div>
      <div class="mode-note">Auto Trade stays OFF unless you select it and confirm. You can reopen this control from the bot and switch back to Manual Mode at any time. Broker connection and order confirmation are required for real trades.</div>
    </section>`;
    ui.appendChild(backdrop);
    const radios = [...backdrop.querySelectorAll('input[name="trade-mode"]')];
    const manual = backdrop.querySelector("#manual-option"), auto = backdrop.querySelector("#auto-option");
    const status = backdrop.querySelector("#mode-status");
    function refresh() {
      const selected = radios.find(r => r.checked)?.value || "manual";
      manual.classList.toggle("selected", selected === "manual");
      auto.classList.toggle("selected", selected === "auto");
      status.textContent = selected === "auto" ? "AUTO TRADE PERMISSION REQUESTED — CONFIRM TO ENABLE." : "MANUAL MODE — AUTOMATIC TRADING DISABLED.";
    }
    radios.forEach(r => r.addEventListener("change", refresh));
    refresh();
    backdrop.querySelector("#cancel-mode").addEventListener("click", () => {
      mode = "manual";
      backdrop.remove();
    });
    backdrop.querySelector("#confirm-mode").addEventListener("click", () => {
      mode = radios.find(r => r.checked)?.value || "manual";
      backdrop.remove();
    });
  }

  async function restoreSession() {
    try {
      const r = await fetch(endpoint("/api/session"), {credentials:"include"});
      const d = await r.json();
      verified = !!d.authorized;
    } catch (_) {}
  }

  function showCandle(direction) {
    if (candle) candle.remove();
    candle = document.createElement("div");
    candle.className = "signal-candle";
    candle.style.setProperty("--c", direction === "CALL" ? "#00f59b" : "#ff173f");
    candle.innerHTML = `<div class="signal-wick"></div><div class="signal-body"></div>`;
    ui.appendChild(candle);
  }

  async function runAnalysis() {
    if (busy) return;
    busy = true;
    if (candle) { candle.remove(); candle = null; }
    const layer = document.createElement("div");
    layer.className = "analysis-layer";
    layer.innerHTML = `<div class="scanline"></div><div class="radar"><div class="radar-sweep"></div></div><div class="analysis-label">ANALYZING</div>`;
    ui.appendChild(layer);
    const start = performance.now();
    let analysisSettled = false;
    let analysisResult = null;
    api("/api/analyze", {}).then(data => {
      analysisResult = data;
      analysisSettled = true;
    }).catch(err => {
      console.warn("[RA WIN]", err.message);
      analysisSettled = true;
    });
    await new Promise(resolve => {
      const tick = now => now - start >= 6000 ? resolve() : requestAnimationFrame(tick);
      requestAnimationFrame(tick);
    });
    layer.remove();
    // Check only at the six-second deadline. Never reveal a result that arrives later.
    const result = analysisSettled ? analysisResult : null;
    if (result && ["CALL","PUT"].includes(result.direction)) {
      if (mode === "auto") {
        try {
          await api("/api/execute-trade", {direction:result.direction});
          showCandle(result.direction);
        } catch (err) {
          console.warn("[RA WIN] Auto Trade not executed:", err.message);
          showCandle(result.direction); // Signal remains visible for manual fallback.
        }
      } else {
        showCandle(result.direction);
      }
    }
    busy = false;
  }

  badge.addEventListener("pointerdown", e => {
    if (e.button !== undefined && e.button !== 0) return;
    const r = badge.getBoundingClientRect();
    pointer = {id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
    dragging = false;
    try { badge.setPointerCapture(e.pointerId); } catch (_) {}
  });
  badge.addEventListener("pointermove", e => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if (!dragging && Math.hypot(dx,dy)<6) return;
    dragging=true;
    badge.style.left=Math.max(8,Math.min(innerWidth-badge.offsetWidth-8,pointer.left+dx))+"px";
    badge.style.top=Math.max(8,Math.min(innerHeight-badge.offsetHeight-8,pointer.top+dy))+"px";
  });
  const endDrag = e => { if(pointer && (!e || pointer.id===e.pointerId)) pointer=null; };
  badge.addEventListener("pointerup",endDrag);
  badge.addEventListener("pointercancel",endDrag);
  badge.addEventListener("lostpointercapture",endDrag);
  badge.addEventListener("click", e => {
    if (dragging) { e.preventDefault(); e.stopPropagation(); dragging=false; return; }
    if (!verified) showKeyPanel();
    else showModePermission();
  });

  restoreSession();
})();
