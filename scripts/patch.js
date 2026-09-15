import { MODULE_ID } from "./settings.js";

/** Register method wrappers through libWrapper. */
export function wrapMethod(path, object, method, wrapper, type = "WRAPPER") {
  if (typeof object?.[method] !== "function") throw new Error(`Missing API: ${path}`);
  if (typeof globalThis.libWrapper?.register !== "function") {
    throw new Error("libWrapper is required to register module wrappers");
  }
  libWrapper.register(MODULE_ID, path, wrapper, type);
}
