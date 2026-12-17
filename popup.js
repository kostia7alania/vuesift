import { inspectVue } from "./probe.js";

const t = (key, substitutions) => chrome.i18n.getMessage(key, substitutions);
document.documentElement.lang = chrome.i18n.getUILanguage();
document.title = t("appName");
for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
for (const node of document.querySelectorAll("[data-i18n-placeholder]")) node.placeholder = t(node.dataset.i18nPlaceholder);
for (const node of document.querySelectorAll("[data-i18n-aria]")) node.setAttribute("aria-label", t(node.dataset.i18nAria));

const $ = selector => document.querySelector(selector);
const ui = { frames: [], selected: null, tabId: null, undo: [], edit: null, busy: false, revision: 0 };
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function status(text = "", error = false) { $("#status").textContent = text; $("#status").classList.toggle("error", error); }
function setBusy(value) { ui.busy = value; $("#scan").disabled = value; $("#save").disabled = value; }

async function call(frame, request) {
  const target = frame.documentId ? { tabId: ui.tabId, documentIds: [frame.documentId] } : { tabId: ui.tabId, frameIds: [frame.frameId] };
  const results = await chrome.scripting.executeScript({ target, world: "MAIN", func: inspectVue, args: [{ ...request, token: frame.token }] });
  const result = results[0];
  if (!result?.result?.ok) throw new Error(result?.result?.error || t("frameUnavailable"));
  if (!frame.documentId) frame.documentId = result.documentId;
  return result.result;
}

async function scan() {
  if (ui.busy) return;
  setBusy(true); status();
  const revision = ++ui.revision;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error(t("noActiveTab"));
    ui.tabId = tab.id;
    const frames = await chrome.webNavigation.getAllFrames({ tabId: tab.id });
    if (!frames?.length) throw new Error(t("restrictedPage"));
    ui.frames = await Promise.all(frames.map(async frame => {
      try {
        const result = await call(frame, { op: "scan" });
        return { ...frame, ...result };
      } catch (error) { return { ...frame, components: [], error: error.message }; }
    }));
    const count = ui.frames.reduce((sum, frame) => sum + frame.components.length, 0);
    $("#summary").textContent = t("summary", [String(count), String(ui.frames.length)]);
    renderFrames();
    const previous = ui.selected && ui.frames.find(frame => frame.frameId === ui.selected.frameId && frame.token === ui.selected.token);
    if (previous?.components.some(component => component.id === ui.selected.id)) await select(previous, ui.selected.id, revision);
    else {
      ui.selected = null;
      $("#inspector").replaceChildren(element("p", t(count ? "selectComponent" : "noComponents"), "empty"));
    }
  } catch (error) { status(error.message, true); }
  finally { setBusy(false); }
}

function renderFrames() {
  const query = $("#search").value.trim().toLowerCase();
  $("#frames").replaceChildren();
  for (const frame of ui.frames) {
    const components = frame.components.filter(component => `${component.name} ${frame.url}`.toLowerCase().includes(query));
    if (query && !components.length) continue;
    const group = element("div", undefined, "frame");
    const title = element("div", `${frame.frameId === 0 ? t("page") : `iframe ${frame.frameId}`} · ${frame.url}`, "frame-title");
    group.append(title);
    for (const component of components) {
      const button = element("button", undefined, "component");
      button.append(element("span", component.name), element("span", `  v${component.version} #${component.id}`, "version"));
      button.style.paddingLeft = `${8 + Math.min(component.depth, 8) * 10}px`;
      button.classList.toggle("active", ui.selected?.frameId === frame.frameId && ui.selected?.token === frame.token && ui.selected?.id === component.id);
      button.addEventListener("click", () => { if (!ui.busy) select(frame, component.id); });
      group.append(button);
    }
    if (frame.error) {
      group.append(element("small", t("noFrameAccess")));
      try {
        const url = new URL(frame.url);
        if (["http:", "https:"].includes(url.protocol)) {
          const button = element("button", t("allowHost", [url.host]), "permission");
          button.addEventListener("click", () => {
            chrome.permissions.request({ origins: [`${url.origin}/*`] }).then(granted => {
              if (granted) scan();
              else status(t("permissionDenied"), true);
            }).catch(error => status(error.message, true));
          });
          group.append(button);
        }
      } catch { /* Restricted or opaque frame URL. */ }
      title.title = frame.error;
    } else if (!components.length) group.append(element("small", t("vueNotFound")));
    if (frame.truncated) group.append(element("small", t("scanTruncated")));
    $("#frames").append(group);
  }
}

async function select(frame, id, revision = ++ui.revision) {
  ui.selected = { frameId: frame.frameId, token: frame.token, id };
  $("#inspector").replaceChildren(element("p", t("readingState"), "empty"));
  renderFrames();
  try {
    const result = await call(frame, { op: "detail", id });
    if (revision !== ui.revision) return;
    renderDetail(frame, result.component);
  } catch (error) { if (revision === ui.revision) status(error.message, true); }
}

function renderDetail(frame, component) {
  const host = $("#inspector");
  host.replaceChildren(element("h1", component.name), element("small", `Vue · #${component.id} · iframe ${frame.frameId}`));
  const last = ui.undo.at(-1);
  if (last && last.frame.token === frame.token && last.frame.frameId === frame.frameId && last.id === component.id) {
    const undo = element("button", t("undoField", [`${last.scope}.${last.key}`]), "undo");
    undo.addEventListener("click", () => undoLast(last));
    host.append(undo);
  }
  for (const section of component.sections) {
    const block = element("div", undefined, "scope");
    block.append(element("h2", `${section.name} · ${section.fields.length}`));
    if (!section.fields.length) block.append(element("small", t("noValues"), "muted"));
    for (const field of section.fields) {
      const row = element("div", undefined, "field");
      const heading = element("div", undefined, "field-head");
      heading.append(element("span", field.key, "field-name"));
      const button = element("button", t(field.editable ? "edit" : "view"));
      button.addEventListener("click", () => openEditor(frame, component.id, section.name, field));
      heading.append(button);
      row.append(heading, element("pre", field.preview));
      block.append(row);
    }
    if (section.truncated) block.append(element("small", t("fieldsTruncated")));
    host.append(block);
  }
}

function openEditor(frame, id, scope, field) {
  if (ui.busy || ui.selected?.frameId !== frame.frameId || ui.selected?.token !== frame.token || ui.selected?.id !== id) return;
  ui.edit = { frame, id, scope, field };
  $("#edit-title").textContent = `${scope}.${field.key}`;
  $("#edit-kind").value = field.kind || "json";
  $("#edit-kind").disabled = !field.editable;
  $("#edit-value").value = field.text;
  $("#edit-value").readOnly = !field.editable;
  $("#save").hidden = !field.editable;
  $("#edit-error").textContent = field.editable ? "" : t("readOnlyValue");
  $("#editor").showModal();
}

$("#edit-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (ui.busy || !ui.edit?.field.editable) return;
  const { frame, id, scope, field } = ui.edit;
  const kind = $("#edit-kind").value;
  const text = $("#edit-value").value;
  try {
    if (kind === "json") JSON.parse(text);
    setBusy(true);
    const result = await call(frame, { op: "set", id, scope, key: field.key, kind, text, expected: { kind: field.kind, text: field.text } });
    ui.undo.push({ frame, id, scope, key: field.key, before: result.before, after: result.after });
    $("#editor").close();
    renderDetail(frame, result.component);
    status(t(result.applied ? "valueSaved" : "valueRejected", [`${scope}.${field.key}`]), !result.applied);
  } catch (error) { $("#edit-error").textContent = error.message; }
  finally { setBusy(false); }
});

async function undoLast(change) {
  if (ui.busy) return;
  setBusy(true);
  try {
    const result = await call(change.frame, { op: "set", id: change.id, scope: change.scope, key: change.key, kind: change.before.kind, text: change.before.text, expected: { kind: change.after.kind, text: change.after.text } });
    ui.undo.pop();
    renderDetail(change.frame, result.component);
    status(t(result.applied ? "valueRestored" : "restoreRejected"), !result.applied);
  } catch (error) { status(error.message, true); }
  finally { setBusy(false); }
}

$("#cancel").addEventListener("click", () => $("#editor").close());
$("#search").addEventListener("input", renderFrames);
$("#scan").addEventListener("click", scan);
scan();
