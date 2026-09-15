/** Return evenly spaced points around the inset token perimeter. */
export function perimeterPoints({ x, y, width, height }, count = 8, inset = 1) {
  if (![x, y, width, height].every(Number.isFinite) || width <= 2 || height <= 2) return [];
  if (![4, 8, 16, 32].includes(count)) count = 8;
  const pad = Math.min(Math.max(1, inset), width / 4, height / 4);
  const left = x + pad, right = x + width - pad;
  const top = y + pad, bottom = y + height - pad;
  const corners = [{ x: left, y: top }, { x: right, y: top },
    { x: right, y: bottom }, { x: left, y: bottom }];
  const points = [];
  // Interleave sides so a budget limit does not privilege one side of a token.
  for (let step = 0; step < count / 4; step++) {
    for (let side = 0; side < 4; side++) {
      const a = corners[side], b = corners[(side + 1) % 4];
      const t = step / (count / 4);
      points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return points;
}

/** Scene units, including elevation. Matches radial Foundry senses, not movement cost. */
export function radialDistance(a, b, gridSize, gridDistance) {
  if (!(gridSize > 0) || !(gridDistance > 0)) return Infinity;
  return Math.hypot((a.x - b.x) * gridDistance / gridSize,
    (a.y - b.y) * gridDistance / gridSize, (a.elevation ?? 0) - (b.elevation ?? 0));
}

/** PF2e normally uses feet; recognize common metric/imperial scene unit labels too. */
export function feetPerSceneUnit(units = "ft") {
  const unit = units.trim().toLowerCase();
  if (["m", "meter", "meters", "metre", "metres"].includes(unit)) return 1 / 0.3048;
  if (["km", "kilometer", "kilometers", "kilometre", "kilometres"].includes(unit)) return 1000 / 0.3048;
  if (["mi", "mile", "miles"].includes(unit)) return 5280;
  if (["yd", "yard", "yards"].includes(unit)) return 3;
  return 1;
}
