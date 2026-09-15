import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const manifest = JSON.parse(readFileSync("module.json", "utf8"));
assert.equal(manifest.id, "pf2e-all-edge-vision");
assert.equal(manifest.compatibility.minimum, "13");
assert.equal(manifest.compatibility.maximum, "14");
assert.ok(Array.isArray(manifest.authors) && manifest.authors.length > 0, "At least one author is required");
for (const author of manifest.authors) {
  assert.ok(typeof author?.name === "string" && author.name.trim(), "Each author needs a name");
  for (const field of ["discord", "email", "url"]) {
    if (author[field] !== undefined) assert.equal(typeof author[field], "string", `Author ${field} must be a string`);
  }
}
for (const [field, token] of Object.entries({ version: "VERSION", url: "URL", manifest: "MANIFEST", download: "DOWNLOAD" })) {
  assert.equal(manifest[field], `#{${token}}#`, `Source ${field} must remain a release template`);
}
for (const field of ["license", "readme"]) assert.ok(existsSync(manifest[field]), field);
for (const file of manifest.esmodules) assert.ok(existsSync(file), file);
for (const folder of ["scripts", "tests", "tools"]) {
  for (const name of readdirSync(folder).filter(f => /\.(m?js)$/.test(f))) {
    execFileSync(process.execPath, ["--check", `${folder}/${name}`], { stdio: "inherit" });
  }
}
console.log("Manifest and JavaScript syntax checks passed.");
