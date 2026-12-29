// @ts-check
/**
 * SIXTH WORLD NEXUS - FAS 2A (2.1.1): DELAT HÄNDELSEPROTOKOLL FÖR LOKAL SYNKRONSATION
 * Exponeras på window.SR5TableSyncProtocol. 100 % offline, noll externa beroenden.
 * Fail-closed validering av alla JSON-deltameddelanden över Tier A/B/C.
 */
// @ts-ignore - global webbläsarexport för file:/// och single-file-bygge
window.SR5TableSyncProtocol = (function () {
  const SCHEMA_VERSION = 1;
  const CHANNEL_NAME = "swn_table_sync_v1";
  const STORAGE_FALLBACK_KEY = "swn_table_sync_fallback_v1";

  const VALID_ROLES = Object.freeze(["gm", "player", "table"]);
  const MESSAGE_TYPES = Object.freeze({
    PLAYER_VITALS_UPDATE: "PLAYER_VITALS_UPDATE",
    GM_SCENE_UPDATE: "GM_SCENE_UPDATE",
    COMBAT_TURN_SYNC: "COMBAT_TURN_SYNC",
    CLUE_REVEAL: "CLUE_REVEAL",
    FULL_STATE_SNAPSHOT: "FULL_STATE_SNAPSHOT",
    PING: "PING",
    PONG: "PONG"
  });

  const VALID_TYPE_SET = new Set(Object.values(MESSAGE_TYPES));
  const VALID_ROLE_SET = new Set(VALID_ROLES);

  /**
   * Kontrollerar om ett värde är ett icke-null vanligt objekt.
   * @param {unknown} v
   * @returns {v is Record<string, any>}
   */
  function isPlainObject(v) {
    return Boolean(v) && typeof v === "object" && !Array.isArray(v);
  }

  /**
   * Validerar typspecifika krav på payload (fail-closed).
   * @param {string} type
   * @param {Record<string, any>} payload
   * @returns {string | null} Felmeddelande eller null om giltigt.
   */
  function validatePayloadByType(type, payload) {
    if (!isPlainObject(payload)) {
      return "Payload must be a plain object.";
    }

    switch (type) {
      case MESSAGE_TYPES.PLAYER_VITALS_UPDATE: {
        if (typeof payload.runnerUid !== "string" || !payload.runnerUid.trim()) {
          return "PLAYER_VITALS_UPDATE requires non-empty runnerUid.";
        }
        if (typeof payload.physDmg !== "number" || !Number.isFinite(payload.physDmg) || payload.physDmg < 0) {
          return "PLAYER_VITALS_UPDATE requires finite non-negative physDmg.";
        }
        if (typeof payload.stunDmg !== "number" || !Number.isFinite(payload.stunDmg) || payload.stunDmg < 0) {
          return "PLAYER_VITALS_UPDATE requires finite non-negative stunDmg.";
        }
        return null;
      }

      case MESSAGE_TYPES.GM_SCENE_UPDATE: {
        const hasSceneField =
          typeof payload.facilityName === "string" ||
          typeof payload.alertStage === "number" ||
          isPlainObject(payload.env) ||
          typeof payload.zone === "string";
        if (!hasSceneField) {
          return "GM_SCENE_UPDATE requires at least one scene field.";
        }
        if (payload.alertStage !== undefined) {
          if (!Number.isInteger(payload.alertStage) || payload.alertStage < 0 || payload.alertStage > 3) {
            return "GM_SCENE_UPDATE alertStage must be an integer 0..3.";
          }
        }
        return null;
      }

      case MESSAGE_TYPES.COMBAT_TURN_SYNC: {
        if (!Number.isInteger(payload.combatTurn) || payload.combatTurn < 1) {
          return "COMBAT_TURN_SYNC requires integer combatTurn >= 1.";
        }
        if (!Number.isInteger(payload.currentPass) || payload.currentPass < 1) {
          return "COMBAT_TURN_SYNC requires integer currentPass >= 1.";
        }
        if (!Array.isArray(payload.combatants)) {
          return "COMBAT_TURN_SYNC requires combatants array.";
        }
        return null;
      }

      case MESSAGE_TYPES.CLUE_REVEAL: {
        if (!isPlainObject(payload.clue)) {
          return "CLUE_REVEAL requires clue object.";
        }
        if (payload.clue.revealed !== true) {
          return "Fail-closed: CLUE_REVEAL refuses unrevealed clues.";
        }
        if (typeof payload.clue.text !== "string" || !payload.clue.text.trim()) {
          return "CLUE_REVEAL requires non-empty clue.text.";
        }
        return null;
      }

      case MESSAGE_TYPES.FULL_STATE_SNAPSHOT: {
        if (payload.projection !== "player_safe") {
          return "Fail-closed: FULL_STATE_SNAPSHOT requires projection === 'player_safe'.";
        }
        return null;
      }

      case MESSAGE_TYPES.PING:
      case MESSAGE_TYPES.PONG:
        return null;

      default:
        return `Unknown sync message type: ${type}`;
    }
  }

  /**
   * Validerar ett inkommande synkkuvert (objekt eller JSON-sträng) fail-closed.
   * @param {unknown} raw
   * @returns {{ ok: true, envelope: Record<string, any> } | { ok: false, error: string }}
   */
  function validateEnvelope(raw) {
    let obj = raw;
    if (typeof raw === "string") {
      try {
        obj = JSON.parse(raw);
      } catch (err) {
        return { ok: false, error: `Invalid JSON envelope: ${err instanceof Error ? err.message : String(err)}` };
      }
    }
    if (!isPlainObject(obj)) {
      return { ok: false, error: "Envelope must be a JSON object." };
    }
    if (obj.schemaVersion !== SCHEMA_VERSION) {
      return { ok: false, error: `Unsupported schemaVersion: ${String(obj.schemaVersion)}` };
    }
    if (typeof obj.type !== "string" || !VALID_TYPE_SET.has(obj.type)) {
      return { ok: false, error: `Unsupported message type: ${String(obj.type)}` };
    }
    if (typeof obj.senderId !== "string" || !obj.senderId.trim()) {
      return { ok: false, error: "Missing senderId." };
    }
    if (typeof obj.senderRole !== "string" || !VALID_ROLE_SET.has(obj.senderRole)) {
      return { ok: false, error: `Invalid senderRole: ${String(obj.senderRole)}` };
    }
    if (typeof obj.sessionId !== "string" || !obj.sessionId.trim()) {
      return { ok: false, error: "Missing sessionId." };
    }
    if (!Number.isInteger(obj.seq) || obj.seq < 0) {
      return { ok: false, error: "seq must be a non-negative integer." };
    }
    if (typeof obj.timestamp !== "number" || !Number.isFinite(obj.timestamp)) {
      return { ok: false, error: "timestamp must be a finite number." };
    }

    const payloadErr = validatePayloadByType(obj.type, obj.payload);
    if (payloadErr) {
      return { ok: false, error: payloadErr };
    }

    return {
      ok: true,
      envelope: {
        schemaVersion: SCHEMA_VERSION,
        type: obj.type,
        senderId: obj.senderId.trim(),
        senderRole: obj.senderRole,
        sessionId: obj.sessionId.trim(),
        seq: obj.seq,
        timestamp: obj.timestamp,
        payload: obj.payload
      }
    };
  }

  /**
   * Skapar ett validerat JSON-synkkuvert. Kastar fel vid ogiltig indata.
   * @param {{ type: string, senderId: string, senderRole: string, sessionId: string, seq: number, payload: Record<string, any>, timestamp?: number }} opts
   */
  function createEnvelope(opts) {
    const candidate = {
      schemaVersion: SCHEMA_VERSION,
      type: opts?.type,
      senderId: opts?.senderId,
      senderRole: opts?.senderRole,
      sessionId: opts?.sessionId,
      seq: opts?.seq,
      timestamp: typeof opts?.timestamp === "number" ? opts.timestamp : Date.now(),
      payload: opts?.payload ?? {}
    };
    const res = validateEnvelope(candidate);
    if (!res.ok) {
      throw new Error(`Invalid TableSync envelope: ${res.error}`);
    }
    return res.envelope;
  }

  /**
   * Applicerar ett validerat synkkuvert immutabelt på ett delat bordstillstånd.
   * @param {Record<string, any>} currentState
   * @param {Record<string, any>} envelope
   */
  function applyIncomingEvent(currentState, envelope) {
    const check = validateEnvelope(envelope);
    if (!check.ok) {
      return { applied: false, reason: check.error, state: currentState };
    }
    const env = check.envelope;
    const base = isPlainObject(currentState) ? JSON.parse(JSON.stringify(currentState)) : {};
    const seqMap = isPlainObject(base._lastSeqBySender) ? base._lastSeqBySender : {};
    const prevSeq = typeof seqMap[env.senderId] === "number" ? seqMap[env.senderId] : -1;
    if (env.seq <= prevSeq) {
      return { applied: false, reason: "duplicate_or_stale_seq", state: currentState };
    }
    seqMap[env.senderId] = env.seq;
    base._lastSeqBySender = seqMap;
    base.lastUpdatedAt = env.timestamp;

    switch (env.type) {
      case MESSAGE_TYPES.FULL_STATE_SNAPSHOT: {
        const snap = env.payload;
        base.combat = snap.combat || base.combat;
        base.security = snap.security || base.security;
        base.handouts = snap.handouts || base.handouts;
        base.missionTitle = snap.missionTitle ?? base.missionTitle;
        base.missionSummary = snap.missionSummary ?? base.missionSummary;
        if (snap.evidenceBoard && typeof snap.evidenceBoard === "object") base.evidenceBoard = snap.evidenceBoard;
        if (snap.siteMap && typeof snap.siteMap === "object") base.siteMap = snap.siteMap;
        if (snap.matrixMesh && typeof snap.matrixMesh === "object" && snap.matrixMesh.projection === "player_safe") {
          base.matrixMesh = snap.matrixMesh;
        }
        base.projection = "player_safe";
        return { applied: true, reason: "snapshot_applied", state: base };
      }

      case MESSAGE_TYPES.COMBAT_TURN_SYNC: {
        base.combat = {
          ...(base.combat || {}),
          combatTurn: env.payload.combatTurn,
          currentPass: env.payload.currentPass,
          combatants: env.payload.combatants
        };
        return { applied: true, reason: "combat_synced", state: base };
      }

      case MESSAGE_TYPES.GM_SCENE_UPDATE: {
        base.security = {
          ...(base.security || {}),
          ...(typeof env.payload.facilityName === "string" ? { facilityName: env.payload.facilityName } : {}),
          ...(typeof env.payload.zone === "string" ? { zone: env.payload.zone } : {}),
          ...(typeof env.payload.alertStage === "number" ? { alertStage: env.payload.alertStage } : {})
        };
        if (isPlainObject(env.payload.env)) {
          base.combat = {
            ...(base.combat || {}),
            env: { ...(base.combat?.env || {}), ...env.payload.env }
          };
        }
        return { applied: true, reason: "scene_updated", state: base };
      }

      case MESSAGE_TYPES.CLUE_REVEAL: {
        const clues = Array.isArray(base.handouts?.clues) ? base.handouts.clues : [];
        const exists = clues.some((/** @type {any} */ c) => c.text === env.payload.clue.text);
        const nextClues = exists ? clues : [...clues, { text: env.payload.clue.text, revealed: true }];
        base.handouts = { ...(base.handouts || {}), clues: nextClues };
        return { applied: true, reason: "clue_revealed", state: base };
      }

      case MESSAGE_TYPES.PLAYER_VITALS_UPDATE: {
        const vitals = isPlainObject(base.playerVitals) ? base.playerVitals : {};
        vitals[env.payload.runnerUid] = {
          runnerUid: env.payload.runnerUid,
          name: String(env.payload.name || "Runner"),
          physDmg: env.payload.physDmg,
          stunDmg: env.payload.stunDmg,
          edgeCurrent: env.payload.edgeCurrent,
          ammo: env.payload.ammo,
          updatedAt: env.timestamp
        };
        base.playerVitals = vitals;
        return { applied: true, reason: "vitals_updated", state: base };
      }

      default:
        return { applied: true, reason: "control_message", state: base };
    }
  }

  return {
    SCHEMA_VERSION,
    CHANNEL_NAME,
    STORAGE_FALLBACK_KEY,
    VALID_ROLES,
    MESSAGE_TYPES,
    createEnvelope,
    validateEnvelope,
    applyIncomingEvent
  };
})();
