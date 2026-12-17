import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import { test } from 'node:test';
import { stripTypeScriptTypes } from 'node:module';

const source = stripTypeScriptTypes(
  readFileSync(
    new URL('../src/pages/inspector/api/probe.ts', import.meta.url),
    'utf8',
  ),
).replace('export async function', 'async function');

function fixture(code) {
  const context = createContext({
    crypto: { randomUUID: () => 'document-a' },
    URL,
  });
  new Script(`
    globalThis.location = { href: 'https://example.test/iframe' };
    ${code}
    ${source}
    globalThis.run = inspectVue;
  `).runInContext(context);
  return {
    context,
    run: context.run,
    evaluate: (code) => new Script(code).runInContext(context),
  };
}

const vue2 = `
  const root = { _isVue: true, _uid: 0, $options: {name:'App', _base:{version:'2.7.16'}}, $children: [], $props: {}, $data: {} };
  const child = { _isVue: true, _uid: 1, $options: {name:'Editor', computed:{label(){}}}, $children: [], $parent:root,
    $props:{title:'Hello', count:1, enabled:true}, $data:{draft:{name:'before',items:[1,2]}, cycle:null, absent:undefined}, label:'Derived',
    $set(object,key,value){object[key]=value}, $forceUpdate(){this.forced=true}, async $nextTick(){} };
  child.$data.cycle = child.$data;
  root.$children.push(child); root.$root=root; child.$root=root;
  globalThis.child=child;
  globalThis.document={querySelectorAll:()=>[{__vue__:child},{__vue__:root}]};
`;

test('Vue 2: discover roots/children once, edit JSON and restore exact prior value', async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: 'scan' });
  assert.equal(scan.components.length, 2);
  const id = scan.components.find((item) => item.name === 'Editor').id;
  const detail = await f.run({ op: 'detail', id });
  const field = detail.component.sections
    .find((section) => section.name === 'data')
    .fields.find((field) => field.key === 'draft');
  const changed = await f.run({
    op: 'set',
    id,
    token: scan.token,
    scope: 'data',
    key: 'draft',
    kind: 'json',
    text: '{"name":"after","items":[3]}',
    expected: field,
  });
  assert.equal(changed.ok, true);
  assert.equal(f.evaluate('child.$data.draft.name'), 'after');
  const undo = await f.run({
    op: 'set',
    id,
    scope: 'data',
    key: 'draft',
    kind: changed.before.kind,
    text: changed.before.text,
    expected: changed.after,
  });
  assert.equal(undo.ok, true);
  assert.equal(
    f.evaluate('JSON.stringify(child.$data.draft)'),
    '{"name":"before","items":[1,2]}',
  );
  assert.equal(f.evaluate('child.forced'), true);
});

test('Stale values, changed documents and removed components never receive writes', async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: 'scan' });
  const id = scan.components[1].id;
  f.evaluate('child.$props.count=2');
  const request = {
    op: 'set',
    id,
    scope: 'props',
    key: 'count',
    kind: 'json',
    text: '3',
    expected: { kind: 'json', text: '1' },
  };
  assert.equal((await f.run(request)).ok, false);
  assert.equal(f.evaluate('child.$props.count'), 2);
  assert.equal((await f.run({ ...request, token: 'old-document' })).ok, false);
  f.evaluate('child._isDestroyed=true');
  assert.equal(
    (await f.run({ ...request, expected: { kind: 'json', text: '2' } })).ok,
    false,
  );
  assert.equal(f.evaluate('child.$props.count'), 2);
});

test('Unsupported/cyclic values stay read-only and prototype paths are rejected', async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: 'scan' });
  const id = scan.components[1].id;
  const detail = await f.run({ op: 'detail', id });
  const data = detail.component.sections.find(
    (section) => section.name === 'data',
  );
  assert.equal(
    data.fields.find((field) => field.key === 'cycle').editable,
    false,
  );
  assert.equal(
    detail.component.sections.find((section) => section.name === 'computed')
      .fields[0].editable,
    false,
  );
  assert.equal(
    (await f.run({ op: 'set', id, scope: 'props', key: '__proto__' })).ok,
    false,
  );
  assert.equal(
    (await f.run({ op: 'set', id, scope: 'computed', key: 'label' })).ok,
    false,
  );
});

test('Vue 3: discover fragments and shadow roots, edit setup via ref-unwrapping proxy', async () => {
  const f = fixture(`
    const ref={value:2};
    const setup=new Proxy({counter:ref}, {get:(o,k)=>o[k]?.value ?? o[k],set:(o,k,v)=>{o[k].value=v;return true}});
    const root={uid:0,type:{name:'App3'},props:{},data:{},setupState:{},appContext:{app:{version:'3.5.0'}},proxy:{async $nextTick(){}}};
    const child={uid:1,type:{__name:'Counter'},parent:root,props:{label:'Count'},data:{},setupState:setup,appContext:root.appContext,proxy:root.proxy};
    root.subTree={children:[{children:[{component:child}]}]};
    globalThis.ref=ref;
    globalThis.document={querySelectorAll:()=>[{shadowRoot:{querySelectorAll:()=>[{__vueParentComponent:child}]}},{__vue_app__:{_instance:root}}]};
  `);
  const scan = await f.run({ op: 'scan' });
  assert.equal(scan.components.length, 2);
  const id = scan.components.find((item) => item.name === 'Counter').id;
  const result = await f.run({
    op: 'set',
    id,
    scope: 'setup',
    key: 'counter',
    kind: 'json',
    text: '7',
    expected: { kind: 'json', text: '2' },
  });
  assert.equal(result.ok, true);
  assert.equal(f.evaluate('ref.value'), 7);
});

test('Rescan preserves IDs without retaining unmounted instances', async () => {
  const f = fixture(vue2);
  const first = await f.run({ op: 'scan' });
  const next = await f.run({ op: 'scan' });
  assert.equal(first.components[1].id, next.components[1].id);
  f.evaluate(
    'root.$children=[]; document.querySelectorAll=()=>[{__vue__:root}]',
  );
  const last = await f.run({ op: 'scan' });
  assert.equal(last.components.length, 1);
  assert.equal(
    (await f.run({ op: 'detail', id: first.components[1].id })).ok,
    false,
  );
});

test('Sparse/custom arrays cannot lose data through a JSON round trip', async () => {
  const f = fixture(vue2);
  f.evaluate(
    "child.$data.sparse=[1]; child.$data.sparse.length=3; child.$data.extra=[1];child.$data.extra.label='keep'",
  );
  const scan = await f.run({ op: 'scan' });
  const detail = await f.run({ op: 'detail', id: scan.components[1].id });
  const fields = detail.component.sections.find(
    (section) => section.name === 'data',
  ).fields;
  assert.equal(fields.find((field) => field.key === 'sparse').editable, false);
  assert.equal(fields.find((field) => field.key === 'extra').editable, false);
});

test('Rejected setter reports actual value instead of claiming it was saved', async () => {
  const f = fixture(vue2);
  f.evaluate(
    "Object.defineProperty(child.$data,'fixed',{get:()=>1,set:()=>{},enumerable:true})",
  );
  const scan = await f.run({ op: 'scan' });
  const result = await f.run({
    op: 'set',
    id: scan.components[1].id,
    scope: 'data',
    key: 'fixed',
    kind: 'json',
    text: '2',
    expected: { kind: 'json', text: '1' },
  });
  assert.equal(result.ok, true);
  assert.equal(result.applied, false);
  assert.equal(result.after.text, '1');
});

test('HTTP pages without randomUUID still get a document identity', async () => {
  const f = fixture(vue2);
  f.evaluate(
    'crypto.randomUUID=undefined;crypto.getRandomValues=array=>{array.fill(17);return array}',
  );
  const scan = await f.run({ op: 'scan' });
  assert.equal(scan.ok, true);
  assert.equal(scan.token, '17-17-17-17');
});

test('Aggregated devtools hooks do not duplicate apps from other frames', async () => {
  const f = fixture(vue2);
  f.evaluate(
    "globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={apps:[{_container:{ownerDocument:{}},_instance:{uid:5,type:{name:'ForeignApp'},props:{},data:{},setupState:{}}}]}",
  );
  const scan = await f.run({ op: 'scan' });
  assert.equal(scan.components.length, 2);
  assert.equal(
    scan.components.some((component) => component.name === 'ForeignApp'),
    false,
  );
});

const production3 = `
  const app={version:'3.5.13',_instance:null};
  const root={uid:0,type:{name:'ProductionApp'},props:{readonly:1},data:{},setupState:{count:2},appContext:{app}};
  const container={ownerDocument:null,__vue_app__:app,_vnode:{component:root}};
  app._container=container;
  globalThis.document={querySelectorAll:()=>[container]};container.ownerDocument=document;
  globalThis.app=app;globalThis.root=root;
`;

test('Vue 3 production root is discovered without dev-only DOM or app references', async () => {
  const f = fixture(production3);
  const scan = await f.run({ op: 'scan' });
  assert.equal(scan.ok, true);
  assert.equal(scan.components[0].name, 'ProductionApp');
  assert.equal(f.evaluate('app._instance'), null);
});

test('Vue 2 attach emits init once and leaves application props unchanged', async () => {
  const f = fixture(
    vue2 +
      `
    root.$options._base.config={devtools:false};globalThis.events=[];globalThis.messages=[];
    globalThis.postMessage=(...args)=>messages.push(args);
    globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={devtoolsVersion:'6.0',enabled:false,emit:(...args)=>events.push(args)};
  `,
  );
  const scan = await f.run({ op: 'scan' });
  const request = {
    op: 'attach',
    id: scan.components[1].id,
    token: scan.token,
  };
  const result = await f.run(request);
  assert.equal(result.ok, true);
  assert.equal(result.attachment.version, '2.7.16');
  assert.equal(result.attachment.requested, true);
  assert.equal(f.evaluate('events[0][0]'), 'init');
  assert.equal(f.evaluate('events[0][1]===root.$options._base'), true);
  assert.equal(f.evaluate('root.$options._base.config.devtools'), true);
  assert.equal(f.evaluate('child.$props.title'), 'Hello');
  assert.equal(f.evaluate('messages.length'), 1);
  assert.equal((await f.run(request)).attachment.alreadyRegistered, true);
  assert.equal(f.evaluate('events.length'), 1);
});

test('Vue 2 wrong/missing hook and changed document do not change config', async () => {
  const f = fixture(
    vue2 +
      `root.$options._base.config={devtools:false};globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={devtoolsVersion:'7.0',emit(){throw Error('must not emit')}};`,
  );
  const scan = await f.run({ op: 'scan' });
  const request = {
    op: 'attach',
    id: scan.components[0].id,
    token: scan.token,
  };
  assert.match((await f.run(request)).error, /requires Vue Devtools v6/);
  assert.equal(f.evaluate('root.$options._base.config.devtools'), false);
  f.evaluate('delete globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__');
  assert.match((await f.run(request)).error, /No Vue Devtools hook/);
  assert.equal(f.evaluate('root.$options._base.config.devtools'), false);
  assert.match(
    (await f.run({ ...request, token: 'other-document' })).error,
    /Document changed/,
  );
});

test('Vue 3 attach exposes only debug root and exact initialization types', async () => {
  const f = fixture(
    production3 +
      `globalThis.events=[];globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={devtoolsVersion:'7.0',emit:(...args)=>events.push(args)};`,
  );
  const scan = await f.run({ op: 'scan' });
  const result = await f.run({
    op: 'attach',
    id: scan.components[0].id,
    token: scan.token,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attachment.limited, true);
  assert.equal(f.evaluate('app._instance===root'), true);
  assert.equal(f.evaluate('events[0][0]'), 'app:init');
  assert.equal(f.evaluate('events[0][1]===app'), true);
  assert.equal(f.evaluate('events[0][2]'), '3.5.13');
  assert.equal(
    f.evaluate(
      "events[0][3].Fragment===Symbol.for('v-fgt') && events[0][3].Text===Symbol.for('v-txt') && events[0][3].Comment===Symbol.for('v-cmt') && events[0][3].Static===Symbol.for('v-stc')",
    ),
    true,
  );
  assert.equal(f.evaluate('root.props.readonly'), 1);
  assert.equal(f.evaluate('root.setupState.count'), 2);
});

test('Failed attach rolls back debug fields and allows a later retry', async () => {
  const f = fixture(
    production3 +
      `globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={devtoolsVersion:'6.0',enabled:false,emit(){throw Error('backend unavailable')}};`,
  );
  const scan = await f.run({ op: 'scan' });
  const request = {
    op: 'attach',
    id: scan.components[0].id,
    token: scan.token,
  };
  assert.equal((await f.run(request)).ok, false);
  assert.equal(f.evaluate('app._instance'), null);
  assert.equal(f.evaluate('__VUE_DEVTOOLS_GLOBAL_HOOK__.enabled'), false);
  f.evaluate('__VUE_DEVTOOLS_GLOBAL_HOOK__.emit=()=>{}');
  assert.equal((await f.run(request)).attachment.requested, true);
});

test('Existing Vue 3 app record prevents duplicate registration', async () => {
  const f = fixture(
    production3 +
      `globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={devtoolsVersion:'7.0',appRecords:[{app}],emit(){throw Error('duplicate')}};`,
  );
  const scan = await f.run({ op: 'scan' });
  const result = await f.run({
    op: 'attach',
    id: scan.components[0].id,
    token: scan.token,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attachment.alreadyRegistered, true);
  assert.equal(result.attachment.requested, false);
});

test('component bounds require the document token and a connected local Vue 2 root', async () => {
  const f = fixture(vue2);
  f.evaluate(`
    document.documentElement = { clientWidth: 100, clientHeight: 100 };
    child.$el = {
      nodeType: 1, ownerDocument: document, isConnected: true,
      getClientRects: () => [{left: -5, top: 10, right: 30, bottom: 20}],
    };
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const request = { op: 'bounds', id: components[1].id };
  assert.equal((await f.run(request)).ok, false);
  assert.equal((await f.run({ ...request, token: 'stale' })).ok, false);
  assert.deepEqual(structuredClone(await f.run({ ...request, token })), {
    ok: true,
    rects: [{ x: 0, y: 10, width: 30, height: 10 }],
  });
  f.evaluate('child.$el.isConnected = false');
  assert.equal((await f.run({ ...request, token })).rects.length, 0);
  f.evaluate('child.$el.isConnected = true; child.$el.ownerDocument = {}');
  assert.equal((await f.run({ ...request, token })).rects.length, 0);
});

test('retained Vue 3 production fragments outline live branches without crossing documents', async () => {
  const f = fixture(`
    const container = {};
    globalThis.document = {
      documentElement: {clientWidth: 100, clientHeight: 100},
      querySelectorAll: () => [container],
      createRange: () => ({
        selectNodeContents() {},
        getClientRects: () => [{left: 0, top: 0, right: 4, bottom: 5}],
      }),
    };
    const el = (left, ownerDocument = document) => ({
      nodeType: 1, ownerDocument, isConnected: true,
      getClientRects: () => [{left, top: 10, right: left + 5, bottom: 20}],
    });
    const live = {el: el(40)};
    const inactive = {el: el(55)};
    const text = {el: {nodeType: 3, isConnected: true, ownerDocument: document, textContent: 'root text'}};
    const app = {version: '3.5.0', _container: container};
    const root = {uid: 0, type: {name: 'Fragment'}, appContext: {app}, subTree: {
      el: {nodeType: 8, isConnected: true, ownerDocument: document},
      children: [
        text,
        {suspense: {activeBranch: live, pendingBranch: inactive}},
        {el: el(65, {})},
        {el: el(150)},
      ],
    }};
    container.__vue_app__ = app;
    container._vnode = {component: root};
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const result = await f.run({ op: 'bounds', id: components[0].id, token });
  assert.deepEqual(structuredClone(result.rects), [
    { x: 0, y: 0, width: 4, height: 5 },
    { x: 40, y: 10, width: 5, height: 10 },
  ]);
});

test('only explicit token-guarded expose places a Vue 2 public instance in Console and release works after removal', async () => {
  const f = fixture(vue2);
  const { token, components } = await f.run({ op: 'scan' });
  const request = { op: 'exposeConsole', id: components[1].id };
  assert.equal(f.evaluate("Object.hasOwn(globalThis, '$vs0')"), false);
  assert.equal((await f.run(request)).ok, false);
  assert.equal((await f.run({ ...request, token: 'stale' })).ok, false);
  assert.deepEqual(structuredClone(await f.run({ ...request, token })), {
    ok: true,
    name: 'Editor',
  });
  assert.equal(f.evaluate('$vs0 === child'), true);
  assert.equal(f.evaluate("Object.hasOwn(globalThis, '$vm0')"), false);
  assert.equal(
    (await f.run({ ...request, id: components[0].id, token })).ok,
    true,
  );
  assert.equal(f.evaluate('$vs0 === root'), true);
  f.evaluate('root._isDestroyed = true; child._isDestroyed = true');
  await f.run({ op: 'scan' });
  assert.equal(
    (await f.run({ op: 'releaseConsole', token: 'stale' })).ok,
    false,
  );
  assert.equal(f.evaluate('$vs0 === root'), true);
  assert.equal((await f.run({ op: 'releaseConsole', token })).released, true);
  assert.equal(f.evaluate("Object.hasOwn(globalThis, '$vs0')"), false);
  assert.equal((await f.run({ op: 'releaseConsole', token })).released, false);
});

test('Vue 3 Console exposure uses the public proxy and preserves a foreign or replaced descriptor', async () => {
  const f = fixture(`
    const proxy = {public: true};
    const root = {uid: 0, type: {name: 'App3'}, proxy, appContext: {app: {version: '3'}}};
    globalThis.document = {querySelectorAll: () => [{__vue_app__: {_instance: root}}]};
    Object.defineProperty(globalThis, '$vs0', {value: 42, configurable: true});
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const expose = { op: 'exposeConsole', id: components[0].id, token };
  assert.match((await f.run(expose)).error, /already has/);
  assert.equal(f.evaluate('$vs0'), 42);
  f.evaluate('delete globalThis.$vs0; root.proxy = null');
  assert.match((await f.run(expose)).error, /no public/);
  f.evaluate('root.proxy = proxy');
  assert.equal((await f.run(expose)).name, 'App3');
  assert.equal(f.evaluate('$vs0 === proxy'), true);
  f.evaluate(`
    Object.defineProperty(globalThis, '$vs0', {
      get() { throw new Error('do not invoke a page getter'); },
      configurable: true,
    });
  `);
  assert.match(
    (await f.run({ op: 'releaseConsole', token })).error,
    /already has/,
  );
  assert.match((await f.run(expose)).error, /already has/);
  assert.equal(
    f.evaluate(
      "typeof Object.getOwnPropertyDescriptor(globalThis, '$vs0').get",
    ),
    'function',
  );
});

test('only complete JSON and undefined snapshots are lossless, including read-only computed values', async () => {
  const f = fixture(vue2);
  f.evaluate(`
    child.$data.long = 'x'.repeat(100100);
    child.$data.sparse = [1, , 3];
    child.$data.negativeZero = { count: -0 };
    child.$data.failure = { get value() { throw new Error('unavailable'); } };
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const { component } = await f.run({
    op: 'detail',
    id: components[1].id,
    token,
  });
  const data = component.sections.find(({ name }) => name === 'data').fields;
  const computed = component.sections.find(
    ({ name }) => name === 'computed',
  ).fields;
  const exact = (key) => data.find((field) => field.key === key).isLossless;
  assert.equal(exact('draft'), true);
  assert.equal(exact('absent'), true);
  for (const key of ['long', 'cycle', 'sparse', 'negativeZero', 'failure'])
    assert.equal(exact(key), false);
  assert.equal(computed[0].editable, false);
  assert.equal(computed[0].isLossless, true);
});

test('a display:contents Vue root uses the bounds of its visible rendered children', async () => {
  const f = fixture(vue2);
  f.evaluate(`
    document.documentElement = { clientWidth: 100, clientHeight: 100 };
    globalThis.getComputedStyle = () => ({ display: 'contents' });
    const element = {
      nodeType: 1, ownerDocument: document, isConnected: true,
      getClientRects: () => [{ left: 10, top: 15, right: 30, bottom: 40 }],
    };
    child.$el = {
      nodeType: 1, ownerDocument: document, isConnected: true,
      getClientRects: () => [], childNodes: [element],
    };
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const result = await f.run({ op: 'bounds', id: components[1].id, token });
  assert.deepEqual(structuredClone(result.rects), [
    { x: 10, y: 15, width: 20, height: 25 },
  ]);
});

test('focused field snapshots require the document token and skip unrelated getters', async () => {
  const f = fixture(vue2);
  f.evaluate(`
    globalThis.getterCalls = 0;
    Object.defineProperty(child, 'label', { get() { return ++getterCalls; } });
  `);
  const { token, components } = await f.run({ op: 'scan' });
  const id = components.find(({ name }) => name === 'Editor').id;
  const fields = [{ scope: 'data', key: 'draft' }];
  assert.equal((await f.run({ op: 'fields', id, fields })).ok, false);
  const first = await f.run({ op: 'fields', id, token, fields });
  assert.equal(first.component.sections.length, 1);
  assert.equal(first.component.sections[0].fields[0].key, 'draft');
  assert.equal(f.evaluate('getterCalls'), 0);
  const computed = await f.run({
    op: 'fields',
    id,
    token,
    fields: [{ scope: 'computed', key: 'label' }],
  });
  assert.equal(computed.component.sections[0].fields[0].editable, false);
  assert.equal(f.evaluate('getterCalls'), 1);
});
