// Development only. The release package never includes this file.
const DEV_REVISION = "__VUESIFT_REVISION__";
const DEV_URL = "ws://127.0.0.1:__VUESIFT_PORT__/vuesift";
let socket;
let retry;
let reloading = false;

function connect() {
  if (socket && socket.readyState < WebSocket.CLOSING) return;
  clearTimeout(retry);
  const connection = new WebSocket(DEV_URL);
  socket = connection;
  connection.onmessage = event => {
    try {
      const message = JSON.parse(event.data);
      if (!reloading && typeof message.revision === "string" && /^[a-f0-9]{64}$/.test(message.revision) && message.revision !== DEV_REVISION) {
        reloading = true;
        chrome.runtime.reload();
      }
    } catch { /* Ignore anything outside the revision protocol. */ }
  };
  connection.onclose = () => { if (socket === connection) socket = null; retry = setTimeout(connect, 1000); };
  connection.onerror = () => connection.close();
}

// A stopped server can let the worker sleep; an alarm wakes reconnection again.
chrome.alarms.create("vuesift-dev-reconnect", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === "vuesift-dev-reconnect") connect();
});
chrome.runtime.onStartup.addListener(connect);
connect();
