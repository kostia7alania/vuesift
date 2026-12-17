import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getIsWidgetConnect,
  getIsWidgetHello,
  getIsWidgetPortMessage,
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
