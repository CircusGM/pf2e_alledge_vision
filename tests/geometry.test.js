import test from "node:test";
import assert from "node:assert/strict";
import { perimeterPoints, radialDistance } from "../scripts/geometry.js";

test("all densities distribute unique inset points on all four sides", () => {
  for (const count of [4, 8, 16, 32]) {
    const points = perimeterPoints({ x: 100, y: 200, width: 200, height: 100 }, count);
    assert.equal(points.length, count);
    assert.equal(new Set(points.map(p => `${p.x},${p.y}`)).size, count);
    for (const p of points) {
      assert.ok(p.x >= 101 && p.x <= 299 && p.y >= 201 && p.y <= 299);
      assert.ok(p.x === 101 || p.x === 299 || p.y === 201 || p.y === 299);
    }
    assert.deepEqual(points.slice(0, 4), [{ x: 101, y: 201 }, { x: 299, y: 201 },
      { x: 299, y: 299 }, { x: 101, y: 299 }]);
  }
});

test("invalid token dimensions produce no perimeter points", () => {
  for (const width of [0, -1, 1, NaN, Infinity]) {
    assert.deepEqual(perimeterPoints({ x: 0, y: 0, width, height: 100 }), []);
  }
});

test("radial hearing range includes vertical distance and rejects missing grid scale", () => {
  assert.equal(radialDistance({ x: 0, y: 0 }, { x: 1200, y: 0 }, 100, 5), 60);
  assert.equal(radialDistance({ x: 0, y: 0 }, { x: 600, y: 0, elevation: 40 }, 100, 5), 50);
  assert.equal(radialDistance({ x: 0, y: 0 }, { x: 0, y: 0 }, 0, 5), Infinity);
});

test("sixteen samples include an upper-edge quarter point that eight samples miss", () => {
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const nearQuarterPoint = p => p.y === 1 && p.x > 24 && p.x < 27;

  assert.equal(perimeterPoints(box, 8).some(nearQuarterPoint), false);
  assert.equal(perimeterPoints(box, 16).some(nearQuarterPoint), true);
});
