import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const json = (path) => JSON.parse(read(path));
const en = json('public/_locales/en/messages.json');
const ru = json('public/_locales/ru/messages.json');
assert.deepEqual(
  Object.keys(en).sort(),
  Object.keys(ru).sort(),
  'Locale key parity',
);
for (const filename of readdirSync(new URL('../src', import.meta.url), {
  recursive: true,
})) {
  if (!/\.(ts|vue)$/.test(filename)) continue;
  for (const [, key] of read(`src/${filename}`)
    .toString()
    .matchAll(/\bt\(['"](\w+)['"]/g)) {
    assert.ok(en[key], `Missing translation: ${key}`);
  }
}
for (const messages of [en, ru]) {
  assert.ok(messages.appName.message.length <= 75, 'Localized name limit');
  assert.ok(
    messages.appDescription.message.length <= 132,
    'Localized description limit',
  );
}
for (const size of [16, 32, 48, 128, 256, 512]) {
  const png = read(`public/icons/${size}.png`);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}
if (process.argv.includes('--build')) {
  const manifest = json('.output/chrome-mv3/manifest.json');
  assert.equal(manifest.version, json('package.json').version);
  assert.deepEqual(
    manifest.permissions.toSorted(),
    [
      'activeTab',
      'scripting',
      'webNavigation',
      'sidePanel',
      'storage',
    ].toSorted(),
  );
  assert.deepEqual(manifest.optional_host_permissions.toSorted(), [
    'http://*/*',
    'https://*/*',
  ]);
  assert.equal(manifest.minimum_chrome_version, '116');
  assert.equal(manifest.side_panel?.default_path, 'sidepanel.html');
  assert.deepEqual(
    manifest.background,
    { service_worker: 'background.js' },
    'Only the on-demand page-controls worker is declared',
  );
  const widget = read('.output/chrome-mv3/page-widget.js');
  assert.ok(widget.length, 'Bundled page widget');
  assert.ok(
    !widget.includes('vuetweak:widget-ready'),
    'No dev broker in production',
  );
  assert.equal(
    manifest.content_scripts,
    undefined,
    'Probe and page widget must remain on demand',
  );
  assert.equal(
    manifest.web_accessible_resources,
    undefined,
    'Page widget assets stay internal to the extension',
  );
  assert.ok(
    !JSON.stringify(manifest).includes('localhost'),
    'No localhost production permission/CSP',
  );
  for (const field of [
    manifest.name,
    manifest.description,
    manifest.action.default_title,
  ]) {
    const key = /^__MSG_(\w+)__$/.exec(field)?.[1];
    assert.ok(key && en[key], `Missing manifest translation: ${field}`);
  }
  const files = readdirSync(new URL('../.output/chrome-mv3', import.meta.url), {
    recursive: true,
  });
  assert.ok(
    !files.includes('page-widget-frame.html'),
    'No dev widget frame in production',
  );
  assert.ok(
    !files.some((file) =>
      /(^|\/)(docs|tests|branding|store|\.agents)(\/|$)/.test(file),
    ),
    'No research/test files in production',
  );
  console.log('Production manifest and package boundaries: OK');
}
console.log('Locale keys, store metadata and 6 PNG dimensions: OK');
