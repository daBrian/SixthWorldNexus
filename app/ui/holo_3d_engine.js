// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.1: SHARED ZERO-DEPENDENCY 3D HOLOGRAPHIC ENGINE
 * Gemensam 3D-projektionsmotor (ren JS + Canvas 2D, noll externa bibliotek) för både:
 *  - 3.1.2 Site Map 3D Holo-Building View (horisontell 360°-rotation + låst isometrisk tilt +18°..+62°)
 *  - 3.1.1 Character Rig 3D Holo-Turntable (horisontell 360°-rotation + lätt fjädrande tilt -10°..+14°)
 * 100 % offline (file:///), följer aktiva HUD-temats CSS-variabler.
 */
(/** @type {any} */ (window)).SR5Holo3D = (function () {
  /**
   * @param {number} v
   * @param {number} min
   * @param {number} max
   */
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /**
   * Konverterar hex- eller rgb()-sträng till [r, g, b].
   * @param {string} color
   * @param {[number, number, number]} fallback
   * @returns {[number, number, number]}
   */
  function parseRgb(color, fallback) {
    const s = String(color || "").trim();
    const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    return fallback;
  }

  /**
   * Läser aktivt HUD-temas färger ur CSS-variabler så att alla 5 teman + Light/High Contrast stämmer.
   */
  function resolveThemePalette() {
    /** @type {[number, number, number]} */
    let primary = [122, 212, 230];
    /** @type {[number, number, number]} */
    let accent = [240, 192, 110];
    /** @type {[number, number, number]} */
    let teal = [94, 234, 212];
    /** @type {[number, number, number]} */
    let danger = [248, 113, 113];
    let isLight = false;
    try {
      if (typeof document !== "undefined" && typeof getComputedStyle === "function") {
        const cs = getComputedStyle(document.documentElement);
        primary = parseRgb(cs.getPropertyValue("--md-primary"), primary);
        accent = parseRgb(cs.getPropertyValue("--md-tertiary"), accent);
        teal = parseRgb(cs.getPropertyValue("--cp-focus"), teal);
        danger = parseRgb(cs.getPropertyValue("--md-error"), danger);
        isLight = document.documentElement.classList.contains("light") || document.documentElement.getAttribute("data-theme") === "light";
      }
    } catch (_) {}
    return { primary, accent, teal, danger, isLight };
  }

  /**
   * Skapar en konfigurerbar turntable-kamera med horisontell 360°-rotation och låst vertikal tilt.
   * @param {{
   *   yaw?: number,
   *   pitch?: number,
   *   minPitch?: number,
   *   maxPitch?: number,
   *   restPitch?: number,
   *   springBackPitch?: boolean,
   *   zoom?: number,
   *   minZoom?: number,
   *   maxZoom?: number,
   *   dist?: number,
   *   autoSpin?: boolean,
   *   autoSpinSpeed?: number
   * }} [opts]
   */
  function createCamera(opts) {
    const o = opts || {};
    const minPitch = typeof o.minPitch === "number" ? o.minPitch : -0.175; // -10 deg
    const maxPitch = typeof o.maxPitch === "number" ? o.maxPitch : 0.244;  // +14 deg
    const restPitch = clamp(typeof o.restPitch === "number" ? o.restPitch : 0.105, minPitch, maxPitch);
    const startPitch = clamp(typeof o.pitch === "number" ? o.pitch : restPitch, minPitch, maxPitch);
    const startYaw = typeof o.yaw === "number" ? o.yaw : 0.55;
    return {
      yaw: startYaw,
      targetYaw: startYaw,
      pitch: startPitch,
      minPitch,
      maxPitch,
      restPitch,
      springBackPitch: Boolean(o.springBackPitch),
      zoom: typeof o.zoom === "number" ? o.zoom : 1.0,
      minZoom: typeof o.minZoom === "number" ? o.minZoom : 0.65,
      maxZoom: typeof o.maxZoom === "number" ? o.maxZoom : 1.85,
      dist: typeof o.dist === "number" ? o.dist : 4.8,
      fovFactor: typeof o.fovFactor === "number" ? o.fovFactor : 0.82,
      ortho: Boolean(o.ortho),
      autoSpin: o.autoSpin !== false,
      autoSpinSpeed: typeof o.autoSpinSpeed === "number" ? o.autoSpinSpeed : 0.22
    };
  }

  /**
   * Applicerar horisontell + begränsad vertikal dragrörelse på kameran.
   * @param {ReturnType<typeof createCamera>} cam
   * @param {number} dx
   * @param {number} dy
   */
  function orbitCamera(cam, dx, dy) {
    cam.yaw += dx * 0.011;
    cam.targetYaw = cam.yaw;
    cam.pitch = clamp(cam.pitch + dy * 0.0045, cam.minPitch, cam.maxPitch);
  }

  /**
   * Stegar kameran mjukt (auto-orbit, kortaste-båge snap, samt valfri fjädring tillbaka till restPitch).
   * @param {ReturnType<typeof createCamera>} cam
   * @param {number} dt
   * @param {boolean} dragging
   */
  function stepCamera(cam, dt, dragging) {
    const safeDt = Math.min(0.08, Math.max(0, dt || 0));
    if (cam.autoSpin && !dragging) {
      cam.yaw += safeDt * cam.autoSpinSpeed;
      cam.targetYaw = cam.yaw;
    } else if (!dragging) {
      const diff = ((cam.targetYaw - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      cam.yaw += diff * Math.min(1, safeDt * 6.5);
    }
    if (cam.springBackPitch && !dragging) {
      cam.pitch += (cam.restPitch - cam.pitch) * Math.min(1, safeDt * 4.5);
    }
    cam.pitch = clamp(cam.pitch, cam.minPitch, cam.maxPitch);
  }

  /**
   * Transformerar en 3D-punkt [x, y, z] till kamerarymd.
   * @param {[number, number, number]} p
   * @param {ReturnType<typeof createCamera>} cam
   * @returns {[number, number, number]}
   */
  function transformPoint(p, cam) {
    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
    const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
    const x = p[0] * cosY - p[2] * sinY;
    const z0 = p[0] * sinY + p[2] * cosY;
    const y = p[1] * cosP - z0 * sinP;
    const z = p[1] * sinP + z0 * cosP;
    return [x, y, z];
  }

  /**
   * Perspektivprojicerar en transformerad 3D-punkt till 2D-canvas.
   * @param {[number, number, number]} v
   * @param {ReturnType<typeof createCamera>} cam
   * @param {number} W
   * @param {number} H
   * @param {number} [yCenterFactor]
   */
  function projectPoint(v, cam, W, H, yCenterFactor) {
    const fov = typeof cam.fovFactor === "number" ? cam.fovFactor : 0.82;
    const scale = cam.ortho
      ? Math.min(W, H) * fov * cam.zoom
      : (Math.min(W, H) * fov * cam.zoom) / Math.max(0.6, cam.dist - v[2]);
    return {
      x: W * 0.5 + v[0] * scale,
      y: H * (typeof yCenterFactor === "number" ? yCenterFactor : 0.52) + v[1] * scale,
      z: v[2],
      scale
    };
  }

  /**
   * Renderar en 3D-holoscen (djup-sorterade Fresnel-quads, kantlinjer, polylines och 3D-noder).
   * @param {CanvasRenderingContext2D} ctx
   * @param {{
   *   quads?: Array<{ pts: [number, number, number][], rgb?: [number, number, number], fillAlpha?: number, strokeAlpha?: number, hot?: boolean, lineWidth?: number }>,
   *   lines?: Array<{ pts: [number, number, number][], rgb?: [number, number, number], alpha?: number, width?: number, dashed?: boolean }>,
   *   nodes?: Array<{ pt: [number, number, number], stemBase?: [number, number, number], rgb?: [number, number, number], radius?: number, label?: string, pulse?: boolean }>,
   *   yCenterFactor?: number,
   *   scanBeam?: boolean
   * }} scene
   * @param {ReturnType<typeof createCamera>} cam
   * @param {number} W
   * @param {number} H
   * @param {number} now
   */
  function renderScene(ctx, scene, cam, W, H, now) {
    const pal = resolveThemePalette();
    const yFac = typeof scene.yCenterFactor === "number" ? scene.yCenterFactor : 0.52;
    const scanY = ((now * 0.00028) % 1) * H;

    ctx.clearRect(0, 0, W, H);

    // 1. Djup-sorterade translucent 3D-quads med Fresnel-kantglöd
    const quadList = [];
    for (const q of (scene.quads || [])) {
      const tv = q.pts.map((p) => transformPoint(p, cam));
      const e1 = [tv[1][0] - tv[0][0], tv[1][1] - tv[0][1], tv[1][2] - tv[0][2]];
      const e2 = [tv[2][0] - tv[0][0], tv[2][1] - tv[0][1], tv[2][2] - tv[0][2]];
      const nx = e1[1] * e2[2] - e1[2] * e2[1];
      const ny = e1[2] * e2[0] - e1[0] * e2[2];
      const nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const facing = Math.abs(nz / nLen);
      const avgZ = tv.reduce((s, v) => s + v[2], 0) / tv.length;
      quadList.push({ q, tv, facing, avgZ });
    }
    quadList.sort((a, b) => a.avgZ - b.avgZ);
    let minZ = Infinity, maxZ = -Infinity;
    for (const item of quadList) {
      if (item.avgZ < minZ) minZ = item.avgZ;
      if (item.avgZ > maxZ) maxZ = item.avgZ;
    }
    const zSpan = Math.max(0.25, maxZ - minZ);

    for (const item of quadList) {
      const pr = item.tv.map((v) => projectPoint(v, cam, W, H, yFac));
      const rgb = item.q.rgb || (item.q.hot ? pal.accent : pal.primary);
      const fresnel = Math.pow(1 - item.facing, 1.45);
      // Djupbaserad kontrast: bakre väggar tonas ned (0.35), främre väggar står ut (1.0)
      const depthNorm = (item.avgZ - minZ) / zSpan;
      const depthFade = item.q.depthFade !== false ? (0.36 + depthNorm * 0.64) : 1.0;
      const midY = (pr[0].y + pr[Math.min(2, pr.length - 1)].y) * 0.5;
      const scanBoost = scene.scanBeam !== false ? Math.max(0, 1 - Math.abs(midY - scanY) / 48) * 0.12 : 0;

      ctx.beginPath();
      for (let i = 0; i < pr.length; i++) {
        if (i === 0) ctx.moveTo(pr[i].x, pr[i].y);
        else ctx.lineTo(pr[i].x, pr[i].y);
      }
      ctx.closePath();

      const baseFill = typeof item.q.fillAlpha === "number" ? item.q.fillAlpha : (item.q.hot ? 0.11 : 0.045);
      const baseStroke = typeof item.q.strokeAlpha === "number" ? item.q.strokeAlpha : (item.q.hot ? 0.58 : 0.24);
      const fAlpha = Math.min(0.45, (baseFill + fresnel * (item.q.hot ? 0.14 : 0.07)) * depthFade + scanBoost * 0.35);
      const sAlpha = Math.min(0.95, (baseStroke + fresnel * 0.28) * depthFade + scanBoost);

      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${fAlpha.toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${sAlpha.toFixed(3)})`;
      ctx.lineWidth = (item.q.lineWidth || (item.q.hot ? 1.25 : 0.85)) * (0.75 + depthNorm * 0.35);
      ctx.stroke();
    }

    // 2. 3D-linjer (t.ex. larmkablar, takkanter, rumsgränser, ryggrad)
    for (const ln of (scene.lines || [])) {
      if (!ln.pts || ln.pts.length < 2) continue;
      const pr = ln.pts.map((p) => projectPoint(transformPoint(p, cam), cam, W, H, yFac));
      const rgb = ln.rgb || pal.teal;
      ctx.save();
      if (ln.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i < pr.length; i++) {
        if (i === 0) ctx.moveTo(pr[i].x, pr[i].y);
        else ctx.lineTo(pr[i].x, pr[i].y);
      }
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${typeof ln.alpha === "number" ? ln.alpha : 0.72})`;
      ctx.lineWidth = ln.width || 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // 3. 3D-noder / pins / tokens (djup-sorterade)
    const nodeList = (scene.nodes || []).map((n) => {
      const tv = transformPoint(n.pt, cam);
      const pr = projectPoint(tv, cam, W, H, yFac);
      const stemPr = n.stemBase ? projectPoint(transformPoint(n.stemBase, cam), cam, W, H, yFac) : null;
      return { n, pr, stemPr, z: tv[2] };
    });
    nodeList.sort((a, b) => a.z - b.z);

    const placedLabels = [];
    for (const item of nodeList) {
      const rgb = item.n.rgb || pal.accent;
      if (item.stemPr) {
        ctx.beginPath();
        ctx.moveTo(item.stemPr.x, item.stemPr.y);
        ctx.lineTo(item.pr.x, item.pr.y);
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.45)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      const r = item.n.radius || 3.4;
      ctx.beginPath();
      ctx.arc(item.pr.x, item.pr.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctx.fill();
      if (item.n.pulse) {
        const prR = r + 4 + Math.sin(now * 0.007) * 2.5;
        ctx.beginPath();
        ctx.arc(item.pr.x, item.pr.y, prR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.75)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      if (item.n.label) {
        ctx.font = "600 10px 'JetBrains Mono', Consolas, monospace";
        const textW = (ctx.measureText ? ctx.measureText(item.n.label).width : item.n.label.length * 6.5) + 12;
        let lx = item.pr.x + r + 4;
        let ly = item.pr.y + 3;
        for (let tries = 0; tries < 6; tries++) {
          const hit = placedLabels.some((b) => lx < b.x2 && (lx + textW) > b.x1 && Math.abs(b.y - ly) < 14);
          if (!hit) break;
          ly -= 15;
        }
        placedLabels.push({ x1: lx, x2: lx + textW, y: ly });
        ctx.fillStyle = pal.isLight ? "rgba(15,23,42,0.9)" : "rgba(226,232,240,0.92)";
        ctx.fillText(item.n.label, lx, ly);
      }
    }

    // 4. Diskret holo-svep
    if (scene.scanBeam !== false) {
      const grad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 18);
      grad.addColorStop(0, `rgba(${pal.primary[0]},${pal.primary[1]},${pal.primary[2]},0)`);
      grad.addColorStop(0.5, `rgba(${pal.primary[0]},${pal.primary[1]},${pal.primary[2]},0.08)`);
      grad.addColorStop(1, `rgba(${pal.primary[0]},${pal.primary[1]},${pal.primary[2]},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, scanY - 18, W, 36);
    }
  }

  /**
   * Kopplar mus/touch-drag (horisontell 360° + begränsad vertikal tilt) och hjulzoom på en canvas.
   * @param {HTMLCanvasElement} canvas
   * @param {ReturnType<typeof createCamera>} cam
   * @param {{ onDragChange?: (dragging: boolean) => void }} [opts]
   */
  function bindPointerControls(canvas, cam, opts) {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e) => {
      dragging = true;
      cam.autoSpin = false;
      lastX = e.clientX;
      lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      if (opts && opts.onDragChange) opts.onDragChange(true);
    };
    const onMove = (e) => {
      if (!dragging) return;
      orbitCamera(cam, e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      if (opts && opts.onDragChange) opts.onDragChange(false);
    };
    const onWheel = (e) => {
      e.preventDefault();
      cam.zoom = clamp(cam.zoom - e.deltaY * 0.0008, cam.minZoom, cam.maxZoom);
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return {
      isDragging: () => dragging,
      destroy: () => {
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
        canvas.removeEventListener("wheel", onWheel);
      }
    };
  }

  return {
    clamp,
    parseRgb,
    resolveThemePalette,
    createCamera,
    orbitCamera,
    stepCamera,
    transformPoint,
    projectPoint,
    renderScene,
    bindPointerControls
  };
})();
