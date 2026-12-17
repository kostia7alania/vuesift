import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script, createContext } from "node:vm";
import { test } from "node:test";

const source = readFileSync(new URL("../probe.js", import.meta.url), "utf8").replace("export async function", "async function");

function fixture(code) {
  const context = createContext({ crypto: { randomUUID: () => "document-a" } });
  new Script(`
    globalThis.location = { href: 'https://example.test/iframe' };
    ${code}
    ${source}
    globalThis.run = inspectVue;
  `).runInContext(context);
  return { context, run: context.run, evaluate: code => new Script(code).runInContext(context) };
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

test("Vue 2: discover roots/children once, edit JSON and restore exact prior value", async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: "scan" });
  assert.equal(scan.components.length, 2);
  const id = scan.components.find(item => item.name === "Editor").id;
  const detail = await f.run({ op: "detail", id });
  const field = detail.component.sections.find(section => section.name === "data").fields.find(field => field.key === "draft");
  const changed = await f.run({ op: "set", id, token: scan.token, scope: "data", key: "draft", kind: "json", text: '{"name":"after","items":[3]}', expected: field });
  assert.equal(changed.ok, true);
  assert.equal(f.evaluate("child.$data.draft.name"), "after");
  const undo = await f.run({ op: "set", id, scope: "data", key: "draft", kind: changed.before.kind, text: changed.before.text, expected: changed.after });
  assert.equal(undo.ok, true);
  assert.equal(f.evaluate("JSON.stringify(child.$data.draft)"), '{"name":"before","items":[1,2]}');
  assert.equal(f.evaluate("child.forced"), true);
});

test("Stale values, changed documents and removed components never receive writes", async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: "scan" });
  const id = scan.components[1].id;
  f.evaluate("child.$props.count=2");
  const request = { op: "set", id, scope: "props", key: "count", kind: "json", text: "3", expected: { kind: "json", text: "1" } };
  assert.equal((await f.run(request)).ok, false);
  assert.equal(f.evaluate("child.$props.count"), 2);
  assert.equal((await f.run({ ...request, token: "old-document" })).ok, false);
  f.evaluate("child._isDestroyed=true");
  assert.equal((await f.run({ ...request, expected: { kind: "json", text: "2" } })).ok, false);
  assert.equal(f.evaluate("child.$props.count"), 2);
});

test("Unsupported/cyclic values stay read-only and prototype paths are rejected", async () => {
  const f = fixture(vue2);
  const scan = await f.run({ op: "scan" });
  const id = scan.components[1].id;
  const detail = await f.run({ op: "detail", id });
  const data = detail.component.sections.find(section => section.name === "data");
  assert.equal(data.fields.find(field => field.key === "cycle").editable, false);
  assert.equal(detail.component.sections.find(section => section.name === "computed").fields[0].editable, false);
  assert.equal((await f.run({ op: "set", id, scope: "props", key: "__proto__" })).ok, false);
  assert.equal((await f.run({ op: "set", id, scope: "computed", key: "label" })).ok, false);
});

test("Vue 3: discover fragments and shadow roots, edit setup via ref-unwrapping proxy", async () => {
  const f = fixture(`
    const ref={value:2};
    const setup=new Proxy({counter:ref}, {get:(o,k)=>o[k]?.value ?? o[k],set:(o,k,v)=>{o[k].value=v;return true}});
    const root={uid:0,type:{name:'App3'},props:{},data:{},setupState:{},appContext:{app:{version:'3.5.0'}},proxy:{async $nextTick(){}}};
    const child={uid:1,type:{__name:'Counter'},parent:root,props:{label:'Count'},data:{},setupState:setup,appContext:root.appContext,proxy:root.proxy};
    root.subTree={children:[{children:[{component:child}]}]};
    globalThis.ref=ref;
    globalThis.document={querySelectorAll:()=>[{shadowRoot:{querySelectorAll:()=>[{__vueParentComponent:child}]}},{__vue_app__:{_instance:root}}]};
  `);
  const scan = await f.run({ op: "scan" });
  assert.equal(scan.components.length, 2);
  const id = scan.components.find(item => item.name === "Counter").id;
  const result = await f.run({ op: "set", id, scope: "setup", key: "counter", kind: "json", text: "7", expected: { kind: "json", text: "2" } });
  assert.equal(result.ok, true);
  assert.equal(f.evaluate("ref.value"), 7);
});

test("Rescan preserves IDs without retaining unmounted instances", async () => {
  const f = fixture(vue2);
  const first = await f.run({ op: "scan" });
  const next = await f.run({ op: "scan" });
  assert.equal(first.components[1].id, next.components[1].id);
  f.evaluate("root.$children=[]; document.querySelectorAll=()=>[{__vue__:root}]");
  const last = await f.run({ op: "scan" });
  assert.equal(last.components.length, 1);
  assert.equal((await f.run({ op: "detail", id: first.components[1].id })).ok, false);
});

test("Sparse/custom arrays cannot lose data through a JSON round trip", async () => {
  const f = fixture(vue2);
  f.evaluate("child.$data.sparse=[1]; child.$data.sparse.length=3; child.$data.extra=[1];child.$data.extra.label='keep'");
  const scan = await f.run({ op: "scan" });
  const detail = await f.run({ op: "detail", id: scan.components[1].id });
  const fields = detail.component.sections.find(section => section.name === "data").fields;
  assert.equal(fields.find(field => field.key === "sparse").editable, false);
  assert.equal(fields.find(field => field.key === "extra").editable, false);
});

test("Rejected setter reports actual value instead of claiming it was saved", async () => {
  const f = fixture(vue2);
  f.evaluate("Object.defineProperty(child.$data,'fixed',{get:()=>1,set:()=>{},enumerable:true})");
  const scan = await f.run({ op: "scan" });
  const result = await f.run({ op: "set", id: scan.components[1].id, scope: "data", key: "fixed", kind: "json", text: "2", expected: { kind: "json", text: "1" } });
  assert.equal(result.ok, true);
  assert.equal(result.applied, false);
  assert.equal(result.after.text, "1");
});

test("HTTP pages without randomUUID still get a document identity", async () => {
  const f = fixture(vue2);
  f.evaluate("crypto.randomUUID=undefined;crypto.getRandomValues=array=>{array.fill(17);return array}");
  const scan = await f.run({ op: "scan" });
  assert.equal(scan.ok, true);
  assert.equal(scan.token, "17-17-17-17");
});

test("Aggregated devtools hooks do not duplicate apps from other frames", async () => {
  const f = fixture(vue2);
  f.evaluate("globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__={apps:[{_container:{ownerDocument:{}},_instance:{uid:5,type:{name:'ForeignApp'},props:{},data:{},setupState:{}}}]}");
  const scan = await f.run({ op: "scan" });
  assert.equal(scan.components.length, 2);
  assert.equal(scan.components.some(component => component.name === "ForeignApp"), false);
});
