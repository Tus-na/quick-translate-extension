(() => {
  const HOST_ID = "quick-translate-shadow-host";
  let shadowRoot = null;
  let hostEl = null;
  let lastSelection = "";
  let lastRect = null;

  function ensureHost() {
    if (hostEl && document.body.contains(hostEl)) return shadowRoot;

    hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    hostEl.style.all = "initial";
    hostEl.style.position = "fixed";
    hostEl.style.zIndex = "2147483647";
    hostEl.style.top = "0";
    hostEl.style.left = "0";
    hostEl.style.pointerEvents = "none";

    shadowRoot = hostEl.attachShadow({ mode: "open" });
    shadowRoot.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
        .qt-wrap { position: fixed; pointer-events: auto; }
        .qt-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.16);
          background: #1f2937;
          color: #f9fafb;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 6px 18px rgba(0,0,0,0.28);
          transition: transform 0.12s ease, background 0.12s ease;
        }
        .qt-btn:hover { background: #2563eb; transform: translateY(-1px); }
        .qt-card {
          width: 320px;
          max-width: calc(100vw - 24px);
          background: #111827;
          color: #f3f4f6;
          border: 1px solid #374151;
          border-radius: 10px;
          padding: 12px;
          box-shadow: 0 12px 30px rgba(0,0,0,0.4);
          font-size: 13.5px;
          line-height: 1.5;
        }
        .qt-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
          font-size: 11px;
          color: #9ca3af;
          text-transform: uppercase;
          letter-spacing: 0.4px;
        }
        .qt-actions { display: flex; gap: 6px; }
        .qt-icon-btn {
          background: #1f2937;
          color: #d1d5db;
          border: 1px solid #374151;
          border-radius: 5px;
          padding: 2px 7px;
          font-size: 11px;
          cursor: pointer;
        }
        .qt-icon-btn:hover { background: #374151; color: #fff; }
        .qt-result {
          white-space: pre-wrap;
          word-break: break-word;
          max-height: 220px;
          overflow-y: auto;
        }
        .qt-dict {
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid #1f2937;
          font-size: 12px;
          color: #9ca3af;
        }
        .qt-dict-pos { color: #60a5fa; font-weight: 600; margin-right: 4px; }
        .qt-err { color: #f87171; }
      </style>
      <div id="qt-container" class="qt-wrap"></div>
    `;

    (document.body || document.documentElement).appendChild(hostEl);
    return shadowRoot;
  }

  function clearUI() {
    if (!shadowRoot) return;
    const container = shadowRoot.getElementById("qt-container");
    if (container) container.innerHTML = "";
  }

  function positionContainer(container, rect, approxWidth = 320) {
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect ? rect.left : vw / 2 - approxWidth / 2;
    let top = rect ? rect.bottom + margin : 24;

    if (left + approxWidth > vw - margin) {
      left = Math.max(margin, vw - approxWidth - margin);
    }
    if (left < margin) left = margin;

    if (top + 180 > vh && rect && rect.top > 180) {
      top = Math.max(margin, rect.top - 160);
    }

    container.style.left = `${Math.round(left)}px`;
    container.style.top = `${Math.round(top)}px`;
  }

  function showTranslateButton(text, rect) {
    const root = ensureHost();
    const container = root.getElementById("qt-container");
    positionContainer(container, rect, 90);

    container.innerHTML = `<button class="qt-btn" id="qt-trigger">Dịch</button>`;
    root.getElementById("qt-trigger").addEventListener("click", (e) => {
      e.stopPropagation();
      requestAndShowTranslation(text, rect);
    });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function requestAndShowTranslation(text, rect) {
    const root = ensureHost();
    const container = root.getElementById("qt-container");
    positionContainer(container, rect, 320);

    container.innerHTML = `
      <div class="qt-card">
        <div class="qt-header">
          <span>Đang dịch...</span>
          <button class="qt-icon-btn" id="qt-close">✕</button>
        </div>
        <div class="qt-result">...</div>
      </div>
    `;
    root.getElementById("qt-close").addEventListener("click", clearUI);

    chrome.runtime.sendMessage({ action: "TRANSLATE", text }, (res) => {
      if (!root.getElementById("qt-container")?.innerHTML) return;

      if (chrome.runtime.lastError || !res?.ok) {
        const errMsg = chrome.runtime.lastError?.message || res?.error || "Không thể dịch";
        container.innerHTML = `
          <div class="qt-card">
            <div class="qt-header">
              <span>Lỗi</span>
              <button class="qt-icon-btn" id="qt-close">✕</button>
            </div>
            <div class="qt-result qt-err">${escapeHtml(errMsg)}</div>
          </div>
        `;
        root.getElementById("qt-close").addEventListener("click", clearUI);
        return;
      }

      const dictHtml = res.dict?.length
        ? `<div class="qt-dict">${res.dict
            .map((d) => `<div><span class="qt-dict-pos">${escapeHtml(d.pos)}:</span>${escapeHtml(d.terms.join(", "))}</div>`)
            .join("")}</div>`
        : "";

      container.innerHTML = `
        <div class="qt-card">
          <div class="qt-header">
            <span>${escapeHtml(res.detectedLang)} → ${escapeHtml(res.targetLang)}</span>
            <div class="qt-actions">
              <button class="qt-icon-btn" id="qt-copy">Copy</button>
              <button class="qt-icon-btn" id="qt-close">✕</button>
            </div>
          </div>
          <div class="qt-result">${escapeHtml(res.translatedText)}</div>
          ${dictHtml}
        </div>
      `;

      const copyBtn = root.getElementById("qt-copy");
      copyBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(res.translatedText).then(() => {
          copyBtn.textContent = "Đã copy";
          setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
        });
      });
      root.getElementById("qt-close").addEventListener("click", clearUI);
    });
  }

  document.addEventListener("mouseup", (e) => {
    if (hostEl && (e.target === hostEl || hostEl.contains(e.target))) return;

    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : "";
      if (!text || text.length > 2000) {
        clearUI();
        return;
      }

      const range = sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      const rect = range ? range.getBoundingClientRect() : null;
      if (!rect || (rect.width === 0 && rect.height === 0)) return;

      lastSelection = text;
      lastRect = rect;
      showTranslateButton(text, rect);
    }, 10);
  });

  document.addEventListener("mousedown", (e) => {
    if (hostEl && (e.target === hostEl || hostEl.contains(e.target))) return;
    clearUI();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clearUI();
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.action === "SHOW_TRANSLATION_FROM_MENU" && message.text) {
      const sel = window.getSelection();
      const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      const rect = range ? range.getBoundingClientRect() : lastRect;
      requestAndShowTranslation(message.text || lastSelection, rect);
    }
  });
})();
