import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const json = path => JSON.parse(read(path));
for (const filename of ["probe.js", "popup.js", "dev/reload.js"]) {
  const result = spawnSync(process.execPath, ["--check", new URL(`../${filename}`, import.meta.url).pathname], { stdio: "inherit" });
  assert.equal(result.status, 0, `${filename}: syntax`);
}
const manifest = json("manifest.json");
const en = json("_locales/en/messages.json");
const ru = json("_locales/ru/messages.json");
assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort(), "Locale key parity");
const refs = [...read("popup.html").toString().matchAll(/data-i18n(?:-placeholder|-aria)?="(\w+)"/g)].map(match => match[1]);
refs.push(...[...read("popup.js").toString().matchAll(/\bt\("(\w+)"/g)].map(match => match[1]));
for (const key of refs) assert.ok(en[key], `Missing translation: ${key}`);
for (const messages of [en, ru]) {
  assert.ok(messages.appName.message.length <= 75, "Localized name limit");
  assert.ok(messages.appDescription.message.length <= 132, "Localized description limit");
}
for (const field of [manifest.name, manifest.description, manifest.action.default_title]) {
  const key = /^__MSG_(\w+)__$/.exec(field)?.[1];
  assert.ok(key && en[key], `Missing manifest translation: ${field}`);
}
for (const size of [16, 32, 48, 128, 256, 512]) {
  const png = read(`icons/${size}.png`);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}
console.log("Syntax, localized metadata, locale keys and 6 PNG icon dimensions: OK");
