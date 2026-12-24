let category = "",
  view = "all",
  unit = "";
const filesSorted = () =>
  list(3).sort((a, b) => (b.added || b.id) - (a.added || a.id));
const options = (items, value) =>
  items
    .map(
      (v) =>
        "<option " +
        (v === value ? "selected" : "") +
        ">" +
        esc(v) +
        "</option>",
    )
    .join("");
function unitSelect(value = "") {
  const units = ["Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5"];
  if (value && !units.includes(value)) units.push(value);
  return (
    '<label>Unit (optional)<select name=unit><option value="">No unit</option>' +
    options(units, value) +
    "</select></label>"
  );
}
function library() {
  return section(
    "Your files",
    "<div class=tabs>" +
      [
        ["all", "All files"],
        ["inbox", "Inbox · " + list(3).filter((x) => !x.sub).length],
        ["fav", "★ Favourites"],
        ["recent", "Recent"],
      ]
        .map(([v, n]) =>
          btn(
            n,
            "view='" + v + "';filter='';render()",
            view === v ? "dark" : "",
          ),
        )
        .join("") +
      '</div><div class=tools><input aria-label="Search library" placeholder="Search files and notes" value="' +
      esc(q) +
      '" oninput="q=this.value;refreshFiles()"><select aria-label="Subject" onchange="filter=this.value;view=\'all\';render()">' +
      opts(filter).replace("General", "All subjects") +
      '</select><select aria-label="Category" onchange="category=this.value;refreshFiles()"><option value="">All categories</option>' +
      options(types, category) +
      '</select><select aria-label="Unit" onchange="unit=this.value;refreshFiles()"><option value="">All units</option>' +
      options(["Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5"], unit) +
      "</select></div><div id=fileList>" +
      fileList() +
      "</div>",
    btn("Organise several", "bulkBox()", "") + btn("＋ Text note or Drive link", "editFile()", ""),
  );
}
function bulkBox() {
  const inbox = filesSorted().filter((x) => !x.sub);
  if (!inbox.length) return alert("Inbox is empty.");
  formBox("Organise several files",
    inbox.map((x) => "<label class=check><input type=checkbox name=pick value=" + x.id + "> " + esc(x.title || x.filename) + "</label>").join("") + fileFields({}),
    (v) => {
      const ids = new Set([...$("form").querySelectorAll("[name=pick]:checked")].map((e) => +e.value));
      if (!ids.size) throw Error("Select at least one file.");
      delete v.pick;
      if (v.category === "Miscellaneous") v.star = false;
      save(data.map((x) => (ids.has(x.id) ? { ...x, ...v } : x)));
    });
}
function refreshFiles() {
  $("fileList").innerHTML = fileList();
}
function fileList() {
  let a = filesSorted().filter(
    (x) =>
      (!category || x.category === category) &&
      (!unit || x.unit === unit) &&
      (!filter || x.sub == filter) &&
      (view !== "inbox" || !x.sub) &&
      (view !== "fav" || x.star) &&
      [x.title, x.filename, x.body, subject(x.sub), x.category, x.unit]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (view === "recent") a = a.slice(0, 12);
  return (
    a.map(fileEntry).join("") ||
    empty(
      3,
      "No matching files",
      "Quick upload accepts several files at a time.",
    )
  );
}
function fileLinks(x) {
  let id = x.id;
  return (
    (x.file || x.hash
      ? btn("Preview", "preview(" + id + ")") +
        btn("Download", "downloadFile(" + id + ")")
      : "") +
    (/^https:\/\//i.test(x.url)
      ? '<a target=_blank rel="noreferrer noopener" href="' +
        esc(x.url) +
        '">Open link ↗</a>'
      : "")
  );
}
function fileEntry(x) {
  return (
    "<article class=entry><div class=row><b>" +
    esc(x.title || x.filename) +
    "</b><div>" +
    (x.category === "Miscellaneous"
      ? ""
      : btn(x.star ? "★ Saved" : "☆ Save", "markFile(" + x.id + ")")) +
    btn(x.sub ? "Edit / move" : "Organise", "editFile(" + x.id + ")") +
    "</div></div><small>" +
    [
      x.sub ? subject(x.sub) : "Inbox",
      x.category,
      x.unit,
      x.filename !== x.title ? x.filename : "",
      x.legacy && x.date ? fmt(x.date) : "",
      x.status,
    ]
      .filter(Boolean)
      .map(esc)
      .join(" · ") +
    "</small>" +
    (x.body
      ? "<details><summary>Read note</summary><p>" +
        esc(x.body) +
        "</p></details>"
      : "") +
    "<div class=actions>" +
    fileLinks(x) +
    btn("Delete", "removeItem(" + x.id + ")") +
    "</div></article>"
  );
}
function markFile(id) {
  const x = find(id);
  put({ ...x, star: !x.star });
}
function fileFields(x) {
  return (
    subField(x.sub).replace("General", "Inbox · decide later") +
    "<label>Category<select name=category>" +
    options(types, x.category || "Notes") +
    "</select></label>" +
    unitSelect(x.unit)
  );
}
function editFile(id) {
  let x = find(id) || {
    id: uid(),
    t: 3,
    sem,
    sub: filter,
    category: category || "Notes",
    added: Date.now(),
  };
  formBox(
    id ? "Organise file" : "New note or link",
    field("title", "Name", x.title) +
      fileFields(x) +
      field(
        "url",
        "Google Drive or HTTPS link",
        x.url,
        "url",
        'pattern="https://.+"',
      ) +
      "<label>Notes<textarea name=body>" +
      esc(x.body) +
      "</textarea></label>",
    (v) => {
      if (!x.file && !x.hash && !v.body.trim() && !v.url && !id)
        throw Error("Add a note or link.");
      if (v.category === "Miscellaneous") v.star = false;
      put({ ...x, ...v });
    },
  );
}
function base64(bytes) {
  let a = [];
  for (let i = 0; i < bytes.length; i += 16384)
    a.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
  return btoa(a.join(""));
}
const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function fileHash(body) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
async function sendBytes(body, hash) {
  const result = await secureFetch("/files/" + hash, { method: "PUT", body });
  if (!result.ok) throw Error("Upload failed. Try again or add a Drive link.");
}
async function fileBody(x) {
  if (x.file) return x.file;
  let res = await secureFetch("/files/" + x.hash);
  if (!res.ok) throw Error("File unavailable. Check your connection.");
  let body = await res.text();
  if ((await fileHash(body)) !== x.hash)
    throw Error("The file did not download correctly.");
  return body;
}
async function cleanupFile(hash) {
  await saving;
  for (let i = 0; i < 50 && busy; i++)
    await new Promise((r) => setTimeout(r, 200));
  if (!busy && !localStorage.waitSync && !data.some((x) => x.hash === hash))
    await secureFetch("/files/" + hash, { method: "DELETE" }).catch(() => {});
}
function uploadBox(sub = "") {
  let term = sem;
  formBox(
    "Quick upload",
    "<label class=drop>Choose one or more files<input type=file name=files required multiple></label><p class=muted>Up to 20 MB each. Leave the subject blank for Inbox. For larger files, save a Drive link.</p>" +
      fileFields({ sub, category: category || "Notes" }) +
      "<small id=uploadState></small>",
    async (v) => {
      const files = [...$("form").elements.files.files],
        added = [],
        skipped = [];
      delete v.files;
      const label = $("uploadState");
      try {
        for (let f of files) {
          if (!f.size || f.size > 20971520) {
            skipped.push(f.name + " (empty or over 20 MB)");
            continue;
          }
          label.textContent = "Uploading " + f.name;
          let body = base64(new Uint8Array(await f.arrayBuffer())),
            hash = await fileHash(body);
          const duplicate = [...data, ...added].find(
            (x) => x.sem == term && (x.hash === hash || x.file === body),
          );
          if (duplicate) {
            skipped.push(
              f.name +
                " (already in " +
                (duplicate.sub ? subject(duplicate.sub) : "Inbox") +
                ")",
            );
            continue;
          }
          await sendBytes(body, hash);
          added.push({
            t: 3,
            id: uid(),
            sem: term,
            title: f.name,
            filename: f.name,
            added: Date.now(),
            hash,
            size: f.size,
            ...v,
          });
        }
      } finally {
        if (added.length) {
          category = q = unit = "";
          view = "all";
          filter = v.sub;
          page = 3;
          save([...added, ...data]);
        }
      }
      if (skipped.length) alert("Skipped files\n" + skipped.join("\n"));
    },
    "Upload",
  );
}
async function downloadFile(id) {
  try {
    const x = find(id);
    sendFile(
      new Blob([decode(await fileBody(x))], {
        type: "application/octet-stream",
      }),
      x.filename || x.title,
    );
  } catch (e) {
    alert(e.message);
  }
}
function officeText(bytes) {
  let size = 0;
  const parts = fflate.unzipSync(bytes, {
    filter: (f) => {
      if (
        !/^(word\/document|ppt\/slides\/slide\d+|xl\/(sharedStrings|worksheets\/sheet\d+))\.xml$/.test(
          f.name,
        )
      )
        return false;
      size += f.originalSize;
      if (size > 20000000) throw Error("Preview too large. Download the file.");
      return true;
    },
  });
  let strings = [],
    result = [];
  const nodes = (el, t) => Array.from(el.getElementsByTagNameNS("*", t));
  for (const name of Object.keys(parts).sort((a, b) =>
    a.localeCompare(b, "en", { numeric: true }),
  )) {
    let doc = new DOMParser().parseFromString(
      fflate.strFromU8(parts[name]),
      "application/xml",
    );
    if (name.includes("sharedStrings"))
      strings = nodes(doc, "si").map((x) => x.textContent);
    else if (name.startsWith("xl"))
      result.push(
        name.split("/").pop(),
        ...nodes(doc, "row")
          .slice(0, 500)
          .map((row) =>
            nodes(row, "c")
              .map((c) =>
                c.getAttribute("t") === "s"
                  ? strings[+c.textContent]
                  : c.textContent,
              )
              .join("   |   "),
          ),
      );
    else
      result.push(
        name.split("/").pop(),
        ...nodes(doc, "p").map((x) =>
          nodes(x, "t")
            .map((t) => t.textContent)
            .join(""),
        ),
      );
  }
  return (
    result.join("\n").slice(0, 90000) ||
    "No readable text. Download for full formatting."
  );
}
async function preview(id) {
  const x = find(id);
  popup(
    "Preview",
    "<div id=viewer>Opening…</div>" +
      btn("Download original", "downloadFile(" + id + ")", "primary"),
  );
  let el = $("viewer");
  try {
    const b = decode(await fileBody(x)),
      ext = (x.filename || "").split(".").pop().toLowerCase();
    if (!el.isConnected) return;
    if (["jpg", "jpeg", "webp", "png", "gif", "pdf"].includes(ext)) {
      let url = URL.createObjectURL(
        new Blob([b], {
          type: ext === "pdf" ? "application/pdf" : "image/" + (ext === "jpg" ? "jpeg" : ext),
        }),
      );
      $("modal").addEventListener("close", () => URL.revokeObjectURL(url), {
        once: true,
      });
      el.innerHTML =
        ext === "pdf"
          ? '<iframe title="PDF preview" src="' + url + '"></iframe>'
          : '<img alt="Preview" src="' + url + '">';
    } else if (["docx", "pptx", "xlsx"].includes(ext))
      el.textContent = officeText(b);
    else if (["txt", "csv", "md"].includes(ext))
      el.textContent = new TextDecoder().decode(b.slice(0, 100000));
    else
      el.textContent =
        "Preview unavailable for this format. Download to open the original.";
  } catch (e) {
    el.textContent = e.message;
  }
}
async function backup() {
  try {
    const kept = data.filter((x) => x.t !== 9),
      snapshot = JSON.stringify(kept);
    if (!kept.length && !confirm("There is nothing to back up. Export an empty file anyway?")) return;
    const
      files = { "records.json": new Uint8Array(fflate.strToU8(snapshot)) };
    for (let x of JSON.parse(snapshot))
      if (x.hash && !files[x.hash]) {
        statusText("Exporting files…");
        files[x.hash] = decode(await fileBody(x));
      }
    sendFile(
      new Blob([fflate.zipSync(files, { level: 0 })], {
        type: "application/zip",
      }),
      "PWL-" + date() + ".zip",
    );
    if (kept.length) localStorage.backupAt = Date.now();
    statusText("Backup downloaded");
    render();
  } catch (e) {
    alert("Backup incomplete. " + e.message);
  }
}
async function restore(file) {
  if (!file) return;
  try {
    let files = {},
      rows;
    if (/\.json$/i.test(file.name)) {
      let x = JSON.parse(await file.text());
      if (x.btech === 1) rows = x.data;
    } else {
      let total = 0;
      files = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter: (f) => {
          if ((total += f.originalSize) > 400000000)
            throw Error("Package too large.");
          return /^(records\.json|[a-f0-9]{64})$/.test(f.name);
        },
      });
      rows = JSON.parse(fflate.strFromU8(files["records.json"]));
    }
    if (
      !Array.isArray(rows) ||
      new Set(rows.map((x) => x.id)).size !== rows.length ||
      !rows.every(
        (x) =>
          Number.isSafeInteger(x.id) &&
          Number.isInteger(x.t) &&
          x.t >= 1 &&
          x.t <= 13 &&
          Number.isInteger(+x.sem) &&
          +x.sem >= 1 &&
          +x.sem <= 8 &&
          (!x.hash || /^[a-f0-9]{64}$/.test(x.hash)) &&
          (!x.date || /^\d{4}-\d\d-\d\d$/.test(x.date)),
      )
    )
      throw Error("Invalid backup");
    if (!rows.some((x) => x.t !== 9)) throw Error("This backup is empty. Nothing was changed.");
    if (
      !confirm(
        "Replace your records with " +
          rows.length +
          " entries? Export your current backup first.",
      )
    )
      return;
    for (let hash of new Set(rows.map((x) => x.hash).filter(Boolean))) {
      if (!files[hash] || files[hash].length > 20971520)
        throw Error("Missing or invalid attachment.");
      let body = base64(files[hash]);
      if ((await fileHash(body)) !== hash) throw Error("Damaged attachment.");
      await sendBytes(body, hash);
    }
    save(migrate(rows));
  } catch (e) {
    alert("Restore stopped. " + e.message);
  }
}
