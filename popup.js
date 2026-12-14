const targetLangEl = document.getElementById("target-lang");
const inputEl = document.getElementById("input-text");
const translateBtn = document.getElementById("translate-btn");
const copyBtn = document.getElementById("copy-btn");
const outputBox = document.getElementById("output-box");
const outputMeta = document.getElementById("output-meta");
const outputText = document.getElementById("output-text");

chrome.storage.sync.get({ targetLang: "vi" }, ({ targetLang }) => {
  targetLangEl.value = targetLang || "vi";
});

targetLangEl.addEventListener("change", () => {
  chrome.storage.sync.set({ targetLang: targetLangEl.value });
});

function runTranslate() {
  const text = inputEl.value.trim();
  if (!text) return;

  translateBtn.disabled = true;
  translateBtn.textContent = "Đang dịch...";
  copyBtn.disabled = true;

  chrome.runtime.sendMessage(
    { action: "TRANSLATE", text, targetLang: targetLangEl.value },
    (res) => {
      translateBtn.disabled = false;
      translateBtn.textContent = "Dịch ngay";
      outputBox.classList.remove("hidden");

      if (chrome.runtime.lastError || !res?.ok) {
        outputMeta.textContent = "Lỗi";
        outputText.textContent =
          chrome.runtime.lastError?.message || res?.error || "Không thể dịch";
        return;
      }

      outputMeta.textContent = `${res.detectedLang} → ${res.targetLang}`;
      outputText.textContent = res.translatedText;
      copyBtn.disabled = false;
    }
  );
}

translateBtn.addEventListener("click", runTranslate);

inputEl.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    runTranslate();
  }
});

copyBtn.addEventListener("click", () => {
  const text = outputText.textContent;
  if (!text) return;
  navigator.clipboard?.writeText(text).then(() => {
    copyBtn.textContent = "Đã copy";
    setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
  });
});
