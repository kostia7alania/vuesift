import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getIsWidgetConnect,
  getIsWidgetHello,
  getIsWidgetPortMessage,
  getWidgetGripRect,
  widgetConnect,
  widgetHello,
} from '../src/pages/inspector/pageWidgetDevBridge.ts';

const extension = 'chrome-extension://test-id';
const site = 'https://fixture.test';
const frame = {};
const parent = {};
const nonce = 'private-nonce';
const readyToken = 'ready-only';

test('only the owned extension iframe can ask the broker for a port', () => {
  const hello = {
    isTrusted: true,
    source: frame,
    origin: extension,
    data: { type: widgetHello, readyToken },
  };
  assert.equal(getIsWidgetHello(hello, frame, extension, readyToken), true);
  for (const patch of [
    { source: parent },
    { source: {} },
    { origin: site },
    { isTrusted: false },
    { data: { type: widgetHello, readyToken: 'other' } },
  ])
    assert.equal(
      getIsWidgetHello({ ...hello, ...patch }, frame, extension, readyToken),
      false,
    );
});

test('the renderer checks the private nonce and authenticated port handoff', () => {
  const connect = {
    isTrusted: true,
    source: parent,
    origin: site,
    ports: [{}],
    data: { type: widgetConnect, nonce },
  };
  assert.equal(getIsWidgetConnect(connect, parent, site, nonce), true);
  for (const patch of [
    { source: frame },
    { origin: extension },
    { isTrusted: false },
    { ports: [] },
    { data: { type: widgetConnect, nonce: 'other' } },
  ])
    assert.equal(
      getIsWidgetConnect({ ...connect, ...patch }, parent, site, nonce),
      false,
    );
  assert.equal(
    getIsWidgetPortMessage({ isTrusted: true, data: { nonce } }, nonce),
    true,
  );
  assert.equal(
    getIsWidgetPortMessage({ isTrusted: false, data: { nonce } }, nonce),
    false,
  );
  assert.equal(
    getIsWidgetPortMessage(
      { isTrusted: true, data: { nonce: 'other' } },
      nonce,
    ),
    false,
  );
});

test('the host covers only the reported grip area inside the iframe', () => {
  const bounds = { width: 288, height: 121 };
  assert.deepEqual(
    getWidgetGripRect({ left: 5, top: 4, width: 120, height: 24 }, bounds),
    { left: 5, top: 4, width: 120, height: 24 },
  );
  assert.deepEqual(
    getWidgetGripRect({ left: -2, top: 98, width: 24, height: 26 }, bounds),
    { left: 0, top: 98, width: 22, height: 23 },
  );
  assert.equal(
    getWidgetGripRect({ left: 300, top: 2, width: 25, height: 24 }, bounds),
    null,
  );
  assert.equal(
    getWidgetGripRect({ left: 2, top: 2, width: Infinity, height: 24 }, bounds),
    null,
  );
  assert.equal(getWidgetGripRect(null, bounds), null);
});
