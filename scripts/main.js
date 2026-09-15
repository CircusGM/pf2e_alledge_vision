import { EdgeVision } from "./edges.js";
import { KnownHearing } from "./hearing.js";
import { SeenMemory } from "./memory.js";
import { wrapMethod } from "./patch.js";
import { MODULE_ID, registerSettings, addTokenSetting } from "./settings.js";

let edges, hearing, memory;
const warnings = new Set();
const settings = key => game.settings.get(MODULE_ID, key);
function warn(key, message) {
  if (warnings.has(key)) return;
  warnings.add(key);
  ui.notifications.warn(`PF2e All-Edge Vision: ${message}`);
}

function refresh() {
  if (!canvas?.ready || !edges) return;
  edges.clear();
  edges.syncAll();
  canvas.perception.update({ initializeVisionModes: true, refreshVision: true, refreshLighting: true });
}

Hooks.once("init", () => registerSettings(refresh));
Hooks.once("ready", () => {
  if (game.system.id !== "pf2e" || ![13, 14].includes(game.release.generation)) {
    return warn("unsupported", "This module requires PF2e on Foundry v13 or v14.");
  }
  if (!game.modules.get("lib-wrapper")?.active || typeof globalThis.libWrapper?.register !== "function") {
    return warn("lib-wrapper", "Enable the required libWrapper module and reload. Vision and hearing changes were not installed.");
  }
  const fc = foundry.canvas;
  const TokenClass = CONFIG.Token.objectClass;
  const hearingMode = CONFIG.Canvas.detectionModes.hearing;
  // Check contracts before patching any API.
  if (![TokenClass.prototype.initializeVisionSource, fc.perception.DetectionMode.prototype.testVisibility,
    fc.groups.CanvasVisibility.prototype.testVisibility, hearingMode?._testLOS].every(fn => typeof fn === "function")) {
    return warn("api", "Required vision/hearing APIs are unavailable. Module features were not installed.");
  }
  let storage;
  try { storage = globalThis.sessionStorage; } catch { /* Private browsing. */ }
  memory = new SeenMemory({ storage, key: `${MODULE_ID}:${game.world.id}:${game.user.id}` });
  edges = new EdgeVision({ settings, warn });
  hearing = new KnownHearing({ settings, memory });

  wrapMethod("CONFIG.Token.objectClass.prototype.initializeVisionSource", TokenClass.prototype,
    "initializeVisionSource", function (wrapped, ...args) {
      const result = wrapped(...args);
      edges.sync(this);
      return result;
    });
  wrapMethod("foundry.canvas.groups.CanvasVisibility.prototype.testVisibility", fc.groups.CanvasVisibility.prototype,
    "testVisibility", function (wrapped, points, options = {}, ...args) {
      hearing.contexts.push(options.object);
      try { return wrapped(points, options, ...args); }
      finally { hearing.contexts.pop(); }
    });
  wrapMethod("foundry.canvas.perception.DetectionMode.prototype.testVisibility", fc.perception.DetectionMode.prototype,
    "testVisibility", function (wrapped, ...args) {
      return hearing.testDetection(this, wrapped, ...args);
    }, "MIXED");
  wrapMethod("CONFIG.Canvas.detectionModes.hearing._testLOS", hearingMode,
    "_testLOS", function (wrapped, ...args) { return hearing.testHearingLOS(wrapped, ...args); }, "MIXED");

  Hooks.on("initializeVisionSources", () => edges.syncAll());
  Hooks.on("canvasReady", () => {
    warnings.clear();
    refresh();
    if (canvas.grid.type !== CONST.GRID_TYPES.SQUARE && settings("edgeVision")) {
      warn("grid", "Expanded vision needs a square grid. Hearing can still be used on this scene.");
    }
    if (settings("knownHearing") && !canvas.scene.rulesBasedVision) {
      warn("rbv", "Enable PF2e Rules-Based Vision in the scene to provide hearing detection modes.");
    }
  });
  Hooks.on("destroyToken", token => edges.remove(token));
  Hooks.on("deleteToken", document => memory.forget(document.parent.id, document.id));
  Hooks.on("canvasTearDown", () => { edges.clear(); memory.flush(); });
  Hooks.on("renderTokenConfig", addTokenSetting);
  Hooks.on("updateToken", (document, changes) => {
    const visibilityChanged = hearing.onTokenUpdate(document, changes);
    if ((visibilityChanged || changes.flags?.[MODULE_ID]) && canvas.ready
      && document.parent?.id === canvas.scene.id) canvas.perception.update({ refreshVision: true });
  });

  game.modules.get(MODULE_ID).api = Object.freeze({
    refresh,
    forget: (sceneId) => { memory.clear(sceneId); refresh(); },
    diagnostics: () => ({
      version: game.modules.get(MODULE_ID).version, foundry: game.version, pf2e: game.system.version,
      extraSources: edges.count, sourceBudget: settings("sourceBudget"),
      samples: settings("edgeSamples"), edgeFailed: edges.failed,
      stats: { ...edges.stats }, knownEnemies: memory.entries.size,
      libWrapper: !!game.modules.get("lib-wrapper")?.active
    })
  });
  if (canvas.ready) refresh();
});
