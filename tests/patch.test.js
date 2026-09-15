import test from "node:test";
import assert from "node:assert/strict";
import { wrapMethod } from "../scripts/patch.js";
import { MODULE_ID } from "../scripts/settings.js";

test("missing libWrapper fails without replacing the target method", () => {
  const object = { method() { return 42; } };
  const original = object.method;

  for (const library of [undefined, {}, { register: true }]) {
    globalThis.libWrapper = library;

    assert.throws(
      () => wrapMethod("example.method", object, "method", () => false),
      /libWrapper is required/
    );
    assert.equal(object.method, original);
    assert.equal(object.method(), 42);
  }
  delete globalThis.libWrapper;
});

test("wrappers register with libWrapper using the module ID and correct type", () => {
  const calls = [];
  globalThis.libWrapper = { register: (...args) => calls.push(args) };
  const object = { method() {} };
  const original = object.method;
  const passthrough = function (wrapped, ...args) { return wrapped(...args); };
  const detection = () => false;

  try {
    wrapMethod("example.method", object, "method", passthrough);
    wrapMethod("example.method", object, "method", detection, "MIXED");

    assert.deepEqual(calls, [
      [MODULE_ID, "example.method", passthrough, "WRAPPER"],
      [MODULE_ID, "example.method", detection, "MIXED"]
    ]);
    assert.equal(object.method, original);
  } finally {
    delete globalThis.libWrapper;
  }
});

test("missing target APIs are rejected before registration", () => {
  const calls = [];
  globalThis.libWrapper = { register: (...args) => calls.push(args) };

  try {
    assert.throws(
      () => wrapMethod("example.missing", {}, "missing", () => true),
      /Missing API: example.missing/
    );
    assert.equal(calls.length, 0);
  } finally {
    delete globalThis.libWrapper;
  }
});
