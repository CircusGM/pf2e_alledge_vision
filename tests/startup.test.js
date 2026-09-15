import test from "node:test";
import assert from "node:assert/strict";

test("startup stops before accessing canvas APIs when libWrapper is unavailable", async () => {
  const cases = [
    { name: "missing module", active: undefined, library: { register() {} } },
    { name: "disabled module", active: false, library: { register() {} } },
    { name: "missing API", active: true, library: undefined }
  ];

  try {
    for (const { name, active, library } of cases) {
      const hooks = new Map();
      const warnings = [];
      globalThis.Hooks = {
        once: (event, callback) => hooks.set(event, callback),
        on() { throw new Error("Feature hooks must not be installed"); }
      };
      globalThis.game = {
        system: { id: "pf2e" },
        release: { generation: 13 },
        modules: new Map(active === undefined ? [] : [["lib-wrapper", { active }]])
      };
      globalThis.ui = { notifications: { warn: message => warnings.push(message) } };
      globalThis.libWrapper = library;
      // No Foundry canvas globals: reaching canvas setup would throw.
      await import(`../scripts/main.js?startup=${encodeURIComponent(name)}`);

      hooks.get("ready")();

      assert.equal(warnings.length, 1, name);
      assert.match(warnings[0], /required libWrapper/);
    }
  } finally {
    for (const key of ["Hooks", "game", "ui", "libWrapper"]) delete globalThis[key];
  }
});
