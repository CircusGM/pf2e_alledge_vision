/** Cooperative wrapper, with libWrapper integration when installed. */
export function wrapMethod(path, object, method, wrapper, type = "WRAPPER") {
  if (typeof object?.[method] !== "function") throw new Error(`Missing API: ${path}`);
  if (globalThis.libWrapper?.register) {
    libWrapper.register("pf2e-all-edge-vision", path, wrapper, type);
  } else {
    const original = object[method];
    object[method] = function (...args) {
      return wrapper.call(this, original.bind(this), ...args);
    };
  }
}
