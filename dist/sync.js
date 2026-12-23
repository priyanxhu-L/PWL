let tag = "",
  busy = false,
  conflict = false;
function showConflict() {
  if (!$("conflict"))
    $("app").insertAdjacentHTML("afterbegin", "<div id=conflict class=card>Another device has changes. Export a backup first. " +
      btn("Export backup", "backup()") + btn("Load cloud copy", "cloudCopy()") + btn("Use this device", "useLocal()") + "</div>");
}
function statusText(v) {
  syncText = v;
  if ($("sync")) $("sync").textContent = v;
  if ($("state")) $("state").textContent = v;
}
function queueSync() {
  statusText("Saving…");
  localStorage.waitSync = "1";
  cacheData();
  sync();
}
async function sync() {
  if (busy || !unlocked) return;
  busy = true;
  try {
    await readTerms();
    let res = await secureFetch("/records", { cache: "no-store" });
    if (
      !res.ok ||
      !res.headers.get("content-type")?.includes("application/json")
    )
      throw Error();
    let remote = await res.json(),
      version = res.headers.get("x-version") || "";
    if (
      version != tag ||
      (!data.length && remote.length && !localStorage.waitSync)
    ) {
      if (localStorage.waitSync || (!tag && data.length)) {
        statusText("Sync conflict · open Settings");
        conflict = true;
        window.cloudCopy = () => {
          if (confirm("Replace this device’s records with the cloud copy?")) {
            data = migrate(remote);
            tag = localStorage.cloudTag = version;
            delete localStorage.waitSync;
            cacheData().then(() => location.reload());
          }
        };
        window.useLocal = () => {
          if (confirm("Replace cloud records with this device’s copy?")) {
            tag = localStorage.cloudTag = version;
            conflict = false;
            queueSync();
            $("conflict")?.remove();
          }
        };
        showConflict();
        return;
      }
      data = migrate(remote);
      tag = localStorage.cloudTag = version;
      await cacheData();
      render();
    }
    while (localStorage.waitSync || (!tag && data.length)) {
      let body = JSON.stringify(data);
      let saved = await secureFetch("/records", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Version": tag },
        body,
      });
      if (!saved.ok) throw Error();
      tag = localStorage.cloudTag = saved.headers.get("x-version");
      if (JSON.stringify(data) == body) {
        delete localStorage.waitSync;
        await cacheData();
      }
    }
    conflict = false;
    $("conflict")?.remove();
    statusText("Cloud synced");
  } catch {
    statusText("Sync pending · retry in Backup");
  } finally {
    busy = false;
  }
}
function startApp() {
  render();
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  setInterval(sync, 45000);
  setInterval(tick, 1000);
  setInterval(purgeTrash, 60000);
}
let sessionKey,
  storageKey,
  saving = Promise.resolve(),
  timer,
  unlocked = false;
async function secureFetch(path, opts = {}) {
  let res = await fetch(path, {
    ...opts,
    headers: { ...opts.headers, "X-Tracker-Session": sessionKey },
  });
  if (res.status == 401) lockTracker();
  return res;
}
function cacheData() {
  const value = JSON.stringify(data),
    cacheTag = tag;
  saving = saving
    .then(async () => {
      let iv = crypto.getRandomValues(new Uint8Array(12));
      let encrypted = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          storageKey,
          new TextEncoder().encode(value),
        ),
      );
      let parts = [];
      for (let i = 0; i < encrypted.length; i += 16384)
        parts.push(String.fromCharCode(...encrypted.subarray(i, i + 16384)));
      localStorage.trackerVault = JSON.stringify({
        iv: [...iv],
        body: btoa(parts.join("")),
        tag: cacheTag,
      });
      delete localStorage.btechV1;
    })
    .catch(() => {
      statusText("Local cache full · check cloud sync");
    });
  return saving;
}
async function lockTracker() {
  if (!unlocked) return;
  unlocked = false;
  document.body.replaceChildren();
  await saving;
  location.reload();
}
function resetLock() {
  clearTimeout(timer);
  timer = setTimeout(lockTracker, 15 * 60000);
}
async function openTracker(result) {
  sessionKey = result.token;
  storageKey = await crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(result.cache),
    ),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  let old = localStorage.btechV1;
  if (localStorage.trackerVault) {
    let v = JSON.parse(localStorage.trackerVault);
    data = JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(v.iv) },
          storageKey,
          Uint8Array.from(atob(v.body), (c) => c.charCodeAt(0)),
        ),
      ),
    );
    tag = v.tag ?? localStorage.cloudTag ?? "";
  } else if (old) {
    data = JSON.parse(old);
    tag = localStorage.cloudTag || "";
    await cacheData();
  }
  unlocked = true;
  for (let name of ["pointerdown", "keydown", "scroll"])
    window.addEventListener(name, resetLock, { passive: true });
  resetLock();
  data = migrate(data);
  await readTerms();
  await sync();
  startApp();
}
