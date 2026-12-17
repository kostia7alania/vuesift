import type {
  ComponentDetail,
  ComponentRect,
  ComponentSummary,
  DevtoolsAttachment,
  InspectionRequest,
  InspectionRequests,
  InspectionResult,
  StateField,
  StateScope,
  StateSection,
  ValueKind,
} from '../types';

// Foreign Vue runtimes intentionally expose version-dependent, untyped internals.
// biome-ignore lint/suspicious/noExplicitAny: the foreign Vue runtime controls version-dependent internal shapes.
type RuntimeObject = Record<PropertyKey, any>;
type Registry = {
  ids: WeakMap<object, string>;
  next: number;
  instances: Map<string, RuntimeObject>;
  token: string;
  consoleReference?: WeakRef<object>;
  attachments?: WeakMap<object, { hook: RuntimeObject; limited: boolean }>;
};
type DescribedValue = {
  kind: ValueKind;
  text: string;
  editable: boolean;
  isLossless: boolean;
  preview: string;
};

// This function is serialized by chrome.scripting; keep its helpers inside it.
export async function inspectVue(
  request: InspectionRequest = { op: 'scan' },
): Promise<InspectionResult> {
  try {
    const page = globalThis as typeof globalThis & RuntimeObject;
    const registryKey = Symbol.for('vue-state-inspector.registry.v1');
    const existingRegistry = page[registryKey] as Registry | undefined;
    const registry: Registry = existingRegistry ?? {
      ids: new WeakMap(),
      next: 1,
      instances: new Map(),
      token: crypto.randomUUID
        ? crypto.randomUUID()
        : [...crypto.getRandomValues(new Uint32Array(4))].join('-'),
    };
    if (!existingRegistry)
      Object.defineProperty(globalThis, registryKey, { value: registry });
    if (
      (request.token ||
        request.op === 'bounds' ||
        request.op === 'exposeConsole' ||
        request.op === 'releaseConsole' ||
        request.op === 'fields' ||
        (request.op === 'set' && request.expectedUrl !== undefined)) &&
      request.token !== registry.token
    )
      throw new Error('Document changed. Scan again.');
    const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
    function assertKey(key: unknown): asserts key is string {
      if (typeof key !== 'string' || forbidden.has(key))
        throw new Error('Unsupported property name.');
    }
    const isV2 = (vm: RuntimeObject | null | undefined): boolean =>
      Boolean(vm?._isVue && vm.$options);
    const alive = (vm: RuntimeObject): boolean =>
      isV2(vm) ? !vm._isDestroyed : !vm.isUnmounted;
    const componentName = (vm: RuntimeObject): string => {
      const type = isV2(vm) ? vm.$options : vm.type || {};
      const name =
        type.name ||
        type.__name ||
        type._componentTag ||
        type.__file?.split(/[\\/]/).pop();
      return (
        name ||
        ((isV2(vm) ? vm.$parent : vm.parent) ? 'Anonymous component' : 'Root')
      );
    };
    const getComponentBounds = (vm: RuntimeObject): ComponentRect[] => {
      const rects: ComponentRect[] = [];
      const nodes = new Set<Node>();
      const vnodes = new Set<RuntimeObject>();
      const { clientWidth, clientHeight } = document.documentElement;
      const addNode = (node: Node | undefined, depth = 0): boolean => {
        if (
          !node?.isConnected ||
          node.ownerDocument !== document ||
          depth > 100 ||
          nodes.size >= 3000 ||
          rects.length >= 80
        )
          return false;
        if (nodes.has(node)) return true;
        nodes.add(node);
        let boxes: DOMRectList;
        if (node.nodeType === 1) {
          const element = node as Element;
          boxes = element.getClientRects();
          if (!boxes.length && getComputedStyle(element).display === 'contents')
            for (const child of node.childNodes) addNode(child, depth + 1);
        } else if (node.nodeType === 3 && node.textContent) {
          const range = document.createRange();
          range.selectNodeContents(node);
          boxes = range.getClientRects();
        } else return false;
        for (const box of boxes) {
          if (rects.length >= 80) break;
          const x = Math.max(0, box.left);
          const y = Math.max(0, box.top);
          const width = Math.min(clientWidth, box.right) - x;
          const height = Math.min(clientHeight, box.bottom) - y;
          if (width > 0 && height > 0) rects.push({ x, y, width, height });
        }
        return true;
      };
      const visit = (vnode: RuntimeObject | undefined, depth = 0): void => {
        if (
          !vnode ||
          typeof vnode !== 'object' ||
          vnodes.has(vnode) ||
          depth > 100 ||
          vnodes.size >= 3000 ||
          rects.length >= 80
        )
          return;
        vnodes.add(vnode);
        if (vnode.component) visit(vnode.component.subTree, depth + 1);
        else if (vnode.suspense) visit(vnode.suspense.activeBranch, depth + 1);
        else if (!addNode(vnode.el) && Array.isArray(vnode.children))
          for (const child of vnode.children) visit(child, depth + 1);
      };
      if (isV2(vm)) addNode(vm.$el);
      else visit(vm.subTree);
      return rects;
    };
    const idFor = (vm: RuntimeObject): string => {
      const existingId = registry.ids.get(vm);
      if (existingId) return existingId;
      const id = String(registry.next++);
      registry.ids.set(vm, id);
      return id;
    };
    const scopes = (
      vm: RuntimeObject,
    ): Partial<Record<StateScope, RuntimeObject>> =>
      isV2(vm)
        ? { props: vm.$props || {}, data: vm.$data || {} }
        : {
            props: vm.props || {},
            data: vm.data || {},
            setup: vm.setupState || {},
          };
    const appRoot = (
      app: RuntimeObject | undefined,
    ): RuntimeObject | undefined =>
      app?._instance || app?._container?._vnode?.component;

    function attach(vm: RuntimeObject): DevtoolsAttachment {
      const hook = page.__VUE_DEVTOOLS_GLOBAL_HOOK__;
      if (!hook || typeof hook.emit !== 'function')
        throw new Error(
          'No Vue Devtools hook found. Enable a compatible Vue Devtools extension first.',
        );
      let root = vm;
      const parents = new Set();
      while ((isV2(root) ? root.$parent : root.parent) && !parents.has(root)) {
        parents.add(root);
        root = isV2(root) ? root.$parent : root.parent;
      }
      const v2 = isV2(root);
      let Vue = v2 ? root.$options._base : null;
      if (v2 && !Vue?.config) {
        Vue = root.constructor;
        const constructors = new Set();
        while (Vue?.super && !constructors.has(Vue)) {
          constructors.add(Vue);
          Vue = Vue.super;
        }
      }
      if (v2 && (!Vue?.config || !String(Vue.version).startsWith('2.')))
        throw new Error('Vue 2 base constructor is unavailable.');
      const hookVersion = String(hook.devtoolsVersion || '');
      if (v2 && parseInt(hookVersion, 10) >= 7)
        throw new Error(
          'Vue 2 requires Vue Devtools v6; the active hook is v7 or newer.',
        );
      const app = v2 ? null : root.appContext?.app;
      if (!v2 && (!app || !String(app.version).startsWith('3.')))
        throw new Error('Vue 3 app metadata is unavailable.');
      if (!v2 && hookVersion && parseInt(hookVersion, 10) < 6)
        throw new Error('Vue 3 requires Vue Devtools v6 or newer.');
      const identity = v2 ? Vue : app;
      registry.attachments ||= new WeakMap();
      const previous = registry.attachments.get(identity);
      const recorded =
        !v2 &&
        [
          ...(Array.isArray(hook.apps) ? hook.apps : []),
          ...(Array.isArray(hook.appRecords) ? hook.appRecords : []),
        ].some((entry) => entry === app || entry?.app === app);
      const version = String(v2 ? Vue.version : app.version);
      if (previous?.hook === hook || recorded)
        return {
          version,
          requested: false,
          alreadyRegistered: true,
          limited: previous?.limited ?? true,
          events: [],
        };
      const rollback: (() => void)[] = [];
      function setDebug(
        target: RuntimeObject,
        key: string,
        value: unknown,
        required = true,
      ): void {
        const before = Object.getOwnPropertyDescriptor(target, key);
        const previousValue = target[key];
        if (!Reflect.set(target, key, value)) {
          if (required)
            throw new Error(`Debug metadata ${key} is not writable.`);
          return;
        }
        rollback.push(() => {
          if (before?.set) Reflect.set(target, key, previousValue);
          if (before) Object.defineProperty(target, key, before);
          else Reflect.deleteProperty(target, key);
        });
      }
      const limited = true;
      const events: string[] = [];
      try {
        if (v2) setDebug(Vue.config, 'devtools', true);
        else if (!app._instance) setDebug(app, '_instance', root);
        setDebug(hook, 'enabled', true, false);
        if (v2) {
          hook.emit('init', Vue);
          events.push('init');
        } else {
          // Vue 3.5.13 devtoolsInitApp payload; the vnode symbols use Symbol.for.
          const exported = page.Vue?.version === app.version ? page.Vue : {};
          hook.emit('app:init', app, app.version, {
            Fragment: exported.Fragment || Symbol.for('v-fgt'),
            Text: exported.Text || Symbol.for('v-txt'),
            Comment: exported.Comment || Symbol.for('v-cmt'),
            Static: exported.Static || Symbol.for('v-stc'),
          });
          events.push('app:init');
        }
        registry.attachments.set(identity, { hook, limited });
      } catch (error) {
        for (const restore of rollback.reverse()) {
          try {
            restore();
          } catch {
            /* A framework can freeze metadata during an event. */
          }
        }
        throw error;
      }
      // v6's detector bridge is version-specific, not a promise that its UI connected.
      if (hookVersion.startsWith('6')) {
        try {
          const origin = new URL(location.href).origin;
          const message = {
            key: '_vue-devtools-send-message',
            message: { devtoolsEnabled: true, vueDetected: true },
          };
          globalThis.postMessage?.(message, origin);
          if (
            globalThis.top &&
            globalThis.top !== (globalThis as unknown as Window) &&
            globalThis.top.location.origin === origin
          )
            globalThis.top.postMessage(message, origin);
        } catch {
          /* Do not cross inaccessible parent origins. */
        }
      }
      return {
        version,
        requested: true,
        alreadyRegistered: false,
        limited,
        events,
      };
    }

    function describe(value: unknown): DescribedValue {
      let editable = true;
      let hasNegativeZero = false;
      let count = 0;
      const ancestors = new Set();
      function normalize(item: unknown, depth: number): unknown {
        if (++count > 3000 || depth > 12) {
          editable = false;
          return '[Limit reached]';
        }
        if (
          item === null ||
          typeof item === 'string' ||
          typeof item === 'boolean'
        )
          return item;
        if (typeof item === 'number' && Number.isFinite(item)) {
          if (Object.is(item, -0)) hasNegativeZero = true;
          return item;
        }
        if (typeof item !== 'object') {
          editable = false;
          return `[${String(item)}]`;
        }
        if (ancestors.has(item)) {
          editable = false;
          return '[Circular]';
        }
        if (
          (item as RuntimeObject).nodeType ||
          (!Array.isArray(item) &&
            Object.getPrototypeOf(item) !== Object.prototype &&
            Object.getPrototypeOf(item) !== null)
        ) {
          editable = false;
          return `[${Object.prototype.toString.call(item).slice(8, -1)}]`;
        }
        if (Object.getOwnPropertySymbols(item).length) editable = false;
        if (Array.isArray(item)) {
          const keys = Object.keys(item);
          if (
            keys.length !== item.length ||
            keys.some(
              (key) =>
                !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= item.length,
            )
          )
            editable = false;
        }
        ancestors.add(item);
        const result = (
          Array.isArray(item) ? [] : Object.create(null)
        ) as Record<string, unknown>;
        for (const key of Object.keys(item)) {
          try {
            result[key] = normalize((item as RuntimeObject)[key], depth + 1);
          } catch (error) {
            editable = false;
            result[key] = `[${(error as Error).message}]`;
          }
          if (count > 3000) break;
        }
        ancestors.delete(item);
        return result;
      }
      const kind: ValueKind = value === undefined ? 'undefined' : 'json';
      const text =
        kind === 'undefined'
          ? 'undefined'
          : JSON.stringify(normalize(value, 0), null, 2);
      if (kind === 'undefined') editable = true;
      if (text && text.length > 100000) editable = false;
      return {
        kind,
        text: text?.slice(0, 100000) || '',
        editable,
        isLossless: editable && !hasNegativeZero,
        preview: text?.replace(/\s+/g, ' ').slice(0, 180) || 'undefined',
      };
    }

    const getComputed = (vm: RuntimeObject): RuntimeObject | undefined =>
      isV2(vm) ? vm.$options.computed : vm.type?.computed;

    const getField = (
      source: RuntimeObject,
      key: string,
      isComputed = false,
    ): StateField => {
      try {
        const state = isComputed && !isV2(source) ? source.proxy : source;
        const value = describe(state[key]);
        return {
          key,
          ...value,
          editable:
            !isComputed &&
            !forbidden.has(key) &&
            !state.__v_isReadonly &&
            value.editable,
        };
      } catch (error) {
        const text = (error as Error).message;
        return { key, text, preview: text, editable: false };
      }
    };

    function detail(
      vm: RuntimeObject,
      requested?: InspectionRequests['fields']['fields'],
    ): ComponentDetail {
      const state = scopes(vm);
      const sections: StateSection[] = [];
      if (requested) {
        const byScope = new Map<StateScope, StateField[]>();
        for (const { scope, key } of requested) {
          assertKey(key);
          if (!['data', 'props', 'setup', 'computed'].includes(scope))
            throw new Error('Unsupported state scope.');
          const isComputed = scope === 'computed';
          const source = isComputed ? getComputed(vm) : state[scope];
          if (
            !source ||
            !Object.prototype.propertyIsEnumerable.call(source, key)
          )
            continue;
          const fields = byScope.get(scope) ?? [];
          fields.push(getField(isComputed ? vm : source, key, isComputed));
          byScope.set(scope, fields);
        }
        for (const [name, fields] of byScope) sections.push({ name, fields });
      } else {
        for (const [name, source] of Object.entries(state)) {
          const keys = Object.keys(source);
          sections.push({
            name: name as StateScope,
            fields: keys.slice(0, 1000).map((key) => getField(source, key)),
            truncated: keys.length > 1000,
          });
        }
        const computed = getComputed(vm);
        if (computed)
          sections.push({
            name: 'computed',
            fields: Object.keys(computed).map((key) => getField(vm, key, true)),
          });
      }
      return { id: idFor(vm), name: componentName(vm), sections };
    }

    if (request.op === 'scan') {
      registry.instances.clear();
      const components: ComponentSummary[] = [];
      const seen = new Set();
      let elements = 0;
      let truncated = false;
      function visit(
        vm: RuntimeObject | undefined,
        parentId: string | null = null,
        depth = 0,
      ): void {
        if (!vm || seen.has(vm) || !alive(vm)) return;
        if (seen.size >= 10000 || depth > 200) {
          truncated = true;
          return;
        }
        seen.add(vm);
        const id = idFor(vm);
        registry.instances.set(id, vm);
        components.push({
          id,
          parentId,
          depth,
          name: componentName(vm),
          version: isV2(vm)
            ? vm.$options._base?.version || '2'
            : vm.appContext?.app?.version || '3',
        });
        if (isV2(vm))
          for (const child of vm.$children || []) visit(child, id, depth + 1);
        else {
          const vnodes = new Set();
          const walk = (vnode: RuntimeObject | undefined): void => {
            if (!vnode || typeof vnode !== 'object' || vnodes.has(vnode))
              return;
            vnodes.add(vnode);
            if (vnode.component) visit(vnode.component, id, depth + 1);
            if (vnode.suspense) walk(vnode.suspense.activeBranch);
            if (Array.isArray(vnode.children))
              for (const child of vnode.children) walk(child);
          };
          walk(vm.subTree);
          if (vm.__v_cache instanceof Map)
            for (const vnode of vm.__v_cache.values()) walk(vnode);
        }
      }
      const rootFor = (vm: RuntimeObject): RuntimeObject => {
        const parents = new Set();
        while ((isV2(vm) ? vm.$parent : vm.parent) && !parents.has(vm)) {
          parents.add(vm);
          vm = isV2(vm) ? vm.$parent : vm.parent;
        }
        return vm;
      };
      const walkDOM = (root: ParentNode): void => {
        for (const node of root.querySelectorAll('*')) {
          const element = node as Element & RuntimeObject;
          if (++elements > 100000) {
            truncated = true;
            return;
          }
          if (element.__vue__) visit(rootFor(element.__vue__));
          if (element.__vueParentComponent)
            visit(rootFor(element.__vueParentComponent));
          if (element.__vue_app__) {
            const instance = appRoot(element.__vue_app__);
            if (instance && instance.appContext?.app === element.__vue_app__)
              visit(rootFor(instance));
            else if (element.__vue_app__._instance)
              visit(element.__vue_app__._instance);
          }
          if (element.shadowRoot) walkDOM(element.shadowRoot);
        }
      };
      walkDOM(document);
      const hook = page.__VUE_DEVTOOLS_GLOBAL_HOOK__;
      for (const entry of [
        ...(Array.isArray(hook?.apps) ? hook.apps : []),
        ...(Array.isArray(hook?.appRecords) ? hook.appRecords : []),
      ]) {
        const app = entry.app || entry;
        // Devtools hooks can aggregate apps from child frames; each frame is scanned separately.
        const owner =
          app._container?.ownerDocument ||
          app._instance?.vnode?.el?.ownerDocument ||
          app._instance?.subTree?.el?.ownerDocument;
        if (appRoot(app) && owner === document) visit(appRoot(app));
      }
      return {
        ok: true,
        token: registry.token,
        url: location.href,
        components,
        truncated,
      };
    }

    const getOwnedConsoleDescriptor = (): PropertyDescriptor | undefined => {
      const descriptor = Object.getOwnPropertyDescriptor(page, '$vs0');
      const reference = registry.consoleReference?.deref();
      if (
        descriptor &&
        reference &&
        Object.hasOwn(descriptor, 'value') &&
        descriptor.value === reference &&
        descriptor.writable === false &&
        descriptor.enumerable === false &&
        descriptor.configurable === true
      )
        return descriptor;
      delete registry.consoleReference;
      if (descriptor || '$vs0' in page)
        throw new Error(
          'This frame already has a window.$vs0 value owned by the page.',
        );
      return undefined;
    };

    if (request.op === 'releaseConsole') {
      const descriptor = getOwnedConsoleDescriptor();
      if (!descriptor) return { ok: true, released: false };
      if (!Reflect.deleteProperty(page, '$vs0'))
        throw new Error('The frame refused to release window.$vs0.');
      delete registry.consoleReference;
      return { ok: true, released: true };
    }

    const vm = registry.instances.get(request.id);
    if (!vm || !alive(vm))
      throw new Error('Component was removed. Scan again.');
    if (request.op === 'exposeConsole') {
      getOwnedConsoleDescriptor();
      const instance = isV2(vm) ? vm : vm.proxy;
      if (!instance || typeof instance !== 'object')
        throw new Error('This component has no public Vue instance.');
      const name = String(componentName(vm));
      const reference = new WeakRef(instance);
      Object.defineProperty(page, '$vs0', {
        value: instance,
        configurable: true,
      });
      registry.consoleReference = reference;
      return { ok: true, name };
    }
    if (request.op === 'detail') return { ok: true, component: detail(vm) };
    if (request.op === 'fields') {
      if (!Array.isArray(request.fields) || request.fields.length > 12)
        throw new Error('Invalid field request.');
      return { ok: true, component: detail(vm, request.fields) };
    }
    if (request.op === 'attach') return { ok: true, attachment: attach(vm) };
    if (request.op === 'bounds')
      return { ok: true, rects: getComponentBounds(vm) };
    if (request.op !== 'set') throw new Error('Unknown operation.');
    assertKey(request.key);
    const state = scopes(vm)[request.scope];
    if (!state || !Object.hasOwn(state, request.key))
      throw new Error('Property no longer exists.');
    if (state.__v_isReadonly)
      throw new Error('The framework exposes this state as read-only.');
    const before = describe(state[request.key]);
    if (!before.editable)
      throw new Error('This value cannot be edited as JSON.');
    if (
      before.kind !== request.expected.kind ||
      before.text !== request.expected.text
    )
      throw new Error('Value changed in the app. Read it again before saving.');
    if (typeof request.text !== 'string' || request.text.length > 100000)
      throw new Error('Value is too large.');
    if (!['json', 'undefined'].includes(request.kind))
      throw new Error('Unsupported value type.');
    const value =
      request.kind === 'undefined' ? undefined : JSON.parse(request.text);
    const intended = describe(value);
    if (
      request.expectedUrl !== undefined &&
      request.expectedUrl !== location.href
    )
      throw new Error('Page location changed. Review the current field.');
    if (isV2(vm)) vm.$set(state, request.key, value);
    else state[request.key] = value;
    const proxy = isV2(vm) ? vm : vm.proxy;
    proxy?.$forceUpdate?.();
    await proxy?.$nextTick?.();
    const after = describe(state[request.key]);
    const applied =
      after.kind === intended.kind && after.text === intended.text;
    return {
      ok: true,
      applied,
      before,
      after,
      component: detail(
        vm,
        request.expectedUrl === undefined
          ? undefined
          : [{ scope: request.scope, key: request.key }],
      ),
    };
  } catch (error) {
    return { ok: false, error: (error as Error).message || String(error) };
  }
}
