// This function is serialized by chrome.scripting; keep its helpers inside it.
export async function inspectVue(request = { op: "scan" }) {
  try {
    const registryKey = Symbol.for("vue-state-inspector.registry.v1");
    let registry = globalThis[registryKey];
    if (!registry) {
      const token = crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint32Array(4))].join("-");
      registry = { ids: new WeakMap(), next: 1, instances: new Map(), token };
      Object.defineProperty(globalThis, registryKey, { value: registry });
    }
    if (request.token && request.token !== registry.token) throw new Error("Document changed. Scan again.");
    const forbidden = new Set(["__proto__", "prototype", "constructor"]);
    const assertKey = key => {
      if (typeof key !== "string" || forbidden.has(key)) throw new Error("Unsupported property name.");
    };
    const isV2 = vm => Boolean(vm && vm._isVue && vm.$options);
    const alive = vm => isV2(vm) ? !vm._isDestroyed : !vm.isUnmounted;
    const componentName = vm => {
      const type = isV2(vm) ? vm.$options : vm.type || {};
      const name = type.name || type.__name || type._componentTag || type.__file?.split(/[\\/]/).pop();
      return name || ((isV2(vm) ? vm.$parent : vm.parent) ? "Anonymous component" : "Root");
    };
    const idFor = vm => {
      if (!registry.ids.has(vm)) registry.ids.set(vm, String(registry.next++));
      return registry.ids.get(vm);
    };
    const scopes = vm => isV2(vm)
      ? { props: vm.$props || {}, data: vm.$data || {} }
      : { props: vm.props || {}, data: vm.data || {}, setup: vm.setupState || {} };

    function describe(value) {
      let editable = true;
      let count = 0;
      const ancestors = new Set();
      function normalize(item, depth) {
        if (++count > 3000 || depth > 12) { editable = false; return "[Limit reached]"; }
        if (item === null || typeof item === "string" || typeof item === "boolean") return item;
        if (typeof item === "number" && Number.isFinite(item)) return item;
        if (typeof item !== "object") { editable = false; return `[${String(item)}]`; }
        if (ancestors.has(item)) { editable = false; return "[Circular]"; }
        if (item.nodeType || (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null)) {
          editable = false;
          return `[${Object.prototype.toString.call(item).slice(8, -1)}]`;
        }
        if (Object.getOwnPropertySymbols(item).length) editable = false;
        if (Array.isArray(item)) {
          const keys = Object.keys(item);
          if (keys.length !== item.length || keys.some(key => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= item.length)) editable = false;
        }
        ancestors.add(item);
        const result = Array.isArray(item) ? [] : Object.create(null);
        for (const key of Object.keys(item)) {
          try { result[key] = normalize(item[key], depth + 1); }
          catch (error) { editable = false; result[key] = `[${error.message}]`; }
          if (count > 3000) break;
        }
        ancestors.delete(item);
        return result;
      }
      const kind = value === undefined ? "undefined" : "json";
      const text = kind === "undefined" ? "undefined" : JSON.stringify(normalize(value, 0), null, 2);
      if (kind === "undefined") editable = true;
      if (text?.length > 100000) editable = false;
      return { kind, text: text?.slice(0, 100000) || "", editable, preview: text?.replace(/\s+/g, " ").slice(0, 180) || "undefined" };
    }

    function detail(vm) {
      const sections = Object.entries(scopes(vm)).map(([name, state]) => ({
        name,
        fields: Object.keys(state).slice(0, 1000).map(key => {
          try {
            const value = describe(state[key]);
            return { key, ...value, editable: !forbidden.has(key) && !state.__v_isReadonly && value.editable };
          }
          catch (error) { return { key, text: error.message, preview: error.message, editable: false }; }
        }),
        truncated: Object.keys(state).length > 1000,
      }));
      const computed = isV2(vm) ? vm.$options.computed : vm.type?.computed;
      if (computed) sections.push({ name: "computed", fields: Object.keys(computed).map(key => {
        try { return { key, ...describe((isV2(vm) ? vm : vm.proxy)[key]), editable: false }; }
        catch (error) { return { key, preview: error.message, text: error.message, editable: false }; }
      }) });
      return { id: idFor(vm), name: componentName(vm), sections };
    }

    if (request.op === "scan") {
      registry.instances.clear();
      const components = [];
      const seen = new Set();
      let elements = 0;
      let truncated = false;
      function visit(vm, parentId = null, depth = 0) {
        if (!vm || seen.has(vm) || !alive(vm)) return;
        if (seen.size >= 10000 || depth > 200) { truncated = true; return; }
        seen.add(vm);
        const id = idFor(vm);
        registry.instances.set(id, vm);
        components.push({ id, parentId, depth, name: componentName(vm), version: isV2(vm) ? vm.$options._base?.version || "2" : vm.appContext?.app?.version || "3" });
        if (isV2(vm)) for (const child of vm.$children || []) visit(child, id, depth + 1);
        else {
          const vnodes = new Set();
          const walk = vnode => {
            if (!vnode || typeof vnode !== "object" || vnodes.has(vnode)) return;
            vnodes.add(vnode);
            if (vnode.component) visit(vnode.component, id, depth + 1);
            if (vnode.suspense) walk(vnode.suspense.activeBranch);
            if (Array.isArray(vnode.children)) for (const child of vnode.children) walk(child);
          };
          walk(vm.subTree);
          if (vm.__v_cache instanceof Map) for (const vnode of vm.__v_cache.values()) walk(vnode);
        }
      }
      const rootFor = vm => {
        const parents = new Set();
        while ((isV2(vm) ? vm.$parent : vm.parent) && !parents.has(vm)) {
          parents.add(vm);
          vm = isV2(vm) ? vm.$parent : vm.parent;
        }
        return vm;
      };
      const walkDOM = root => {
        for (const element of root.querySelectorAll("*")) {
          if (++elements > 100000) { truncated = true; return; }
          if (element.__vue__) visit(rootFor(element.__vue__));
          if (element.__vueParentComponent) visit(rootFor(element.__vueParentComponent));
          if (element.__vue_app__?._instance) visit(element.__vue_app__._instance);
          if (element.shadowRoot) walkDOM(element.shadowRoot);
        }
      };
      walkDOM(document);
      const hook = globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__;
      for (const entry of [...(Array.isArray(hook?.apps) ? hook.apps : []), ...(Array.isArray(hook?.appRecords) ? hook.appRecords : [])]) {
        const app = entry.app || entry;
        // Devtools hooks can aggregate apps from child frames; each frame is scanned separately.
        const owner = app._container?.ownerDocument || app._instance?.vnode?.el?.ownerDocument || app._instance?.subTree?.el?.ownerDocument;
        if (app._instance && owner === document) visit(app._instance);
      }
      return { ok: true, token: registry.token, url: location.href, components, truncated };
    }

    const vm = registry.instances.get(request.id);
    if (!vm || !alive(vm)) throw new Error("Component was removed. Scan again.");
    if (request.op === "detail") return { ok: true, component: detail(vm) };
    if (request.op !== "set") throw new Error("Unknown operation.");
    assertKey(request.key);
    const state = scopes(vm)[request.scope];
    if (!state || !Object.hasOwn(state, request.key)) throw new Error("Property no longer exists.");
    if (state.__v_isReadonly) throw new Error("The framework exposes this state as read-only.");
    const before = describe(state[request.key]);
    if (!before.editable) throw new Error("This value cannot be edited as JSON.");
    if (before.kind !== request.expected.kind || before.text !== request.expected.text) throw new Error("Value changed in the app. Read it again before saving.");
    if (typeof request.text !== "string" || request.text.length > 100000) throw new Error("Value is too large.");
    if (!["json", "undefined"].includes(request.kind)) throw new Error("Unsupported value type.");
    const value = request.kind === "undefined" ? undefined : JSON.parse(request.text);
    const intended = describe(value);
    if (isV2(vm)) vm.$set(state, request.key, value);
    else state[request.key] = value;
    const proxy = isV2(vm) ? vm : vm.proxy;
    proxy?.$forceUpdate?.();
    await proxy?.$nextTick?.();
    const after = describe(state[request.key]);
    const applied = after.kind === intended.kind && after.text === intended.text;
    return { ok: true, applied, before, after, component: detail(vm) };
  } catch (error) {
    return { ok: false, error: error.message || String(error) };
  }
}
