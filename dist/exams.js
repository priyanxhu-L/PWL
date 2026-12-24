function popup(title, html) {
  $("form").onsubmit = (e) => e.preventDefault();
  $("form").innerHTML =
    "<div class=row><h2>" +
    title +
    "</h2>" +
    btn("Close", "$('modal').close()") +
    "</div>" +
    html;
  $("modal").showModal();
}
function importBox() {
  popup(
    "Import exams",
    '<label>Text-based PDF<input type=file accept=".pdf" onchange="readPDF(this.files[0])"></label><label>Or paste the schedule, one exam per line<textarea id=schedule placeholder="18/01/2027 10:00 AM — Exam title"></textarea></label><p class=muted id=message>Use day/month/year or a date like 18 Jan 2027.</p>' +
      btn("Find exams", "review()", "primary"),
  );
}
async function readPDF(file) {
  if (!file) return;
  let msg = $("message"),
    area = $("schedule");
  msg.textContent = "Reading pages…";
  try {
    let pdf = await import("./pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
    let doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
      }).promise,
      lines = [];
    for (let i = 1; i <= doc.numPages; i++) {
      let page = await doc.getPage(i),
        rows = [];
      for (let item of (await page.getTextContent()).items) {
        if (!item.str?.trim()) continue;
        let [x, y] = item.transform.slice(4),
          row = rows.find((r) => Math.abs(r.y - y) < 4);
        if (!row) {
          row = { y, parts: [] };
          rows.push(row);
        }
        row.parts.push({ x, s: item.str });
      }
      lines.push(
        ...rows
          .sort((a, b) => b.y - a.y)
          .map((r) =>
            r.parts
              .sort((a, b) => a.x - b.x)
              .map((o) => o.s)
              .join(" "),
          ),
      );
    }
    await doc.destroy();
    area.value = lines.join("\n");
    if (area.isConnected) review();
  } catch {
    msg.textContent =
      "Could not read this PDF. Paste the schedule or enter exams manually.";
  }
}
function parseRow(s) {
  let match = s.match(
    /\b(\d{4}|\d{1,2})(?:st|nd|rd|th)?[\s.\/-]+(\d{1,2}|[a-z]{3,9})[\s,.\/-]+(\d{4}|\d{1,2})\b/i,
  );
  if (!match) return;
  let [, d, m, y] = match;
  if (d.length == 4) [d, y] = [y, d];
  if (!+m)
    m =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(m.toLowerCase().slice(0, 3)) + 1;
  let day = [
    y.length == 2 ? "20" + y : y,
    String(m).padStart(2, 0),
    d.padStart(2, 0),
  ].join("-");
  if (
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) != day
  )
    return;
  let tm = s
    .replace(match[0], "")
    .match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(am|pm)?\b/i);
  let time = tm
    ? String(
        tm[3] ? (+tm[1] % 12) + (/pm/i.test(tm[3]) ? 12 : 0) : +tm[1],
      ).padStart(2, "0") +
      ":" +
      tm[2]
    : "";
  let title =
    s
      .replace(match[0], "")
      .replace(tm?.[0] || "", "")
      .replace(/^[\s|—:-]+|[\s|—:-]+$/g, "")
      .trim() || "Exam";
  return {
    title,
    date: day,
    time,
    sub:
      list(6).find((x) => title.toLowerCase().includes(x.title.toLowerCase()))
        ?.id || "",
  };
}
function review() {
  let rows = $("schedule").value.split(/\n/).map(parseRow).filter(Boolean);
  if (!rows.length) {
    $("message").textContent =
      "No dates detected. For scans or complex tables, paste one exam per line or use manual entry.";
    return;
  }
  popup(
    "Review dates",
    "<p class=muted>Check the subject, date and time. Untick non-exam rows.</p>" +
      rows
        .map(
          (x) =>
            '<div class="entry candidate"><input aria-label="Include" type=checkbox checked><input aria-label="Exam" value="' +
            esc(x.title) +
            '"><label>Date<input type=date value="' +
            x.date +
            '"></label><label>Time<input type=time value="' +
            x.time +
            '"></label><select aria-label="Subject">' +
            opts(x.sub) +
            "</select></div>",
        )
        .join("") +
      btn("Save selected exams", "saveRows()", "primary"),
  );
}
function saveRows() {
  let next = [...data],
    i = 0;
  for (let row of document.querySelectorAll(".candidate")) {
    let [include, name, d, time, sub] = row.querySelectorAll("input,select");
    if (!include.checked) continue;
    if (!name.value.trim() || !d.value)
      return alert("Check the date and title.");
    if (
      !next.some(
        (x) =>
          x.sem == sem &&
          x.t == 4 &&
          x.date == d.value &&
          x.title == name.value,
      )
    )
      next.push({
        sem,
        t: 4,
        id: Date.now() + i++,
        title: name.value,
        date: d.value,
        time: time.value,
        sub: sub.value,
      });
  }
  filter = q = "";
  save(next);
}
function target(p, n, t) {
  let diff = t * n - 100 * p;
  return !n
    ? "Log a class to start"
    : diff > 0
      ? "Attend the next " + Math.ceil(diff / (100 - t)) + " classes"
      : "Reached · can miss " + Math.floor(-diff / t) + " more";
}
function attendanceTotals(a) {
  let n = sum(a, "total"),
    p = sum(a, "present");
  return (
    "<p class=muted>Overall · " +
    pct(a) +
    " (" +
    p +
    "/" +
    n +
    ") · Count a double-period lab once.</p><div class=grid>" +
    [85, 90]
      .map(
        (t) =>
          "<div class=lab><h2>" +
          t +
          "% · " +
          (t == 85 ? "Realistic" : "Stretch") +
          "</h2><p class=muted>" +
          target(p, n, t) +
          "</p></div>",
      )
      .join("") +
    "</div>"
  );
}
let selected = date(),
  month = selected.slice(0, 7);
function plus(d, n) {
  return new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
}
function dayInfo(d) {
  let custom = list(10).find((x) => x.date == d),
    weekend = [0, 6].includes(new Date(d + "T12:00").getDay());
  return {
    kind: custom?.kind || (weekend ? "Weekend" : "Weekday"),
    minutes: custom ? Number(custom.minutes) : weekend ? 540 : 240,
  };
}

function currentAttendance() {
  return list(5).filter(x => !x.replacedBy);
}
function attendance() {
  const rows = currentAttendance();
  const groups = new Map();
  for (const x of rows) {
    if (filter && x.sub != filter) continue;
    const key = String(x.sub || "");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(x);
  }
  return section("Attendance summary", attendanceTotals(rows) +
    '<p class=muted>Upload a cumulative table with subject names and attended / held counts. Review before saving. Images are read on this device and discarded.</p>' +
    btn("Enter totals manually", "reviewCounts([])") +
    btn("Add a class", "edit(5)")) +
    section("Subject counts", [...groups].map(([id, a]) =>
      '<details class=entry><summary style="cursor:pointer"><b>' + esc(subject(id)) +
      '</b> · ' + sum(a,"present") + ' / ' + sum(a,"total") + '</summary>' +
      a.sort(byDate).reverse().map(entry).join("") + '</details>').join("") ||
      empty(5, "No attendance yet", "Upload a screenshot or enter your counts."), pickSub());
}
const normSubject = s => s.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu,"");
function parseAttendance(text) {
  const rows = [];
  let label = "";
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/[|\s]+/g," ").trim()
      .replace(/(\d)\s+(?:\[[^\]]{0,3}\]|\([^)]{0,3}\)|[+＋⊞田*]{1,3}[\]\)]?)\s*$/, "$1")
      .replace(/\s*\d+(?:[.,]\d+)?\s*%\s*$/, "")
      .replace(/\s+\d+[.,]\d+$/, "").trim();
    if (!line || /^(?:grand total|overall|total|average)\b/i.test(line) ||
        /\b(?:subject|course)\b.*\b(?:held|attended|present|total)\b/i.test(line)) {
      label = "";
      continue;
    }
    line = line.replace(/^(?=\S*\d)[A-Z0-9]{6,8}\s+(?=[A-Z])/i, "").replace(/(\d\s+\d+)\s+[a-z|]{1,2}$/i, "$1");
    const q = line.match(/\s(\d{1,4})\s+(\d{1,4})\s+(\d{1,4})\s+\d{1,3}$/);
    if (q && +q[1] === +q[2] + +q[3]) line = line.replace(/\s+\d+\s+\d+$/, "");
    const t = line.match(/^(.*\s)?(\d{1,4})\s+(\d{1,4})\s+(\d{1,4})$/);
    if (t) {
      const lo = Math.min(t[2], t[3]), hi = Math.max(t[2], t[3]);
      if (Math.abs((lo / hi) * 100 - t[4]) < 1 || hi - lo === +t[4]) line = line.replace(/\s+\d+$/, "");
    }
    const m = line.match(/^(.*?)(?:\s+|^)(\d{1,4})(?:\s*[/⁄]\s*|\s+of\s+|\s+)(\d{1,4})$/i);
    if (!m) {
      label = /[a-z]/i.test(line) ? line : "";
      continue;
    }
    const name = (m[1] || label).replace(/^\d+[.)-]?\s+/,"").trim();
    label = "";
    if (!/[a-z]/i.test(name) || /^(overall|total|grand total|average)\b/i.test(name) || /\d+\s*[/⁄]$/.test(name)) continue;
    const a = +m[2], b = +m[3];
    if (/\d+\s*[/⁄]\s*\d+/.test(name)) continue;
    rows.push({name, present:Math.min(a,b), total:Math.max(a,b)});
  }
  return rows;
}
function reviewCounts(rows, info = "") {
  const initial = JSON.stringify(currentAttendance());
  const term = sem;
  formBox("Review attendance",
    '<p class=muted>' + esc(info) + ' Check each subject and both counts. Saving replaces previous totals for these subjects only. Missing subjects stay unchanged.</p>' +
    '<datalist id=subjectsForCounts>' + list(6).map(x=>'<option value="'+esc(x.title)+'"></option>').join("") +
    '</datalist><div id=countRows></div>' + btn("＋ Row","addCountRow()") +
    field("asof","As of",date(),"date",'required max="'+date()+'"'),
    v => {
      if (term !== sem || initial !== JSON.stringify(currentAttendance()))
        throw Error("Attendance changed. Reopen and review the latest data.");
      const seen = new Set(), additions = [], subjects = list(6);
      let next = data.slice(), nextId = uid();
      function newId() {
        while (find(nextId)) nextId++;
        return nextId++;
      }
      for (const row of $("countRows").children) {
        const [name, p, n] = row.querySelectorAll("input");
        const title = name.value.trim(), key = normSubject(title);
        if (!key || seen.has(key)) throw Error("Use a unique name for each subject.");
        seen.add(key);
        const present = +p.value, total = +n.value;
        if (!Number.isSafeInteger(present) || !Number.isSafeInteger(total) || present < 0 || present > total)
          throw Error("Check attended and held counts.");
        const matches = subjects.filter(x=>normSubject(x.title)===key);
        if (matches.length > 1) throw Error("Rename duplicate subjects first.");
        let sub = matches[0]?.id;
        if (!sub) {
          sub = newId();
          additions.push(title);
          next.push({t:6, id:sub, sem, title, lab:/\blab(?:oratory)?\b/i.test(title)});
        }
        const prior = currentAttendance().filter(x=>x.sub==sub);
        if (prior.some(x=>x.date>v.asof)) throw Error("A newer entry exists for "+title+". Check the date.");
        if (prior.length && sum(prior,"present")===present && sum(prior,"total")===total) continue;
        const id = newId();
        next = next.map(x=>prior.includes(x)?{...x,replacedBy:id}:x);
        next.push({t:5,id,sem,sub,date:v.asof,present,total,snapshot:true});
      }
      if (!seen.size) throw Error("Add at least one row.");
      if (additions.length && !confirm("Add these new subjects?\n"+additions.join("\n")+"\nCancel to match an existing name.")) return;
      filter = "";
      save(next);
    },"Save counts");
  (rows.length ? rows : [{}]).forEach(addCountRow);
}
function addCountRow(x = {}) {
  const row = document.createElement("div");
  row.className = "entry";
  const matches = list(6).filter(s=>normSubject(s.title)===normSubject(x.name||""));
  row.innerHTML = field("subject","Subject",matches[0]?.title || x.name || "","text",'required list="subjectsForCounts" maxlength=150') +
    '<div style="display:flex;gap:10px"><label>Attended<input type=number required min=0 max=9999 value="'+(x.present??"")+'"></label>' +
    '<label>Held<input type=number required min=0 max=9999 value="'+(x.total??"")+'"></label></div>' +
    btn("Remove row","this.parentElement.remove()");
  $("countRows").append(row);
}
function scanAttendance() {
  popup("Upload attendance",
    '<p class=muted>Crop to just the subject table. Include both counts. Percentages alone cannot give exact totals.</p>' +
    '<input type=file accept="image/png,image/jpeg,image/webp" aria-label="Attendance screenshot" onchange="readAttendance(this.files[0])">' +
    '<p id=scanStatus role=status></p>' + btn("Enter manually","reviewCounts([])"));
}
async function readAttendance(file) {
  if (!file) return;
  const status = $("scanStatus"), input = status.previousElementSibling;
  input.disabled = true;
  let worker, timeout, image;
  try {
    if (file.size > 16*1024*1024) { status.textContent="Crop the image to under 16 MB."; return; }
    status.textContent = "Loading text reader…";
    image = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(2,3600/Math.max(image.width,image.height));
    canvas.width = Math.round(image.width*scale);
    canvas.height = Math.round(image.height*scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const scan = async () => {
      if (!window.Tesseract) await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="/ocr/tesseract.min.js";
        script.onload=resolve;
        script.onerror=reject;
        document.head.append(script);
      });
      const base = location.origin + "/ocr";
      worker = await Tesseract.createWorker("eng",1,{
        workerPath:base+"/worker.min.js",workerBlobURL:false,
        corePath:base+"/tesseract-core-lstm.js",langPath:base,gzip:false,
        logger:m=>{if(m.status==="recognizing text") status.textContent="Reading table · "+Math.round(m.progress*100)+"%";}
      });
      if (!input.disabled) { await worker.terminate(); return []; }
      if (!status.isConnected || !$("modal").open) return [];
      await worker.setParameters({tessedit_pageseg_mode:"6"});
      return parseAttendance((await worker.recognize(canvas)).data.text);
    };
    const rows = await Promise.race([scan(),new Promise((_,reject)=>{timeout=setTimeout(reject,90000);})]);
    if (status.isConnected && $("modal").open) {
      if (rows.length) reviewCounts(rows, rows.length+" rows detected.");
      else status.textContent="No clear counts found. Try a tighter crop or enter totals manually.";
    }
  } catch {
    status.textContent="Could not read this screenshot. Retry with a smaller, clear image or enter manually.";
  } finally {
    clearTimeout(timeout);
    input.disabled=false;
    image?.close();
    if (worker) await worker.terminate();
  }
}
