export const MODULE_ID = "pf2e-all-edge-vision";

export function registerSettings(refresh) {
  const register = (key, name, hint, type, value, extra = {}) => game.settings.register(MODULE_ID, key, {
    name, hint, scope: "world", config: true, type, default: value, onChange: refresh, ...extra
  });
  register("edgeVision", "Expanded vision", "See from points along your token's edges as well as its center. Requires a square grid.", Boolean, true);
  register("knownHearing", "Hearing of previously seen enemies", "Show hearing silhouettes only for hostile enemies you have seen. Off restores PF2e's normal hearing, including never-seen enemies.", Boolean, true);
  register("edgeSamples", "Vision samples per token", "More samples improve coverage but cost performance. Start with 4 or 8.", Number, 8,
    { choices: { 4: "4 — corners (fastest)", 8: "8 — corners and edge midpoints", 16: "16 — denser edges", 32: "32 — very dense (expensive)" } });
  register("sourceBudget", "Total vision sample limit", "Limit extra samples across all tokens you view. Lower limits improve performance but can reduce edge coverage.", Number, 64,
    { range: { min: 8, max: 128, step: 8 } });
  register("hearingDistance", "Hearing: distance limit", "Choose a maximum distance or anywhere on the scene. Replaces the scene's hearing range for previously seen enemies.", String, "limited",
    { choices: { limited: "Maximum distance in feet", anywhere: "Anywhere on the scene" } });
  register("hearingRange", "Hearing: maximum feet", "A positive whole number of feet. Ignored when Anywhere is selected.", Number, 60,
    { onChange: async value => {
      const normalized = Number.isFinite(value) ? Math.max(1, Math.round(value)) : 60;
      if (normalized !== value && game.user.isGM) await game.settings.set(MODULE_ID, "hearingRange", normalized);
      else refresh();
    } });
  register("soundWalls", "Hearing: respect sound-blocking walls", "On blocks hearing when a sound-blocking wall lies between tokens. Off allows hearing around corners and through walls.", Boolean, false);
  game.settings.register(MODULE_ID, "resetMemory", {
    name: "Forget previously seen enemies", hint: "Clear your own hearing history for all scenes. This checkbox resets automatically; other players keep their history.",
    scope: "client", config: true, type: Boolean, default: false,
    onChange: async value => {
      if (!value) return;
      game.modules.get(MODULE_ID)?.api?.forget();
      await game.settings.set(MODULE_ID, "resetMemory", false);
    }
  });
}

/** Add the hearing suppression checkbox to Token Configuration. */
export function addTokenSetting(app, html) {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const document = app.document ?? app.object;
  const form = root?.matches("form") ? root : root?.querySelector("form");
  if (!form || !document?.getFlag || form.querySelector(".pf2e-all-edge-hearing")) return;
  const group = globalThis.document.createElement("div");
  group.className = "form-group pf2e-all-edge-hearing";
  const label = globalThis.document.createElement("label");
  label.textContent = "Suppress known-enemy hearing";
  const input = globalThis.document.createElement("input");
  input.type = "checkbox";
  input.name = `flags.${MODULE_ID}.suppressHearing`;
  input.checked = !!document.getFlag(MODULE_ID, "suppressHearing");
  label.append(input);
  const hint = globalThis.document.createElement("p");
  hint.className = "hint";
  hint.textContent = "Prevent players from hearing this enemy, for example after a successful Sneak. Sight is unaffected.";
  group.append(label, hint);
  const footer = form.querySelector("footer, .form-footer");
  if (footer) footer.before(group); else form.append(group);
}
