import { I18N, SUPPORTED_LANGS } from "./i18n.js";

const SUPPORT_EMAIL = "speedbaby@foxmail.com";
const LANG_STORAGE_KEY = "wha-lang";
const SCHEME_STORAGE_KEY = "color-scheme";

const langSelect = document.getElementById("langSelect");
const themeToggle = document.getElementById("themeToggle");
const copyEmailBtn = document.getElementById("copyEmailBtn");
const toastEl = document.getElementById("toast");
const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const descMeta = document.querySelector('meta[name="description"]');

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const getSystemScheme = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function safeStorageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function runWithTransition(updateFn) {
  if (typeof document.startViewTransition === "function" && !prefersReducedMotion()) {
    document.startViewTransition(updateFn);
  } else {
    updateFn();
  }
}

function normalizeLang(raw) {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (SUPPORTED_LANGS.includes(trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  if (lower === "zh-hk" || lower.startsWith("zh-hk") || lower.startsWith("zh-mo") || lower.includes("hant-hk")) {
    return "zh-HK";
  }
  if (lower === "zh-tw" || lower.startsWith("zh-tw") || lower.includes("hant")) {
    return "zh-Hant";
  }
  if (lower.startsWith("zh")) return "zh-Hans";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("ru")) return "ru";
  if (lower.startsWith("ar")) return "ar";
  if (lower.startsWith("en")) return "en";
  return null;
}

function detectInitialLang() {
  const stored = normalizeLang(safeStorageGet(LANG_STORAGE_KEY));
  if (stored) return stored;

  const list =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || "en"];

  for (const candidate of list) {
    const matched = normalizeLang(candidate);
    if (matched) return matched;
  }
  return "en";
}

let currentLang = detectInitialLang();

function applyLang(lang, { persist = false, animate = false } = {}) {
  const resolved = normalizeLang(lang) || "en";
  const dict = I18N[resolved] || I18N.en;

  const updateDom = () => {
    currentLang = resolved;
    document.documentElement.lang = resolved;
    document.documentElement.dir = resolved === "ar" ? "rtl" : "ltr";

    if (langSelect && langSelect.value !== resolved) {
      langSelect.value = resolved;
    }

    if (dict["meta.title"]) {
      document.title = dict["meta.title"];
    }
    if (descMeta && dict["meta.description"]) {
      descMeta.setAttribute("content", dict["meta.description"]);
    }

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
        el.textContent = dict[key];
      }
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
        el.setAttribute("aria-label", dict[key]);
      }
    });
  };

  if (persist) {
    safeStorageSet(LANG_STORAGE_KEY, resolved);
  }

  if (animate) {
    runWithTransition(updateDom);
  } else {
    updateDom();
  }
}

/* Two-state color-scheme toggle following modern-web-guidance */
function applyColorScheme(contentValue) {
  if (!colorSchemeMeta) return;
  const valid = contentValue === "light" || contentValue === "dark" ? contentValue : "light dark";
  colorSchemeMeta.setAttribute("content", valid);
}

function toggleColorScheme() {
  const stored = safeStorageGet(SCHEME_STORAGE_KEY);
  const system = getSystemScheme();
  const rendered = stored === "light" || stored === "dark" ? stored : system;
  const target = rendered === "dark" ? "light" : "dark";

  const apply = () => {
    if (target !== system) {
      safeStorageSet(SCHEME_STORAGE_KEY, target);
      applyColorScheme(target);
    } else {
      safeStorageRemove(SCHEME_STORAGE_KEY);
      applyColorScheme("light dark");
    }
  };

  runWithTransition(apply);
}

/* Copy email with toast feedback */
let toastTimer = null;

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.setAttribute("data-visible", "true");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.setAttribute("data-visible", "false");
  }, 2400);
}

async function copySupportEmail() {
  const dict = I18N[currentLang] || I18N.en;
  let copied = false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    try {
      const input = document.createElement("textarea");
      input.value = SUPPORT_EMAIL;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      copied = document.execCommand("copy");
      document.body.removeChild(input);
    } catch {
      copied = false;
    }
  }

  if (copied) {
    showToast(dict["support.copied"] || SUPPORT_EMAIL);
  } else {
    showToast(SUPPORT_EMAIL);
  }
}

/* Silent OnlineAppId.txt verification (offline-safe, never hides or breaks cards) */
async function verifyOnlineAppIds() {
  try {
    const res = await fetch("./OnlineAppId.txt", { cache: "no-cache" });
    if (!res.ok) return;
    const text = await res.text();
    const ids = new Set(
      text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => /^\d+$/.test(line))
    );
    if (ids.size === 0) return;

    document.querySelectorAll("[data-app-id]").forEach((card) => {
      const id = card.getAttribute("data-app-id");
      if (id && ids.has(id)) {
        card.setAttribute("data-online", "true");
      }
    });
  } catch {
    // Offline or file protocol fallback: keep all cards displayed intact
  }
}

/* Graceful icon fallback if any local PNG fails to load */
function bindImageFallbacks() {
  document.querySelectorAll(".app-icon-wrap img, .flagship-icon img").forEach((img) => {
    img.addEventListener("error", () => {
      const parent = img.parentElement;
      if (!parent) return;
      const fallback = document.createElement("span");
      fallback.className = "app-icon-fallback";
      fallback.textContent = (img.alt || "W").trim().charAt(0).toUpperCase();
      img.replaceWith(fallback);
    });
  });
}

/* Event bindings */
if (langSelect) {
  langSelect.addEventListener("change", () => {
    applyLang(langSelect.value, { persist: true, animate: true });
  });
}

if (themeToggle) {
  themeToggle.addEventListener("click", toggleColorScheme);
}

if (copyEmailBtn) {
  copyEmailBtn.addEventListener("click", copySupportEmail);
}

window.addEventListener("storage", (event) => {
  if (event.key === SCHEME_STORAGE_KEY) {
    applyColorScheme(event.newValue || "light dark");
  } else if (event.key === LANG_STORAGE_KEY && event.newValue) {
    applyLang(event.newValue, { persist: false, animate: false });
  }
});

/* Initial hydration */
applyLang(currentLang, { persist: false, animate: false });
bindImageFallbacks();
verifyOnlineAppIds();
