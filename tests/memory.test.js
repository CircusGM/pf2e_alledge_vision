import test from "node:test";
import assert from "node:assert/strict";
import { SeenMemory } from "../scripts/memory.js";

test("memory persists in a browser session and isolates scenes and users", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const memory = new SeenMemory({ storage, key: "world:userA" });

  memory.remember("sceneA", "enemy");
  memory.flush();

  assert.ok(new SeenMemory({ storage, key: "world:userA" }).has("sceneA", "enemy"));
  assert.equal(memory.has("sceneB", "enemy"), false);
  assert.equal(new SeenMemory({ storage, key: "world:userB" }).has("sceneA", "enemy"), false);

  memory.forget("sceneA", "enemy");
  memory.flush();

  assert.equal(memory.has("sceneA", "enemy"), false);
});

test("memory is bounded, supports per-scene resets, and tolerates storage failures", () => {
  const memory = new SeenMemory({
    key: "test",
    limit: 2,
    storage: {
      getItem() { throw Error(); },
      setItem() { throw Error(); }
    }
  });

  memory.remember("a", "1");
  memory.remember("b", "2");
  memory.remember("b", "3");

  assert.equal(memory.entries.size, 2);
  assert.equal(memory.has("a", "1"), false);

  memory.clear("a");

  assert.equal(memory.entries.size, 2);

  memory.clear("b");

  assert.equal(memory.entries.size, 0);
  memory.flush();
});

test("invalid persisted entries cannot seed hearing", () => {
  for (const value of ['{"bad":true}', '[[null,"a"],["a"],["a",2]]', 'broken']) {
    const memory = new SeenMemory({ key: "test", storage: { getItem: () => value } });

    assert.equal(memory.entries.size, 0);
  }
});
