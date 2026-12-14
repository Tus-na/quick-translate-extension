const DEFAULT_TARGET_LANG = "vi";

async function getTargetLang() {
  const { targetLang } = await chrome.storage.sync.get({ targetLang: DEFAULT_TARGET_LANG });
  return targetLang || DEFAULT_TARGET_LANG;
}

async function translateText(text, targetLang, sourceLang = "auto") {
  const tl = targetLang || (await getTargetLang());
  const url =
    `https://translate.googleapis.com/translate_a/single` +
    `?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(tl)}` +
    `&dt=t&dt=bd&q=${encodeURIComponent(text)}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = await res.json();
  const translatedText = Array.isArray(data[0])
    ? data[0].map((part) => part?.[0] ?? "").join("")
    : "";

  const detectedLang = data[2] || sourceLang;

  // Dictionary entries for single words/short phrases (if returned)
  const dict = Array.isArray(data[1])
    ? data[1].slice(0, 3).map((entry) => ({
        pos: entry[0],
        terms: Array.isArray(entry[1]) ? entry[1].slice(0, 4) : []
      }))
    : [];

  return { translatedText, detectedLang, targetLang: tl, dict };
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "quick-translate-selection",
    title: "Dịch \"%s\"",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== "quick-translate-selection" || !tab?.id || !info.selectionText) {
    return;
  }
  chrome.tabs.sendMessage(tab.id, {
    action: "SHOW_TRANSLATION_FROM_MENU",
    text: info.selectionText.trim()
  }).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.action !== "TRANSLATE") {
    return false;
  }

  const text = (message.text || "").trim();
  if (!text) {
    sendResponse({ ok: false, error: "Không có nội dung để dịch." });
    return false;
  }

  translateText(text, message.targetLang, message.sourceLang || "auto")
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((err) => sendResponse({ ok: false, error: err?.message || "Lỗi kết nối Google Translate" }));

  return true; // Keep channel open for async response
});
