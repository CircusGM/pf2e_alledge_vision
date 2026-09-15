import test from "node:test";
import assert from "node:assert/strict";
import { KnownHearing } from "../scripts/hearing.js";
import { EDGE_SOURCE } from "../scripts/edges.js";
import { SeenMemory } from "../scripts/memory.js";

function fixture(generation = 13) {
  globalThis.CONST = { TOKEN_DISPOSITIONS: { HOSTILE: -1 } };
  globalThis.foundry = {
    canvas: { perception: { DetectionMode: { DETECTION_TYPES: { SIGHT: 0 } } } }
  };
  globalThis.game = { user: { isGM: false }, release: { generation } };
  globalThis.canvas = { scene: { id: "scene", grid: { distance: 5 } }, grid: { size: 100 } };
  const settings = { knownHearing: true, hearingRange: 60, soundWalls: false };
  const conditions = new Set();
  const listenerConditions = new Set();
  const target = {
    document: {
      documentName: "Token", id: "enemy", parent: { id: "scene" },
      disposition: -1, level: "a", getFlag: () => false
    },
    actor: { emitsSound: true, hasCondition: condition => conditions.has(condition) }
  };
  const source = {
    active: true,
    origin: { x: 0, y: 0 },
    object: {
      document: { level: "a" },
      actor: { hasCondition: condition => listenerConditions.has(condition) }
    }
  };
  const memory = new SeenMemory({ key: "test" });
  const hearing = new KnownHearing({ settings: key => settings[key], memory });
  const config = { object: target, tests: [{ point: { x: 600, y: 0 }, los: new Map() }] };
  const mode = { enabled: true, range: Infinity };
  const detector = { id: "hearing", type: 1 };

  return {
    settings, conditions, listenerConditions, target, source, memory, hearing, config, mode, detector,
    seen() {
      memory.remember("scene", "enemy");
      memory.flush();
    },
    detect(wrapped = () => true) {
      return hearing.testDetection(detector, wrapped, source, mode, config);
    }
  };
}

test("never-seen hostile tokens fail before native hearing runs", () => {
  const f = fixture();

  const result = f.detect(() => {
    throw Error("Native hearing must not run for a never-seen enemy");
  });

  assert.equal(result, false);

  f.seen();

  assert.equal(f.detect(), true);
});

test("GM hide/reveal forgets hearing until fresh visual detection", () => {
  for (const generation of [13, 14]) {
    const f = fixture(generation);
    const data = new Map();
    f.memory.storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
    f.seen();
    assert.equal(f.detect(), true);

    f.target.document.hidden = true;
    const changed = f.hearing.onTokenUpdate(f.target.document, { hidden: true });

    assert.equal(changed, true);
    assert.equal(f.detect(), false);
    assert.equal(new SeenMemory({ storage: f.memory.storage, key: "test" }).has("scene", "enemy"), false);

    f.target.document.hidden = false;
    f.hearing.onTokenUpdate(f.target.document, { hidden: false });

    assert.equal(f.detect(), false, "revealing outside sight must not restore hearing");

    f.hearing.contexts.push(f.target);
    const sight = { id: "basicSight", type: 0 };
    f.hearing.testDetection(sight, () => false, f.source, f.mode, f.config);

    assert.equal(f.detect(), false);

    f.hearing.testDetection(sight, () => true, f.source, f.mode, f.config);

    assert.equal(f.detect(), true, "seeing the enemy again restores hearing");
    f.memory.flush();
  }
});

test("reveal clears stale memory with hearing disabled and a different viewed scene", () => {
  const f = fixture();
  f.seen();
  f.memory.remember("other-scene", "enemy");
  f.memory.flush();
  f.settings.knownHearing = false;
  canvas.scene.id = "other-scene";

  const changed = f.hearing.onTokenUpdate(f.target.document, { hidden: false });

  assert.equal(changed, true);
  assert.equal(f.memory.has("scene", "enemy"), false);
  assert.equal(f.memory.has("other-scene", "enemy"), true);
});

test("movement and suppression updates preserve hearing history", () => {
  const f = fixture();
  f.seen();
  const updates = [
    { x: 500 },
    { flags: { "pf2e-all-edge-vision": { suppressHearing: true } } }
  ];
  for (const changes of updates) {
    const changed = f.hearing.onTokenUpdate(f.target.document, changes);

    assert.equal(changed, false);
    assert.equal(f.memory.has("scene", "enemy"), true);
  }
});

test("only successful visual tests in a canvas visibility context seed memory", () => {
  const f = fixture();
  const sight = { id: "basicSight", type: 0 };

  f.hearing.testDetection(sight, () => true, f.source, f.mode, f.config);

  assert.equal(f.memory.entries.size, 0);

  f.hearing.contexts.push(f.target);
  f.hearing.testDetection(sight, () => false, f.source, f.mode, f.config);

  assert.equal(f.memory.entries.size, 0);

  f.detect();

  assert.equal(f.memory.entries.size, 0);

  f.hearing.testDetection(sight, () => true, f.source, f.mode, f.config);

  assert.equal(f.memory.entries.size, 1);
  f.memory.flush();
});

test("GM omniscience, previews, blindness, and hidden tokens cannot seed history", () => {
  const mutations = [
    () => game.user.isGM = true,
    f => f.source.isBlinded = true,
    f => f.source.object.isPreview = true,
    f => f.target.isPreview = true,
    f => f.target.document.hidden = true
  ];
  for (const mutate of mutations) {
    const f = fixture();
    f.hearing.contexts.push(f.target);

    mutate(f);
    f.hearing.recordSight(f.source, f.target);

    assert.equal(f.memory.entries.size, 0);
  }
});

test("memory never overrides hearing restrictions or PF2e's own rejection", () => {
  const mutations = [
    f => f.conditions.add("undetected"),
    f => f.conditions.add("unnoticed"),
    f => f.listenerConditions.add("deafened"),
    f => f.target.document.hidden = true,
    f => f.target.document.getFlag = () => true,
    f => f.target.actor.emitsSound = false,
    f => f.source.active = false,
    f => f.source.object.isPreview = true
  ];
  for (const mutate of mutations) {
    const f = fixture();
    f.seen();

    mutate(f);

    assert.equal(f.detect(), false);
  }

  const f = fixture();
  f.seen();

  assert.equal(f.detect(() => false), false);

  f.conditions.add("hidden");

  assert.equal(f.detect(), true);
});

test("60-foot cap includes elevation, replaces scene range, and leaves inputs untouched", () => {
  const f = fixture();
  f.seen();

  f.config.tests[0].point.x = 1200;

  assert.equal(f.detect(), true);

  f.config.tests[0].point.x = 1201;

  assert.equal(f.detect(), false);

  f.config.tests[0].point = { x: 1000, y: 0, elevation: 50 };

  assert.equal(f.detect(), false);

  f.config.tests[0].point = { x: 600, y: 0 };
  const checkRange = (_source, mode) => {
    assert.equal(mode.range, Infinity);
    return true;
  };
  f.detect(checkRange);

  assert.equal(f.mode.range, Infinity);
  assert.equal(f.config.tests.length, 1);

  f.mode.range = 20;
  f.detect(checkRange);

  assert.equal(f.mode.range, 20);
});

test("anywhere removes the distance cap but keeps memory and condition restrictions", () => {
  const f = fixture();
  f.settings.hearingDistance = "anywhere";
  f.config.tests[0].point.x = 100000;

  assert.equal(f.detect(), false);

  f.seen();

  assert.equal(f.detect(), true);

  f.conditions.add("undetected");

  assert.equal(f.detect(), false);
});

test("metric scene hearing distances are converted from feet", () => {
  const f = fixture();
  f.seen();
  canvas.scene.grid.units = "m";
  canvas.scene.grid.distance = 1;

  f.config.tests[0].point.x = 1800;

  assert.equal(f.detect(), true);

  f.config.tests[0].point.x = 1900;

  assert.equal(f.detect(), false);
});

test("v14 hearing does not leak targets on another floor", () => {
  const f = fixture(14);
  f.seen();

  assert.equal(f.detect(), true);

  f.target.document.level = "b";

  assert.equal(f.detect(), false);
});

test("range-only hearing bypasses sound walls; strict mode delegates", () => {
  const f = fixture();
  f.seen();
  const check = () => f.hearing.testHearingLOS(() => false, f.source, f.mode, f.target, f.config.tests[0]);

  assert.equal(check(), true);

  f.settings.soundWalls = true;

  assert.equal(check(), false);
});

test("perimeter sources never extend nonvisual senses", () => {
  const f = fixture();
  f.seen();
  f.source[EDGE_SOURCE] = {};

  assert.equal(f.detect(), false);
  for (const type of [1, 2, 3]) {
    assert.equal(f.hearing.testDetection({ id: "other", type }, () => true, f.source, f.mode, f.config), false);
  }
});

test("toggle off and non-hostile targets restore native behavior", () => {
  const f = fixture();
  f.settings.knownHearing = false;

  assert.equal(f.detect(), true);

  f.settings.knownHearing = true;
  f.target.document.disposition = 1;

  assert.equal(f.detect(), true);

  f.target.document.disposition = -1;
  game.user.isGM = true;

  assert.equal(f.detect(), true);
});
