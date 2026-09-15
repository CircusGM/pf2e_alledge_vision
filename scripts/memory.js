/** Browser-session memory: no GM state, token flags, sockets, or cross-user sharing. */
export class SeenMemory {
  constructor({ storage, key, limit = 5000 }) {
    this.storage = storage;
    this.key = key;
    this.limit = limit;
    this.entries = new Map();
    this.timer = null;
    try {
      const rows = JSON.parse(storage?.getItem(key) ?? "[]");
      if (Array.isArray(rows)) for (const row of rows.slice(-limit)) {
        if (Array.isArray(row) && row.length === 2 && row.every(s => typeof s === "string")) {
          this.entries.set(JSON.stringify(row), row);
        }
      }
    } catch { /* Unavailable or damaged browser storage starts an empty session. */ }
  }

  has(sceneId, tokenId) { return this.entries.has(JSON.stringify([sceneId, tokenId])); }

  remember(sceneId, tokenId) {
    if (!sceneId || !tokenId || this.has(sceneId, tokenId)) return;
    this.entries.set(JSON.stringify([sceneId, tokenId]), [sceneId, tokenId]);
    while (this.entries.size > this.limit) this.entries.delete(this.entries.keys().next().value);
    this.scheduleSave();
  }

  forget(sceneId, tokenId) {
    this.entries.delete(JSON.stringify([sceneId, tokenId]));
    this.scheduleSave();
  }

  clear(sceneId) {
    if (sceneId) {
      for (const [key, [scene]] of this.entries) if (scene === sceneId) this.entries.delete(key);
    } else this.entries.clear();
    this.flush();
  }

  scheduleSave() {
    this.timer ??= setTimeout(() => this.flush(), 250);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    try { this.storage?.setItem(this.key, JSON.stringify([...this.entries.values()])); }
    catch { /* Memory continues to work when sessionStorage is unavailable. */ }
  }
}
