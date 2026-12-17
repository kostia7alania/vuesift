import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getClipboardValueText,
  getFieldItem,
  getFilteredStateItems,
} from '../src/pages/inspector/lib.ts';

const getItems = () =>
  Object.entries({
    profile: { addresses: [{ city: 'Paris', zip: 75001 }], active: true },
    status: 'Retired',
  }).map(([key, value]) =>
    getFieldItem('data', {
      key,
      kind: 'json',
      text: JSON.stringify(value),
      preview: '',
      editable: true,
    }),
  );

test('state filtering retains ancestor paths and reveals matching values', () => {
  const items = getItems();
  const result = getFilteredStateItems(items, 'paris');
  assert.deepEqual(result.expanded, [
    'data.profile.addresses[0]',
    'data.profile.addresses',
    'data.profile',
  ]);
  assert.equal(result.items.length, 1);
  const [address] = result.items[0].children[0].children;
  assert.deepEqual(
    address.children.map(({ label, text }) => [label, text]),
    [['city', '"Paris"']],
  );
  assert.equal(items[0].children[0].children[0].children.length, 2);
});

test('state filtering can match the full path, field label or displayed scalar', () => {
  const items = getItems();
  for (const query of ['data.profile.addresses[0].zip', 'zip', '75001']) {
    const result = getFilteredStateItems(items, query);
    assert.equal(
      result.items[0].children[0].children[0].children[0].path,
      'data.profile.addresses[0].zip',
    );
  }
  assert.deepEqual(getFilteredStateItems(items, 'unrelated'), {
    items: [],
    expanded: [],
  });
});

test('copy paths distinguish punctuation, numeric object keys and array indices', () => {
  const field = getFieldItem('setup', {
    key: 'a.b',
    kind: 'json',
    text: JSON.stringify({ 0: { '"': ['quoted'] } }),
    preview: '',
    editable: true,
  });
  assert.equal(field.path, 'setup["a.b"]');
  const [numeric] = field.children;
  assert.equal(numeric.path, 'setup["a.b"]["0"]');
  const [quote] = numeric.children;
  assert.equal(quote.path, 'setup["a.b"]["0"]["\\""]');
  assert.equal(quote.children[0].path, 'setup["a.b"]["0"]["\\""][0]');
  assert.equal(getClipboardValueText(quote.children[0]), '"quoted"');
});

test('clipboard distinguishes exact readonly JSON from normalized or clipped previews', () => {
  const field = {
    key: 'result',
    kind: 'json',
    text: '{ "result": 4 }',
    preview: '{…}',
    editable: false,
  };
  const complete = getFieldItem('computed', { ...field, isLossless: true });
  const normalized = getFieldItem('computed', { ...field, isLossless: false });
  const clipped = getFieldItem('computed', { ...field, text: '{ "' });
  assert.equal(complete.clipboardValue.isPreview, false);
  assert.equal(getClipboardValueText(complete), field.text);
  assert.equal(normalized.children[0].clipboardValue.isPreview, true);
  assert.equal(clipped.clipboardValue.isPreview, true);
  assert.equal(getClipboardValueText(clipped), field.preview);
});
