// @ts-check
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function isExternalUrl(ref) {
  return /^(?:https?:|data:|blob:|\/\/)/i.test(ref.trim());
}

function resolveLocalAsset(baseDir, ref) {
  const cleanRef = decodeURIComponent(ref.split(/[?#]/)[0].trim());
  const absPath = path.resolve(baseDir, cleanRef);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Saknad lokal resurs i SixthWorldNexus_App.html: ${ref} (sökte ${absPath})`);
  }
  return absPath;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".woff2") return "font/woff2";
  if (ext === ".woff") return "font/woff";
  if (ext === ".ttf") return "font/ttf";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}

function minifyCss(cssText) {
  return cssText
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s*\r?\n\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .trim();
}

function inlineCssAssets(cssText, cssAbsPath) {
  const cssDir = path.dirname(cssAbsPath);
  let inlinedAssets = 0;
  const rewritten = cssText.replace(
    /url\(\s*(["']?)([^)"']+)\1\s*\)/gi,
    (fullMatch, _quote, assetRef) => {
      const trimmed = assetRef.trim();
      if (!trimmed || isExternalUrl(trimmed) || trimmed.startsWith("#")) {
        return fullMatch;
      }
      const cleanRef = decodeURIComponent(trimmed.split(/[?#]/)[0]);
      const assetAbs = path.resolve(cssDir, cleanRef);
      if (!fs.existsSync(assetAbs)) {
        throw new Error(`Saknad CSS-resurs refererad i ${cssAbsPath}: ${assetRef} (sökte ${assetAbs})`);
      }
      const b64 = fs.readFileSync(assetAbs).toString("base64");
      const mime = getMimeType(assetAbs);
      inlinedAssets += 1;
      return `url(data:${mime};base64,${b64})`;
    }
  );
  return { css: minifyCss(rewritten), inlinedAssets };
}

/**
 * Kodar flera JS-filer till ett längdprefixerat textformat utan JSON-escaping-overhead.
 * Format per post: `/*@SWN_FILE:<src>:<utf16CharLen>*\/\n<code>\n`
 * @param {Array<{ src: string, code: string }>} entries
 * @returns {string}
 */
export function encodeManifest(entries) {
  const parts = [];
  for (const entry of entries) {
    parts.push(`/*@SWN_FILE:${entry.src}:${entry.code.length}*/\n${entry.code}\n`);
  }
  return parts.join("");
}

/**
 * Avkodar längdprefixerat manifest tillbaka till exakta `{ src, code }`-poster.
 * @param {string} text
 * @returns {Array<{ src: string, code: string }>}
 */
export function decodeManifest(text) {
  const entries = [];
  let pos = 0;
  const len = text.length;
  while (pos < len) {
    const nl = text.indexOf("\n", pos);
    if (nl === -1) throw new Error("Korrupt SWN-manifest: saknar header-radbrytning.");
    const header = text.slice(pos, nl);
    const m = /^\/\*@SWN_FILE:(.+):(\d+)\*\/$/.exec(header);
    if (!m) throw new Error(`Korrupt SWN-manifest-header vid offset ${pos}: ${header.slice(0, 64)}`);
    const src = m[1];
    const charLen = Number(m[2]);
    const codeStart = nl + 1;
    const codeEnd = codeStart + charLen;
    if (codeEnd > len) {
      throw new Error(`Korrupt SWN-manifest: filen ${src} trunkerad (förväntade ${charLen} tecken).`);
    }
    entries.push({ src, code: text.slice(codeStart, codeEnd) });
    pos = codeEnd;
    if (pos < len && text[pos] === "\n") pos += 1;
  }
  return entries;
}

/**
 * Bestämmer vilken komprimerad chunk ett skript hör till (bevarar exakt körningsordning).
 * @param {string} src
 * @param {boolean} seenV2Engine
 * @returns {string}
 */
function classifyScriptChunk(src, seenV2Engine) {
  if (src === "app/database/sr5_database.js") return "sr5_database";
  if (src === "engine/v2_calculator_bundle.js") return "v2_calculator_bundle";
  if (src.startsWith("app/engine/")) return seenV2Engine ? "app_engine_post" : "app_engine_pre";
  return "app_ui";
}

/**
 * Extraherar alla inbäddade gzip+base64-chunks ur en byggd dist/SixthWorldNexus.html.
 * Används av CI-paritetsguarden och tester.
 * @param {string} html
 */
export function extractCompressedChunks(html) {
  /** @type {Array<{ id: string, format: string, src: string, count: number, sha256: string, rawBytes: number, gzipBytes: number, b64Bytes: number, base64: string }>} */
  const chunks = [];
  const re = /<script\b([^>]*\btype=["']application\/x-swn-gzip["'][^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html)) !== null) {
    const attrs = match[1];
    const base64 = match[2].trim();
    const getAttr = (name) => {
      const m = new RegExp(`\\b${name}=["']([^"']*)["']`, "i").exec(attrs);
      return m ? m[1] : "";
    };
    chunks.push({
      id: getAttr("data-swn-chunk"),
      format: getAttr("data-swn-format"),
      src: getAttr("data-swn-src"),
      count: Number(getAttr("data-swn-count") || "1"),
      sha256: getAttr("data-swn-sha256"),
      rawBytes: Number(getAttr("data-swn-raw-bytes") || "0"),
      gzipBytes: Number(getAttr("data-swn-gzip-bytes") || "0"),
      b64Bytes: Number(getAttr("data-swn-b64-bytes") || "0"),
      base64
    });
  }
  return chunks;
}

/**
 * Genererar den fristående offline-bootloadern för gzip-komprimerat enfilsbygge.
 * - Dekomprimerar med webbläsarens inbyggda DecompressionStream("gzip")
 * - Verifierar SHA-256 på varje chunk (WebCrypto + ren JS FIPS 180-4 fallback för file:/// och LAN HTTP)
 * - Fail-closed: vid saknad DecompressionStream, korrupt ström eller SHA-256-avvikelse avbryts laddningen helt
 */
function buildGzipBootLoaderScript() {
  return `<script data-swn-runtime="gzip-boot-loader">
(function() {
  "use strict";
  const bootStart = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  let nativeDomReadyFired = (document.readyState !== "loading");
  if (!nativeDomReadyFired) {
    document.addEventListener("DOMContentLoaded", function() { nativeDomReadyFired = true; }, { once: true });
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showBootFailure(code, title, detail) {
    window.__SWN_BOOT_FAILED__ = { code: code, title: title, detail: detail };
    const html =
      '<div id="swn-boot-error" role="alert" style="max-width:720px;margin:48px auto;padding:24px;border:2px solid #ef4444;border-radius:12px;background:#161217;color:#f8fafc;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;line-height:1.5;">' +
        '<div style="color:#f87171;font-weight:700;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;">SIXTH WORLD NEXUS // FAIL-CLOSED BOOT HALT</div>' +
        '<h1 style="margin:8px 0 12px;font-size:18px;color:#fff;">' + esc(title) + '</h1>' +
        '<div style="font-size:12px;color:#cbd5e1;margin-bottom:12px;">Error code: <strong>' + esc(code) + '</strong></div>' +
        '<pre style="white-space:pre-wrap;word-break:break-word;background:#0b0a0d;padding:12px;border-radius:8px;border:1px solid #334155;font-size:11px;color:#fca5a5;">' + esc(detail) + '</pre>' +
        '<p style="margin-top:12px;font-size:12px;color:#94a3b8;">Startup was halted intentionally (fail-closed) to prevent running with corrupted or incomplete SR5 rule data. Re-download a clean copy of SixthWorldNexus.html or use a modern Chromium, Firefox, or Safari browser.</p>' +
      '</div>';
    const root = document.getElementById("app-root");
    if (root) root.innerHTML = html;
    else if (document.body) document.body.innerHTML = html;
  }

  // Ren JS FIPS 180-4 SHA-256 fallback (för file:/// eller LAN http:// där crypto.subtle kan saknas)
  function sha256PureJsHex(bytes) {
    const K = new Uint32Array([
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ]);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000);
    const bitLenLo = (bytes.length * 8) >>> 0;
    const paddedLen = ((bytes.length + 9 + 63) & ~63);
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, bitLenHi, false);
    view.setUint32(paddedLen - 4, bitLenLo, false);
    const w = new Uint32Array(64);
    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const hs = [h0, h1, h2, h3, h4, h5, h6, h7];
    let out = "";
    for (let i = 0; i < 8; i++) out += hs[i].toString(16).padStart(8, "0");
    return out;
  }

  async function sha256Hex(bytes) {
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
      try {
        const digest = await window.crypto.subtle.digest("SHA-256", bytes);
        const arr = new Uint8Array(digest);
        let hex = "";
        for (let i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, "0");
        return hex;
      } catch (_e) {
        // Faller tillbaka till ren JS SHA-256 om subtle kastar i osäker kontext
      }
    }
    return sha256PureJsHex(bytes);
  }

  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function gunzipBytes(gzBytes) {
    const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  function decodeManifestRuntime(text) {
    const entries = [];
    let pos = 0;
    const len = text.length;
    while (pos < len) {
      const nl = text.indexOf("\\n", pos);
      if (nl === -1) throw new Error("Corrupt SWN manifest: missing header newline.");
      const header = text.slice(pos, nl);
      const m = /^\\/\\*@SWN_FILE:(.+):(\\d+)\\*\\/$/.exec(header);
      if (!m) throw new Error("Corrupt SWN manifest header at offset " + pos);
      const src = m[1];
      const charLen = Number(m[2]);
      const start = nl + 1;
      const end = start + charLen;
      if (end > len) throw new Error("Truncated SWN manifest entry: " + src);
      entries.push({ src: src, code: text.slice(start, end) });
      pos = end;
      if (pos < len && text[pos] === "\\n") pos += 1;
    }
    return entries;
  }

  function execScript(code, srcAttr) {
    const el = document.createElement("script");
    if (srcAttr) el.setAttribute("data-inlined-from", srcAttr);
    el.textContent = srcAttr ? (code + "\\n//# sourceURL=" + srcAttr) : code;
    (document.head || document.documentElement).appendChild(el);
  }

  async function boot() {
    if (typeof DecompressionStream !== "function") {
      showBootFailure(
        "BROWSER_UNSUPPORTED",
        "Browser lacks DecompressionStream('gzip')",
        "Sixth World Nexus uses native browser gzip decompression for its offline single-file bundle. Please open this file in Chrome/Edge 80+, Firefox 113+, or Safari 16.4+."
      );
      return;
    }

    const chunkEls = Array.from(document.querySelectorAll('script[type="application/x-swn-gzip"]'));
    if (chunkEls.length === 0) {
      showBootFailure("NO_CHUNKS", "No compressed payload chunks found", "The single-file HTML bundle is missing its application payload blocks.");
      return;
    }

    const decoder = new TextDecoder("utf-8");
    const metrics = { compressed: true, totalBootMs: 0, totalDecompressMs: 0, totalSha256Ms: 0, totalExecMs: 0, chunks: [] };
    const now = () => (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();

    for (let i = 0; i < chunkEls.length; i++) {
      const el = chunkEls[i];
      const id = el.getAttribute("data-swn-chunk") || ("chunk_" + i);
      const format = el.getAttribute("data-swn-format") || "single";
      const src = el.getAttribute("data-swn-src") || id;
      const expectedSha = (el.getAttribute("data-swn-sha256") || "").toLowerCase();
      const rawBytesExpected = Number(el.getAttribute("data-swn-raw-bytes") || "0");
      const gzipBytesExpected = Number(el.getAttribute("data-swn-gzip-bytes") || "0");
      const b64 = (el.textContent || "").trim();

      const t0 = now();
      let rawBytes;
      try {
        const gzBytes = base64ToUint8(b64);
        rawBytes = await gunzipBytes(gzBytes);
      } catch (e) {
        showBootFailure("GZIP_DECOMPRESS_ERROR", "Failed to decompress bundle chunk: " + id, String(e && (e.stack || e.message) || e));
        return;
      }
      const t1 = now();

      const actualSha = await sha256Hex(rawBytes);
      const t2 = now();

      if (!expectedSha || actualSha !== expectedSha) {
        showBootFailure(
          "SHA256_MISMATCH",
          "Integrity check failed for chunk: " + id,
          "Chunk: " + id + "\\nExpected SHA-256: " + expectedSha + "\\nActual SHA-256:   " + actualSha + "\\nDecompressed bytes: " + rawBytes.length
        );
        return;
      }

      const text = decoder.decode(rawBytes);
      try {
        if (format === "manifest") {
          const entries = decodeManifestRuntime(text);
          for (let j = 0; j < entries.length; j++) {
            execScript(entries[j].code, entries[j].src);
          }
        } else {
          execScript(text, src);
        }
      } catch (e) {
        showBootFailure("SCRIPT_EXEC_ERROR", "Error executing bundle chunk: " + id, String(e && (e.stack || e.message) || e));
        return;
      }
      const t3 = now();

      const decompressMs = Number((t1 - t0).toFixed(2));
      const sha256Ms = Number((t2 - t1).toFixed(2));
      const execMs = Number((t3 - t2).toFixed(2));
      metrics.totalDecompressMs += decompressMs;
      metrics.totalSha256Ms += sha256Ms;
      metrics.totalExecMs += execMs;
      metrics.chunks.push({
        id: id,
        format: format,
        files: Number(el.getAttribute("data-swn-count") || "1"),
        rawBytes: rawBytesExpected || rawBytes.length,
        gzipBytes: gzipBytesExpected,
        base64Bytes: b64.length,
        base64OverheadBytes: b64.length - gzipBytesExpected,
        decompressMs: decompressMs,
        sha256Ms: sha256Ms,
        execMs: execMs,
        sha256Ok: true
      });
      // Frigör base64-strängen ur DOM efter körning för lägre RAM-avtryck på mobil
      el.textContent = "";
    }

    const entryEl = document.querySelector('script[type="application/x-swn-boot-entry"]');
    if (entryEl) {
      try {
        execScript(entryEl.textContent || "", "SixthWorldNexus_App.html#boot-entry");
        entryEl.textContent = "";
      } catch (e) {
        showBootFailure("BOOT_ENTRY_ERROR", "Error running application bootstrap", String(e && (e.stack || e.message) || e));
        return;
      }
    }

    metrics.totalBootMs = Number((now() - bootStart).toFixed(2));
    metrics.totalDecompressMs = Number(metrics.totalDecompressMs.toFixed(2));
    metrics.totalSha256Ms = Number(metrics.totalSha256Ms.toFixed(2));
    metrics.totalExecMs = Number(metrics.totalExecMs.toFixed(2));
    window.__SWN_BOOT_METRICS__ = metrics;

    if (nativeDomReadyFired) {
      document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true, cancelable: false }));
    }
  }

  boot().catch(function(e) {
    showBootFailure("BOOT_UNCAUGHT", "Unexpected startup error", String(e && (e.stack || e.message) || e));
  });
})();
</script>`;
}

/**
 * Bygger dist/SixthWorldNexus.html (standard: gzip-komprimerat enfilsbygge med SHA-256).
 * @param {{ gzip?: boolean, outPath?: string, quiet?: boolean }} [options]
 */
export function buildAppDist(options = {}) {
  const useGzip = options.gzip !== false;
  const startMs = Date.now();
  const srcHtmlPath = path.join(ROOT, "SixthWorldNexus_App.html");
  if (!fs.existsSync(srcHtmlPath)) {
    throw new Error(`Hittade inte ${srcHtmlPath}`);
  }

  let html = fs.readFileSync(srcHtmlPath, "utf8");
  let inlinedCssCount = 0;
  let inlinedAssetCount = 0;
  let inlinedJsCount = 0;

  // Bädda in lokala stylesheets (<link rel="stylesheet" href="...">) samt favicon (<link rel="icon" href="...">)
  html = html.replace(
    /<link\b([^>]*?)\bhref=["']([^"']+)["']([^>]*?)\/?>/gi,
    (fullMatch, before, href, after) => {
      const attrs = `${before} ${after}`;
      if (isExternalUrl(href)) {
        return fullMatch;
      }
      if (/\brel=["'][^"']*icon[^"']*["']/i.test(attrs)) {
        const absPath = resolveLocalAsset(ROOT, href);
        const b64 = fs.readFileSync(absPath).toString("base64");
        const mime = getMimeType(absPath);
        inlinedAssetCount += 1;
        return `<link${before}href="data:${mime};base64,${b64}"${after}>`;
      }
      if (!/\brel=["'][^"']*stylesheet[^"']*["']/i.test(attrs)) {
        return fullMatch;
      }
      const absPath = resolveLocalAsset(ROOT, href);
      const rawCss = fs.readFileSync(absPath, "utf8");
      const { css: resolvedCss, inlinedAssets } = inlineCssAssets(rawCss, absPath);
      const css = resolvedCss.replace(/<\/style/gi, "<\\/style");
      inlinedCssCount += 1;
      inlinedAssetCount += inlinedAssets;
      return `<style data-inlined-from="${href}">\n${css}\n</style>`;
    }
  );

  // Bädda in lokala bilder (<img src="...">) som base64 data-URI
  html = html.replace(
    /<img\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*?)>/gi,
    (fullMatch, before, src, after) => {
      if (isExternalUrl(src)) {
        return fullMatch;
      }
      const absPath = resolveLocalAsset(ROOT, src);
      const b64 = fs.readFileSync(absPath).toString("base64");
      const mime = getMimeType(absPath);
      inlinedAssetCount += 1;
      return `<img${before}src="data:${mime};base64,${b64}"${after}>`;
    }
  );

  // Markera enfilsbygget så SR5LazyLoader och SR5PwaManager vet att alla moduler är inbäddade
  html = html.replace(
    /<head>/i,
    `<head>\n  <script data-swn-runtime="single-file">window.__SWN_SINGLE_FILE__ = true;</script>`
  );

  /** @type {Array<{ id: string, format: string, files: number, rawBytes: number, gzipBytes: number, base64Bytes: number, base64OverheadBytes: number, base64OverheadPct: number, netSavedBytes: number, netSavedPct: number, sha256: string }>} */
  const chunkReport = [];

  if (!useGzip) {
    // Okomprimerat läge (--no-gzip): bädda in lokala skript direkt
    html = html.replace(
      /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*?)>\s*<\/script>/gi,
      (fullMatch, _before, src) => {
        if (isExternalUrl(src)) {
          return fullMatch;
        }
        const absPath = resolveLocalAsset(ROOT, src);
        let js = fs.readFileSync(absPath, "utf8");
        js = js.replace(
          /(["'])(app\/assets\/brand\/[^"']+\.(?:svg|png|webp|jpg|jpeg))\1/gi,
          (_m, quote, assetRef) => {
            const assetAbs = resolveLocalAsset(ROOT, assetRef);
            const b64 = fs.readFileSync(assetAbs).toString("base64");
            const mime = getMimeType(assetAbs);
            inlinedAssetCount += 1;
            return `${quote}data:${mime};base64,${b64}${quote}`;
          }
        );
        js = js.replace(/<\/script/gi, "<\\/script");
        inlinedJsCount += 1;
        return `<script data-inlined-from="${src}">\n${js}\n</script>`;
      }
    );
  } else {
    // Gzip-komprimerat läge (standard): samla skript i ordningsbevarande chunks
    /** @type {Array<{ id: string, entries: Array<{ src: string, code: string }> }>} */
    const orderedChunks = [];
    let seenV2Engine = false;
    const PLACEHOLDER = "<!--__SWN_GZIP_CHUNKS__-->";
    let insertedPlaceholder = false;

    html = html.replace(
      /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*?)>\s*<\/script>/gi,
      (fullMatch, _before, src) => {
        if (isExternalUrl(src)) {
          return fullMatch;
        }
        const absPath = resolveLocalAsset(ROOT, src);
        let js = fs.readFileSync(absPath, "utf8");
        js = js.replace(
          /(["'])(app\/assets\/brand\/[^"']+\.(?:svg|png|webp|jpg|jpeg))\1/gi,
          (_m, quote, assetRef) => {
            const assetAbs = resolveLocalAsset(ROOT, assetRef);
            const b64 = fs.readFileSync(assetAbs).toString("base64");
            const mime = getMimeType(assetAbs);
            inlinedAssetCount += 1;
            return `${quote}data:${mime};base64,${b64}${quote}`;
          }
        );
        const chunkId = classifyScriptChunk(src, seenV2Engine);
        if (src === "engine/v2_calculator_bundle.js") seenV2Engine = true;
        let current = orderedChunks[orderedChunks.length - 1];
        if (!current || current.id !== chunkId) {
          current = { id: chunkId, entries: [] };
          orderedChunks.push(current);
        }
        current.entries.push({ src, code: js });
        inlinedJsCount += 1;
        if (!insertedPlaceholder) {
          insertedPlaceholder = true;
          return PLACEHOLDER;
        }
        return "";
      }
    );

    const chunkTags = [];
    for (const chunk of orderedChunks) {
      const isSingle = chunk.entries.length === 1;
      const format = isSingle ? "single" : "manifest";
      const payloadStr = isSingle ? chunk.entries[0].code : encodeManifest(chunk.entries);
      const rawBuf = Buffer.from(payloadStr, "utf8");
      const rawBytes = rawBuf.length;
      const sha256 = crypto.createHash("sha256").update(rawBuf).digest("hex");
      const gzBuf = zlib.gzipSync(rawBuf, { level: 9 });
      const gzipBytes = gzBuf.length;
      const b64 = gzBuf.toString("base64");
      const base64Bytes = Buffer.byteLength(b64, "utf8");
      const base64OverheadBytes = base64Bytes - gzipBytes;
      const base64OverheadPct = Number(((base64OverheadBytes / gzipBytes) * 100).toFixed(2));
      const netSavedBytes = rawBytes - base64Bytes;
      const netSavedPct = Number(((netSavedBytes / rawBytes) * 100).toFixed(2));

      chunkReport.push({
        id: chunk.id,
        format,
        files: chunk.entries.length,
        rawBytes,
        gzipBytes,
        base64Bytes,
        base64OverheadBytes,
        base64OverheadPct,
        netSavedBytes,
        netSavedPct,
        sha256
      });

      const srcAttr = isSingle ? ` data-swn-src="${chunk.entries[0].src}"` : "";
      chunkTags.push(
        `<script type="application/x-swn-gzip" data-swn-chunk="${chunk.id}" data-swn-format="${format}"${srcAttr} data-swn-count="${chunk.entries.length}" data-swn-sha256="${sha256}" data-swn-raw-bytes="${rawBytes}" data-swn-gzip-bytes="${gzipBytes}" data-swn-b64-bytes="${base64Bytes}">${b64}</script>`
      );
    }

    html = html.replace(PLACEHOLDER, chunkTags.join("\n  "));

    // Skjut upp inline boot-skriptet i <body> tills alla gzip-chunks dekomprimerats och verifierats
    const bootEntryRe = /<script>([\s\S]*?window\.SWNShell\s*=[\s\S]*?)<\/script>/i;
    if (!bootEntryRe.test(html)) {
      throw new Error("Kunde inte hitta inline SWNShell boot-skript i SixthWorldNexus_App.html.");
    }
    html = html.replace(bootEntryRe, '<script type="application/x-swn-boot-entry">$1</script>');

    // Injicera fail-closed async gzip-bootloader precis före </body>
    html = html.replace(/<\/body>/i, `${buildGzipBootLoaderScript()}\n</body>`);
  }

  const distDir = path.join(ROOT, "dist");
  fs.mkdirSync(distDir, { recursive: true });
  const outPath = options.outPath ? path.resolve(options.outPath) : path.join(distDir, "SixthWorldNexus.html");
  fs.writeFileSync(outPath, html, "utf8");

  const totalBytes = Buffer.byteLength(html, "utf8");
  const sizeMb = (totalBytes / (1024 * 1024)).toFixed(2);
  if (!options.quiet) {
    console.log(
      `[PASS] Byggde ${path.relative(ROOT, outPath)} (${inlinedCssCount} CSS, ${inlinedAssetCount} base64-resurser, ${inlinedJsCount} JS, ${useGzip ? "gzip-9 + SHA-256" : "okomprimerad"}, ${sizeMb} MB, ${Date.now() - startMs} ms)`
    );
    if (useGzip && chunkReport.length > 0) {
      const kb = (n) => (n / 1024).toFixed(1) + " KB";
      console.log("  Chunk-rapport (rå -> gzip-9 -> base64 + overhead):");
      let totRaw = 0, totGz = 0, totB64 = 0;
      for (const c of chunkReport) {
        totRaw += c.rawBytes;
        totGz += c.gzipBytes;
        totB64 += c.base64Bytes;
        console.log(
          `    - ${c.id.padEnd(21)} (${String(c.files).padStart(3)} filer) | rå: ${kb(c.rawBytes).padStart(9)} | gzip: ${kb(c.gzipBytes).padStart(8)} | b64: ${kb(c.base64Bytes).padStart(8)} | b64-overhead: +${kb(c.base64OverheadBytes).padStart(7)} (+${c.base64OverheadPct.toFixed(1)}%) | sparat: -${kb(c.netSavedBytes).padStart(9)} (-${c.netSavedPct.toFixed(1)}%) | sha256: ${c.sha256.slice(0, 12)}...`
        );
      }
      const totOverhead = totB64 - totGz;
      const totSaved = totRaw - totB64;
      console.log(
        `    = TOTALT JS             (${String(inlinedJsCount).padStart(3)} filer) | rå: ${kb(totRaw).padStart(9)} | gzip: ${kb(totGz).padStart(8)} | b64: ${kb(totB64).padStart(8)} | b64-overhead: +${kb(totOverhead).padStart(7)} (+${((totOverhead / totGz) * 100).toFixed(1)}%) | sparat: -${kb(totSaved).padStart(9)} (-${((totSaved / totRaw) * 100).toFixed(1)}%)`
      );
    }
  }

  return { outPath, totalBytes, inlinedCssCount, inlinedAssetCount, inlinedJsCount, useGzip, chunkReport };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const noGzip = process.argv.includes("--no-gzip");
  buildAppDist({ gzip: !noGzip });
}
