import test from "node:test";
import assert from "node:assert/strict";
import { EdgeVision, EDGE_SOURCE } from "../scripts/edges.js";

function fixture() {
  globalThis.CONST = { GRID_TYPES: { SQUARE: 1 } };
  globalThis.canvas = {
    grid: { type: 1 },
    effects: { visionSources: new Map() },
    tokens: { placeables: [] }
  };
  const settings = { edgeVision: true, edgeSamples: 8, sourceBudget: 64 };
  const warnings = [];

  class Source {
    constructor({ object, sourceId }) {
      this.object = object;
      this.sourceId = sourceId;
      this.blinded = {};
      this.suppression = {};
      this.data = {
        x: 50, y: 50, radius: 600, lightRadius: 800,
        elevation: 10, level: "floorA", visionMode: "darkvision"
      };
      this.los = { contains: () => true };
      this.shape = {};
      this.initializes = 0;
    }

    get active() {
      return this.attached && !this.data.disabled;
    }

    initialize(data) {
      Object.assign(this.data, data);
      this.initializes++;
    }

    add() {
      this.attached = true;
      canvas.effects.visionSources.set(this.sourceId, this);
    }

    destroy() {
      this.attached = false;
      this.destroyed = true;
      canvas.effects.visionSources.delete(this.sourceId);
    }
  }

  const makeToken = id => {
    const token = { x: 0, y: 0, w: 100, h: 100, document: { id, sight: { enabled: true } } };
    token.vision = new Source({ object: token, sourceId: id });
    token.vision.add();
    canvas.tokens.placeables.push(token);
    return token;
  };

  return {
    settings, warnings, makeToken,
    edges: new EdgeVision({ settings: key => settings[key], warn: (...args) => warnings.push(args) })
  };
}

test("perimeter sources preserve the primary source class, elevation, floor and vision mode", () => {
  const { edges, makeToken } = fixture();
  const token = makeToken("one");

  edges.sync(token);

  assert.equal(edges.count, 8);
  for (const source of edges.records.get(token).sources.values()) {
    assert.ok(source instanceof token.vision.constructor);
    assert.equal(source.object, token);
    assert.equal(source[EDGE_SOURCE], token.vision);
    assert.equal(source.data.level, "floorA");
    assert.equal(source.data.elevation, 10);
    assert.equal(source.data.visionMode, "darkvision");
    assert.equal(source.data.externalRadius, 0);
  }
  assert.equal(token.x, 0);
  assert.equal(token.vision.data.x, 50);
});

test("unchanged refreshes reuse sources; movement updates existing sources", () => {
  const { edges, makeToken } = fixture();
  const token = makeToken("one");
  edges.sync(token);
  const sources = [...edges.records.get(token).sources.values()];

  for (let i = 0; i < 100; i++) edges.sync(token);

  assert.equal(edges.stats.builds, 8);

  token.x += 100;
  token.vision.data.x += 100;
  edges.sync(token);

  assert.equal(edges.stats.builds, 16);
  assert.deepEqual([...edges.records.get(token).sources.values()], sources);
});

test("LOS changes remove blocked origins and restore newly visible origins", () => {
  const { edges, makeToken } = fixture();
  const token = makeToken("one");
  edges.sync(token);

  token.vision.los.contains = x => x < 60;
  edges.syncAll();

  assert.equal(edges.count, 5);
  for (const source of edges.records.get(token).sources.values()) {
    assert.ok(source.data.x < 60);
  }

  token.vision.los.contains = () => true;
  edges.syncAll();

  assert.equal(edges.count, 8);
});

test("blinding, hiding, losing vision, preview, and grid change remove all extra sources", () => {
  const mutations = [
    token => token.vision.isBlinded = true,
    token => token.document.hidden = true,
    token => token.vision.attached = false,
    token => token.isPreview = true,
    () => canvas.grid.type = 2
  ];
  for (const mutate of mutations) {
    const { edges, makeToken } = fixture();
    const token = makeToken("one");
    edges.sync(token);
    const old = [...edges.records.get(token).sources.values()];

    mutate(token);
    edges.sync(token);

    assert.equal(edges.count, 0);
    assert.ok(old.every(source => source.destroyed));
  }
});

test("source limits, sample changes and token cleanup update the source count", () => {
  const { edges, makeToken, settings, warnings } = fixture();
  settings.sourceBudget = 12;
  const first = makeToken("a");
  const second = makeToken("b");

  edges.syncAll();

  assert.equal(edges.count, 12);
  assert.ok(warnings.length > 0);

  settings.edgeSamples = 4;
  edges.syncAll();

  assert.equal(edges.count, 8);

  canvas.tokens.placeables = [second];
  edges.syncAll();

  assert.equal(edges.count, 4);
  assert.equal(edges.records.has(first), false);

  settings.edgeVision = false;
  edges.syncAll();

  assert.equal(edges.count, 0);

  settings.edgeVision = true;
  edges.syncAll();
  edges.clear();

  assert.equal(edges.count, 0);
});

test("replacing a center source destroys its old perimeter sources", () => {
  const { edges, makeToken } = fixture();
  const token = makeToken("one");
  edges.sync(token);
  const old = [...edges.records.get(token).sources.values()];

  token.vision = new token.vision.constructor({ object: token, sourceId: "replacement" });
  token.vision.add();
  edges.sync(token);

  assert.ok(old.every(source => source.destroyed));
  assert.equal(edges.count, 8);
});
