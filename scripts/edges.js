import { perimeterPoints } from "./geometry.js";

export const EDGE_SOURCE = Symbol("pf2e-all-edge-vision.source");

export class EdgeVision {
  constructor({ settings, warn }) {
    this.settings = settings;
    this.warn = warn;
    this.records = new Map();
    this.failed = false;
    this.stats = { builds: 0, reused: 0, rejectedOrigins: 0, lastSyncMs: 0, peakSyncMs: 0 };
  }

  get count() {
    let count = 0;
    for (const record of this.records.values()) count += record.sources.size;
    return count;
  }

  eligible(token) {
    return !this.failed && this.settings("edgeVision") && canvas.grid?.type === CONST.GRID_TYPES.SQUARE
      && token?.vision?.active && !token.vision.isBlinded && !token.isPreview
      && !token.document.hidden && token.document.sight?.enabled;
  }

  sync(token) {
    const start = performance.now();
    try { this._sync(token); }
    catch (error) {
      this.failed = true;
      this.clear();
      console.error("PF2e All-Edge Vision | Perimeter sources disabled for this session", error);
      this.warn("edge-error", "Expanded vision could not start. Normal vision is active; see the console for details.");
    } finally {
      this.stats.lastSyncMs = performance.now() - start;
      this.stats.peakSyncMs = Math.max(this.stats.peakSyncMs, this.stats.lastSyncMs);
    }
  }

  _sync(token) {
    if (!this.eligible(token)) return this.remove(token);
    const primary = token.vision;
    let record = this.records.get(token);
    if (record && record.primary !== primary) {
      this.remove(token);
      record = null;
    }
    if (!record) {
      record = { primary, sources: new Map(), signatures: new Map() };
      this.records.set(token, record);
    }
    // Follow the token's animated position without changing its document.
    const points = perimeterPoints({ x: token.x, y: token.y, width: token.w, height: token.h },
      this.settings("edgeSamples"));
    const keep = new Set();
    for (const [index, point] of points.entries()) {
      // Reject origins across a wall using LOS, independent of sight range.
      if (!primary.los?.contains(point.x, point.y)) {
        this.stats.rejectedOrigins++;
        continue;
      }
      keep.add(index);
    }
    for (const [index, source] of record.sources) {
      if (keep.has(index)) continue;
      source.destroy();
      record.sources.delete(index);
      record.signatures.delete(index);
    }
    for (const index of keep) {
      let source = record.sources.get(index);
      if (!source && this.count >= this.settings("sourceBudget")) {
        this.warn("source-budget", "Expanded vision reached the total sample limit. Some tokens have reduced coverage. Increase the limit or use fewer samples per token in settings.");
        continue;
      }
      const data = { ...primary.data, ...points[index], externalRadius: 0 };
      const signature = JSON.stringify([data, primary.blinded, primary.suppression]);
      if (!source) {
        source = new primary.constructor({ object: token,
          sourceId: `${primary.sourceId}.pf2e-all-edge-vision.${index}` });
        source[EDGE_SOURCE] = primary;
        record.sources.set(index, source);
      }
      if (record.signatures.get(index) !== signature) {
        source.blinded = { ...primary.blinded };
        source.suppression = { ...primary.suppression };
        source.initialize(data);
        if (!source.los || !source.shape) throw new Error("Vision source did not produce polygons");
        record.signatures.set(index, signature);
        this.stats.builds++;
      } else this.stats.reused++;
      if (canvas.effects.visionSources.get(source.sourceId) !== source) source.add();
    }
  }

  syncAll() {
    const tokens = new Set(canvas.tokens?.placeables ?? []);
    for (const token of this.records.keys()) if (!tokens.has(token) || !this.eligible(token)) this.remove(token);
    for (const token of tokens) this.sync(token);
  }

  remove(token) {
    const record = this.records.get(token);
    if (!record) return;
    for (const source of record.sources.values()) source.destroy();
    this.records.delete(token);
  }

  clear() { for (const token of this.records.keys()) this.remove(token); }
}
