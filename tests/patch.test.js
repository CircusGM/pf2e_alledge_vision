import test from "node:test";
import assert from "node:assert/strict";
import { wrapMethod } from "../scripts/patch.js";

test("fallback preserves receiver, arguments, return value and earlier wrappers", () => {
  delete globalThis.libWrapper;
  const calls = [];
  const object = {
    value: 3,
    method(n) {
      calls.push({ receiver: this, argument: n });
      return this.value + n;
    }
  };
  const original = object.method;
  object.method = function (n) {
    return original.call(this, n) * 10;
  };

  wrapMethod("example.method", object, "method", function (wrapped, n) {
    return wrapped(n * 2) + this.value;
  });
  const result = object.method(4);

  assert.equal(result, 113);
  assert.deepEqual(calls, [{ receiver: object, argument: 8 }]);
});

test("short-circuiting detection wrappers register as MIXED with libWrapper", () => {
  const calls = [];
  globalThis.libWrapper = { register: (...args) => calls.push(args) };
  const object = { method() {} };

  try {
    wrapMethod("example.method", object, "method", () => false, "MIXED");

    assert.equal(calls[0][3], "MIXED");
  } finally {
    delete globalThis.libWrapper;
  }
});
