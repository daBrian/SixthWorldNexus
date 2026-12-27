/**
 * Sixth World Nexus — PWA Manager & Hosted Lazy-Load Registry (Post-1.0 Fas 1, 1.6)
 *
 * Exponerar två moduler på window utan externa beroenden:
 *  1. window.SR5PwaManager:
 *     - Registrerar ./sw.js ENDAST under https: eller localhost/127.0.0.1.
 *     - Strikt no-op under file:/// (inga konsolfel i nedladdat enfils-läge).
 *     - Fångar beforeinstallprompt och exponerar install-status för Dashboard.
 *  2. window.SR5LazyLoader:
 *     - Modulregister för valfria tunga framtida moduler (SVG-siluetter, wiki-editor, kartor).
 *     - I single-file-bygge (window.__SWN_SINGLE_FILE__ === true) eller när global redan finns:
 *       löser direkt utan nätverksanrop.
 *     - I hostat GitHub Pages-läge: laddar relativt lokalt skript en gång (deduplicerat) och
 *       fallerar stängt (fail-closed) vid okänt modul-ID eller extern URL.
 */
(function () {
  "use strict";

  const SW_URL = "./sw.js";
  const SW_SCOPE = "./";

  const pwaState = {
    initialized: false,
    registered: false,
    updateAvailable: false,
    deferredPrompt: null,
    registration: null,
    listeners: []
  };

  function isSupportedContext(loc, nav) {
    const l = loc || (typeof location !== "undefined" ? location : null);
    const n = nav || (typeof navigator !== "undefined" ? navigator : null);
    if (!l || !n || !("serviceWorker" in n)) return false;
    if (l.protocol === "https:") return true;
    if (l.protocol === "http:" && (l.hostname === "localhost" || l.hostname === "127.0.0.1")) {
      return true;
    }
    return false;
  }

  function isStandalone(win) {
    const w = win || (typeof window !== "undefined" ? window : null);
    if (!w) return false;
    try {
      if (typeof w.matchMedia === "function" && w.matchMedia("(display-mode: standalone)").matches) {
        return true;
      }
      if (w.navigator && w.navigator.standalone === true) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isSingleFileBuild() {
    return Boolean(typeof window !== "undefined" && window.__SWN_SINGLE_FILE__ === true);
  }

  function notifyStatusChange() {
    const snap = getStatus();
    for (const fn of pwaState.listeners) {
      try {
        fn(snap);
      } catch (_) {}
    }
    try {
      if (typeof window !== "undefined" && window.AppStore && typeof window.AppStore.update === "function") {
        window.AppStore.update(() => {});
      }
    } catch (_) {}
  }

  function canInstall() {
    if (!isSupportedContext()) return false;
    if (isStandalone()) return false;
    return Boolean(pwaState.deferredPrompt);
  }

  function getStatus() {
    const proto = typeof location !== "undefined" && location ? String(location.protocol || "") : "";
    return {
      protocol: proto,
      supported: isSupportedContext(),
      singleFile: isSingleFileBuild(),
      standalone: isStandalone(),
      registered: pwaState.registered,
      canInstall: canInstall(),
      updateAvailable: pwaState.updateAvailable,
      swUrl: SW_URL
    };
  }

  async function init() {
    if (pwaState.initialized) {
      return { registered: pwaState.registered, reason: pwaState.registered ? "already_initialized" : "unsupported_protocol" };
    }
    pwaState.initialized = true;

    if (!isSupportedContext()) {
      return { registered: false, reason: "unsupported_protocol" };
    }

    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("beforeinstallprompt", (event) => {
        if (event && typeof event.preventDefault === "function") {
          event.preventDefault();
        }
        pwaState.deferredPrompt = event;
        notifyStatusChange();
      });

      window.addEventListener("appinstalled", () => {
        pwaState.deferredPrompt = null;
        notifyStatusChange();
      });
    }

    try {
      const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
      pwaState.registration = reg;
      pwaState.registered = true;

      if (reg && typeof reg.addEventListener === "function") {
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing || typeof installing.addEventListener !== "function") return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              pwaState.updateAvailable = true;
              notifyStatusChange();
            }
          });
        });
      }
      notifyStatusChange();
      return { registered: true, scope: (reg && reg.scope) || SW_SCOPE };
    } catch (err) {
      return { registered: false, reason: "register_failed", error: err && err.message ? err.message : String(err) };
    }
  }

  async function promptInstall() {
    if (!canInstall() || !pwaState.deferredPrompt) {
      return { ok: false, reason: "no_install_prompt" };
    }
    const promptEvent = pwaState.deferredPrompt;
    pwaState.deferredPrompt = null;
    try {
      if (typeof promptEvent.prompt === "function") {
        await promptEvent.prompt();
      }
      const choice = promptEvent.userChoice ? await promptEvent.userChoice : { outcome: "dismissed" };
      notifyStatusChange();
      return { ok: true, outcome: (choice && choice.outcome) || "dismissed" };
    } catch (err) {
      notifyStatusChange();
      return { ok: false, reason: "prompt_failed", error: err && err.message ? err.message : String(err) };
    }
  }

  function applyUpdate() {
    const waiting = pwaState.registration && pwaState.registration.waiting;
    if (waiting && typeof waiting.postMessage === "function") {
      waiting.postMessage({ type: "SKIP_WAITING" });
      if (typeof location !== "undefined" && typeof location.reload === "function") {
        location.reload();
      }
      return true;
    }
    return false;
  }

  function onStatusChange(fn) {
    if (typeof fn !== "function") return () => {};
    pwaState.listeners.push(fn);
    return () => {
      const idx = pwaState.listeners.indexOf(fn);
      if (idx >= 0) pwaState.listeners.splice(idx, 1);
    };
  }

  // =========================================================================
  // SR5LazyLoader — On-demand laddning för hostade valfria moduler (1.6.3)
  // =========================================================================
  const moduleRegistry = new Map();
  const inflightLoads = new Map();
  const loadedModules = new Set();

  let customScriptLoader = null;

  function isExternalScriptUrl(url) {
    return /^(?:https?:|\/\/|data:|blob:|javascript:)/i.test(String(url || "").trim());
  }

  function defaultScriptLoader(url) {
    return new Promise((resolve, reject) => {
      if (typeof document === "undefined" || !document.head || typeof document.createElement !== "function") {
        reject(new Error(`Cannot load script ${url} without a DOM environment.`));
        return;
      }
      const script = document.createElement("script");
      script.src = url;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load module script: ${url}`));
      document.head.appendChild(script);
    });
  }

  function register(moduleId, descriptor) {
    const id = String(moduleId || "").trim();
    if (!id) throw new Error("SR5LazyLoader.register requires a non-empty moduleId.");
    if (!descriptor || typeof descriptor.url !== "string" || !descriptor.url.trim()) {
      throw new Error(`SR5LazyLoader.register(${id}) requires a relative url.`);
    }
    const cleanUrl = descriptor.url.trim();
    if (isExternalScriptUrl(cleanUrl)) {
      throw new Error(`SR5LazyLoader rejects external URL (${cleanUrl}); only local relative paths are allowed.`);
    }
    moduleRegistry.set(id, {
      moduleId: id,
      url: cleanUrl,
      globalName: descriptor.globalName ? String(descriptor.globalName) : null,
      sizeHintKb: Number(descriptor.sizeHintKb || 0)
    });
  }

  function listModules() {
    const out = [];
    for (const entry of moduleRegistry.values()) {
      let status = "idle";
      if (entry.globalName && typeof window !== "undefined" && window[entry.globalName]) {
        status = "loaded";
      } else if (loadedModules.has(entry.moduleId)) {
        status = "loaded";
      } else if (isSingleFileBuild()) {
        status = "inlined";
      } else if (inflightLoads.has(entry.moduleId)) {
        status = "loading";
      }
      out.push({
        moduleId: entry.moduleId,
        url: entry.url,
        globalName: entry.globalName,
        sizeHintKb: entry.sizeHintKb,
        status
      });
    }
    return out;
  }

  function ensureModule(moduleId) {
    const id = String(moduleId || "").trim();
    const entry = moduleRegistry.get(id);
    if (!entry) {
      return Promise.reject(new Error(`Unknown lazy module: ${id || "(empty)"}`));
    }

    if (entry.globalName && typeof window !== "undefined" && window[entry.globalName]) {
      loadedModules.add(id);
      return Promise.resolve({ loaded: true, mode: "already_loaded", moduleId: id });
    }

    if (loadedModules.has(id)) {
      return Promise.resolve({ loaded: true, mode: "already_loaded", moduleId: id });
    }

    if (isSingleFileBuild()) {
      return Promise.resolve({ loaded: true, mode: "inlined", moduleId: id });
    }

    if (inflightLoads.has(id)) {
      return inflightLoads.get(id);
    }

    const loader = customScriptLoader || defaultScriptLoader;
    const p = Promise.resolve()
      .then(() => loader(entry.url, entry))
      .then(() => {
        loadedModules.add(id);
        inflightLoads.delete(id);
        return { loaded: true, mode: "lazy_script", moduleId: id };
      })
      .catch((err) => {
        inflightLoads.delete(id);
        throw err;
      });

    inflightLoads.set(id, p);
    return p;
  }

  function setScriptLoader(fn) {
    customScriptLoader = typeof fn === "function" ? fn : null;
  }

  function resetForTest() {
    moduleRegistry.clear();
    inflightLoads.clear();
    loadedModules.clear();
    customScriptLoader = null;
  }

  if (typeof window !== "undefined") {
    window.SR5PwaManager = {
      isSupportedContext,
      isStandalone,
      isSingleFileBuild,
      init,
      canInstall,
      promptInstall,
      applyUpdate,
      getStatus,
      onStatusChange
    };

    window.SR5LazyLoader = {
      register,
      listModules,
      ensureModule,
      setScriptLoader,
      resetForTest
    };

    // Initiera PWA säkert efter DOMContentLoaded i riktig webbläsare (no-op under file:///)
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("DOMContentLoaded", () => {
        init();
      });
    }
  }
})();
