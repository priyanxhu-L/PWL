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
function attendance(a) {
  let n = sum(a, "total"),
    p = sum(a, "present");
  return (
    "<p class=muted>Attendance · " +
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
