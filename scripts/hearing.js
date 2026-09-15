import { EDGE_SOURCE } from "./edges.js";
import { radialDistance, feetPerSceneUnit } from "./geometry.js";

export class KnownHearing {
  constructor({ settings, memory }) {
    this.settings = settings;
    this.memory = memory;
    this.contexts = [];
  }

  onTokenUpdate(document, changes) {
    if (typeof changes.hidden !== "boolean") return false;
    // Clear on both hide and reveal, even while this feature is disabled or the
    // player is viewing another scene. Only a fresh sight detection can relearn it.
    const sceneId = document.parent?.id;
    if (this.memory.has(sceneId, document.id)) {
      this.memory.forget(sceneId, document.id);
      this.memory.flush();
    }
    return true;
  }

  isEnemy(target) {
    return !!target?.actor && target.document?.documentName === "Token"
      && target.document.disposition === CONST.TOKEN_DISPOSITIONS.HOSTILE;
  }

  applies(source, target) {
    return !game.user.isGM && this.settings("knownHearing") && this.isEnemy(target)
      && !!source?.object?.document;
  }

  canHear(source, target) {
    if (!source.active || source.isPreview || source.object.isPreview || target.isPreview) return false;
    if (target.document.hidden || target.document.getFlag?.("pf2e-all-edge-vision", "suppressHearing")) return false;
    if (source.object.actor?.hasCondition("deafened")
      || target.actor?.hasCondition("undetected") || target.actor?.hasCondition("unnoticed")) return false;
    if (target.actor?.emitsSound === false) return false;
    // Conservative v14 floor separation. Cross-level acoustics require GM adjudication.
    if (game.release.generation >= 14 && source.object.document.level !== target.document.level) return false;
    return this.memory.has(canvas.scene.id, target.document.id);
  }

  recordSight(source, target) {
    if (game.user.isGM || !this.settings("knownHearing") || !this.isEnemy(target)) return;
    if (!source.active || source.isBlinded || source.isPreview || source.object?.isPreview
      || target.isPreview || target.document.hidden) return;
    // Only real canvas visibility calls can seed history; unrelated LOS probes cannot.
    if (this.contexts.at(-1) !== target) return;
    this.memory.remember(canvas.scene.id, target.document.id);
  }

  testDetection(detector, wrapped, source, mode, config, ...rest) {
    const sight = detector.type === foundry.canvas.perception.DetectionMode.DETECTION_TYPES.SIGHT;
    // A perimeter source extends vision only, never hearing, tremorsense, or scent.
    if (source[EDGE_SOURCE] && !sight) return false;
    const target = config.object;
    if (detector.id === "hearing" && this.applies(source, target)) {
      if (!this.canHear(source, target)) return false;
      if (this.settings("hearingDistance") !== "anywhere") {
        const range = this.settings("hearingRange") / feetPerSceneUnit(canvas.scene.grid.units);
        const points = config.tests.filter(test => radialDistance(source.origin ?? source.data,
          test.point, canvas.grid.size, canvas.scene.grid.distance) <= range);
        if (!points.length) return false;
        config = { ...config, tests: points };
      }
      // Module distance policy replaces the scene hearing range, while retaining
      // native enabled/condition/LOS checks. Never mutate the token's prepared modes.
      mode = { ...mode, range: Infinity };
    }
    const result = wrapped(source, mode, config, ...rest);
    if (result === true && sight) this.recordSight(source, target);
    return result;
  }

  testHearingLOS(wrapped, source, mode, target, test, ...rest) {
    if (this.applies(source, target) && !this.settings("soundWalls") && this.canHear(source, target)) return true;
    return wrapped(source, mode, target, test, ...rest);
  }
}
