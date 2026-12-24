const $ = (id) => document.getElementById(id),
  names = [
    "Overview",
    "Self-study",
    "Inbox",
    "Library",
    "Tests & exams",
    "Attendance",
    "Subjects",
    "Syllabus",
    "Notes",
    "Settings",
    "Calendar",
  ],
  paths = [
    "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    "M12 3a9 9 0 1 0 .01 0M12 7v5l3 2",
    "M9 5H5v16h14V5h-4M9 3h6v4H9z M8 14l3 3 5-6",
    "M2 6h8l2 2h10v12H2z",
    "M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 15h3",
    "M15 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M2 21q1-8 11-6m1 3 2 2 6-7",
    "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    "M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11",
    "M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6m-6 4h4",
    "M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6",
    "M2 8l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 8v8",
  ];
const icon = (i, w = 19) =>
    '<svg width="' +
    w +
    '" height="' +
    w +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
    paths[i] +
    '"/></svg>',
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  date = (offset = 0) => {
    let d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toLocaleDateString("sv-SE");
  },
  fmt = (d) =>
    new Date(d + "T12:00").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  btn = (title, action, cl = "link") =>
    '<button type=button class="' +
    cl +
    '" onclick="' +
    action +
    '">' +
    title +
    "</button>";
const all = () => data.filter((x) => x.sem == sem),
  list = (t) => all().filter((x) => x.t == t),
  subject = (id) => list(6).find((x) => x.id == id)?.title || "General",
  sum = (a, k) => a.reduce((s, x) => s + Number(x[k]), 0),
  pct = (a) =>
    sum(a, "total")
      ? Math.round((sum(a, "present") * 1000) / sum(a, "total")) / 10 + "%"
      : "—",
  hours = (m) => Math.floor(m / 60) + "h " + (m % 60) + "m";
function empty(i, a, b) {
  return "<div class=empty>" + icon(i, 33) + "<b>" + a + "</b>" + b + "</div>";
}
const opts = (v) =>
  '<option value="">General</option>' +
  list(6)
    .map(
      (x) =>
        '<option value="' +
        x.id +
        '" ' +
        (v == x.id ? "selected" : "") +
        ">" +
        (x.lab ? "Lab · " : "") +
        esc(x.title) +
        "</option>",
    )
    .join("");
function sendFile(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function banner() {
  return `<section class=banner><svg viewBox="0 0 600 230" preserveAspectRatio="none" aria-hidden="true"><circle cx="417" cy="102" r="79" fill="#fff3cb"/><path fill="#f7ae7d" d="M0 230Q185 145 278 149T600 68V230"/><path fill="#e88457" d="M40 230L244 117 303 139 383 171 531 96 600 120V230"/><path fill="#b94f35" d="M90 230Q236 150 335 187T600 111V230"/><path fill="#354d43" d="M200 230Q430 219 600 125V230"/><path fill="#203a32" d="M345 230Q490 192 600 178V230"/><g fill="#203a32">${[460, 490, 505, 530, 548, 576, 593].map((x, i) => '<path transform="translate(' + x + " " + (213 - i * 5) + ") scale(" + (0.5 + (i % 3) * 0.24) + ')" d="M0 0v-18h-20l12-23h-7l10-21h-5L0-96 11-62H6l10 21H9l12 23H3V0z"/>').join("")}</g><path stroke="#5b4235" stroke-width="2" fill="none" d="M279 61q9-2 14 6 4-8 13-8m9-20q6 0 10 5 4-6 11-5m-4 42q7-1 11 5 4-7 12-6"/></svg><div><small>${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }).toUpperCase()}</small><h2>Hey, Priyanxhu!</h2><p>${list(6).length ? "You have " + upcoming().length + " upcoming exams." : "Add your first subject to get started."}</p>${list(6).length ? btn("＋ Log study", "sessionForm()", "dark") : btn("＋ Add subject", "edit(6)", "dark")}</div></section>`;
}

// Record types 1–10 retain the original on-disk format. 11 = plan, 12 = lab, 13 = timer.
let data = [],
  sem = Number(localStorage.term) || 2,
  page = 0,
  filter = "",
  q = "",
  syncText = "Connecting…",
  terms = { open: 3, completed: [] };
const uid = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
const find = (id) => data.find((x) => x.id == id);
const upcoming = () =>
  list(4)
    .filter((x) => !x.done && x.date >= date())
    .sort(byDate);
const byDate = (a, b) =>
  String(a.date + " " + (a.time || "")).localeCompare(
    b.date + " " + (b.time || ""),
  );
const labels = {
  4: "exam",
  5: "attendance",
  6: "subject",
  7: "topic",
  11: "study block",
  12: "lab task",
};
const types = ["Notes", "Assignments", "Question Banks", "Miscellaneous"];
function migrate(records) {
  return records.map((x) => {
    if (x.t === 2) return { ...x, t: 3, category: "Assignments", legacy: true };
    if (x.t === 3 || x.t === 8)
      return {
        ...x,
        t: 3,
        category: x.category || (x.t === 8 ? "Notes" : "Miscellaneous"),
      };
    return x;
  });
}
function save(next, close = true) {
  if (JSON.stringify(next).length > 4500000) {
    alert("The records limit is reached. Export a backup first.");
    return false;
  }
  data = next;
  queueSync();
  if (close) $("modal").close();
  render();
  return true;
}
function put(x) {
  return save(
    find(x.id) ? data.map((y) => (y.id === x.id ? x : y)) : [x, ...data],
  );
}
function go(p, sub = "") {
  if (p !== 10) selected = date();
  page = p;
  filter = sub;
  q = "";
  category = "";
  unit = "";
  view = "all";
  render();
  if (p === 9 && !busy) sync();
  window.scrollTo(0, 0);
}
function toggle(id) {
  const x = find(id);
  put({ ...x, done: !x.done });
}
function removeItem(id) {
  if (data.some((x) => x.sub == id))
    return alert("Move the linked records first.");
  const item = find(id);
  if (!item) return;
  if (!confirm(item.snapshot ? "Remove this total and restore any previous counts?" : "Delete this entry?")) return;
  if (
    save([...data.filter((x) => x.id !== id).map(x => x.replacedBy === id ? {...x, replacedBy:null} : x),
      ...([5, 6].includes(item.t) ? [] : [{ id: uid(), t: 9, sem: item.sem, at: Date.now(), item }])]) &&
    [5, 6].includes(item.t) &&
    item.hash &&
    !data.some((x) => x.hash === item.hash)
  )
    cleanupFile(item.hash);
}
const KEEP = 12 * 3600000;
function undelete(id) {
  const r = find(id);
  if (!r) return;
  const item = r.item.sub && !find(r.item.sub) ? { ...r.item, sub: "" } : r.item;
  save([item, ...data.filter((x) => x.id !== id)], false);
}
function purgeTrash() {
  const old = data.filter((x) => x.t === 9 && Date.now() - x.at >= KEEP);
  if (!unlocked || !old.length || syncText !== "Cloud synced") return;
  if (!save(data.filter((x) => !old.includes(x)), false)) return;
  for (const { item } of old)
    if (item.hash && !data.some((x) => (x.item || x).hash === item.hash)) cleanupFile(item.hash);
}
function trashSection() {
  return section("Recently deleted", '<p class=muted>Kept for 12 hours. Attendance and subjects are deleted directly.</p>' +
    (list(9).filter((x) => Date.now() - x.at < KEEP).map((x) => '<div class="row entry"><b>' +
      esc(x.item.title || x.item.filename || "Study log") + "</b>" + btn("Restore", "undelete(" + x.id + ")") + "</div>").join("") || "<p>Nothing here.</p>"));
}
function backupReminder() {
  if (!localStorage.backupAt) localStorage.backupAt = Date.now();
  return Date.now() - localStorage.backupAt < 14 * 86400000 ? "" :
    section("Backup due", "<p class=muted>Two weeks have passed. Export a backup now.</p>", btn("Export backup", "backup()", "dark"));
}
function findFiles(v) {
  go(3);
  q = v;
  render();
}
function field(name, label, value = "", type = "text", attrs = "required") {
  return (
    "<label>" +
    label +
    '<input name="' +
    name +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" ' +
    attrs +
    "></label>"
  );
}
function subField(sub, required = false) {
  return (
    "<label>Subject<select name=sub " +
    (required ? "required" : "") +
    ">" +
    opts(sub) +
    "</select></label>"
  );
}
function formBox(title, html, submit, action = "Save") {
  popup(
    title,
    html +
      "<button class=primary type=submit>" +
      action +
      "</button><output id=error></output>",
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    let button = e.submitter || $("form").querySelector("[type=submit]");
    button.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData($("form"))));
    } catch (err) {
      if ($("error")) $("error").textContent = err.message;
      else alert(err.message);
    } finally {
      button.disabled = false;
    }
  };
}
function edit(t, id, sub = filter, day = page === 10 ? selected : date()) {
  let x = find(id) || {
    id: uid(),
    t,
    sem,
    sub,
    date: [4, 11, 12].includes(t) ? day : date(),
  };
  let content =
    t === 6
      ? "<label>Type<select name=type><option>Theory</option><option " +
        (x.lab ? "selected" : "") +
        ">Lab</option></select></label>"
      : subField(x.sub, t === 7);
  if (t !== 5)
    content += field(
      "title",
      t === 6 ? "Subject name" : t === 12 ? "Pending work" : "Title",
      x.title,
    );
  if (t === 7)
    content +=
      unitSelect(x.unit) +
      field("url", "Resource link", x.url, "url", 'pattern="https://.+"');
  if (t !== 6 && t !== 7)
    content += field(
      "date",
      t === 12 ? "Next lab date" : "Date",
      x.date,
      "date",
      t === 5 ? 'required max="' + date() + '"' : "required",
    );
  if (t === 5)
    content +=
      field("total", "Classes held", x.total ?? 1, "number", x.snapshot ? "required min=0" : "required min=1") +
      field(
        "present",
        "Classes attended",
        x.present ?? 1,
        "number",
        "required min=0",
      ) +
      "<small>One double-period lab counts as one class.</small>";
  if ([4, 11].includes(t))
    content += field("time", "Start time", x.time, "time", "");
  if (t === 4) content += field("score", "Score", x.score, "text", "");
  if (t === 11)
    content += field(
      "minutes",
      "Target minutes",
      x.minutes || 60,
      "number",
      "min=1 max=1440 required",
    );
  if (t === 12)
    content +=
      "<label class=check><input name=reminder type=checkbox " +
      (x.reminder ? "checked" : "") +
      "> Highlight on the dashboard one day before</label>";
  if (t !== 6)
    content +=
      "<label>Notes<textarea name=body>" + esc(x.body) + "</textarea></label>";
  formBox((id ? "Edit " : "Add ") + labels[t], content, (v) => {
    if (t === 5 && +v.present > +v.total)
      throw Error("Attended cannot exceed held.");
    if (t !== 5 && !v.title.trim()) throw Error("Enter a title.");
    if (t === 6) v.lab = v.type === "Lab";
    if (t === 12) v.reminder = !!v.reminder;
    if (t === 11) {
      v.minutes = +v.minutes;
      if (
        v.time &&
        list(11).some(
          (b) =>
            b.id !== x.id &&
            !b.done &&
            b.time &&
            b.date === v.date &&
            toMins(v.time) < toMins(b.time) + Number(b.minutes) &&
            toMins(b.time) < toMins(v.time) + v.minutes,
        )
      )
        throw Error(
          "Another block overlaps this time. Change the start or leave it flexible.",
        );
      if (
        v.time &&
        (toMins(v.time) < 360 || toMins(v.time) + v.minutes > 1410) &&
        !confirm("This overlaps typical sleep hours. Keep this time?")
      )
        return;
      if (v.time && toMins(v.time) + v.minutes > 1440)
        throw Error("This session would end after midnight.");
    }
    put({ ...x, ...v });
  });
}
function section(title, body, action = "") {
  return (
    "<section class=card><div class=row><h2>" +
    title +
    "</h2>" +
    action +
    "</div>" +
    body +
    "</section>"
  );
}
function entry(x) {
  const id = x.id,
    t = x.t;
  if (t === 3) return fileEntry(x);
  let detail = [
    t !== 5 && t !== 6 ? subject(x.sub) : "",
    x.unit,
    x.date && fmt(x.date),
    x.time,
    x.score,
    t === 5 ? x.present + " / " + x.total : "",
    t === 1 ? hours(+x.minutes) : "",
    t === 11 ? hours(+x.minutes) + " planned" : "",
    x.reminder && !x.done && x.date <= date(1) ? "Reminder · due soon" : "",
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  return (
    "<article class=entry><div class=row><div>" +
    ([4, 7, 11, 12].includes(t)
      ? '<input type=checkbox aria-label="Complete" onchange="toggle(' +
        id +
        ')" ' +
        (x.done ? "checked" : "") +
        "> "
      : "") +
    '<b class="' +
    (x.done ? "strike" : "") +
    '">' +
    esc(x.title || subject(x.sub)) +
    "</b></div><div>" +
    btn(
      "Edit",
      t === 1 ? "sessionForm(" + id + ")" : "edit(" + t + "," + id + ")",
    ) +
    btn("Delete", "removeItem(" + id + ")") +
    "</div></div><small>" +
    detail +
    "</small><p>" +
    esc(x.body) +
    "</p>" +
    (x.url || x.file ? fileLinks(x) : "") +
    "</article>"
  );
}
function subjects() {
  let cards = list(6)
    .map((x) => {
      let topics = list(7).filter((y) => y.sub == x.id),
        n = topics.filter((y) => y.done).length,
        files = list(3).filter((y) => y.sub == x.id);
      return section(
        esc(x.title),
        "<p class=muted>" +
          (x.lab ? "Lab" : "Theory") +
          " · " +
          files.length +
          " files · " +
          n +
          "/" +
          topics.length +
          ' topics</p><progress value="' +
          n +
          '" max="' +
          (topics.length || 1) +
          '"></progress><div class=tabs>' +
          btn("＋ Upload", "uploadBox(" + x.id + ")", "dark") +
          btn("Files", "go(3," + x.id + ")", "") +
          btn("Syllabus", "go(7," + x.id + ")", "") +
          btn("Attendance", "go(5," + x.id + ")", "") +
          (x.lab ? btn("Pending work", "edit(12,null," + x.id + ")") : "") +
          btn("Delete", "removeItem(" + x.id + ")") +
          "</div>",
        btn("Edit", "edit(6," + x.id + ")"),
      );
    })
    .join("");
  return (
    "<div class=grid>" +
    (cards ||
      section(
        "Your subjects",
        empty(6, "No subjects yet", "Add your own theory and lab subjects."),
      )) +
    "</div>"
  );
}
function metric(p, i, n, value, detail) {
  return btn(
    "<div class=row><span class=tile>" +
      icon(i) +
      "</span>" +
      n +
      "</div><b>" +
      value +
      "</b><small>" +
      detail +
      "</small>",
    "go(" + p + ")",
    "",
  );
}
function overview() {
  let days = studyRange(7),
    week = days.reduce((s, d) => s + d.actual, 0),
    labs = list(12)
      .filter((x) => !x.done)
      .sort(byDate),
    exams = upcoming(),
    inbox = list(3).filter((x) => !x.sub);
  return (
    banner() +
    backupReminder() +
    '<div class=tools><input type=search aria-label="Search files" placeholder="Search files, then press Enter" onchange="if(this.value.trim())findFiles(this.value)"></div>' +
    "<div class=stats>" +
    metric(1, 1, "Self-study", hours(week), "Last 7 days") +
    metric(3, 3, "Library", list(3).length, inbox.length + " in inbox") +
    metric(5, 5, "Attendance", pct(currentAttendance()), "85% goal · 90% stretch") +
    metric(4, 4, "Exams", exams.length, "Upcoming") +
    "</div>" +
    timerPanel() +
    focusPanel() +
    "<div class=grid>" +
    todayPlan() +
    section("This week", bars(days), btn("Details →", "go(1)")) +
    "</div>" +
    (labs.length
      ? section(
          "Pending lab work",
          labs.map(entry).join(""),
          btn("＋ Add", "edit(12)"),
        )
      : "") +
    section(
      "Recent files",
      filesSorted().slice(0, 4).map(fileEntry).join("") ||
        empty(
          3,
          "Your inbox is empty",
          "Upload first. Organise by subject whenever you want.",
        ),
      btn("Quick upload", "uploadBox()", "dark"),
    )
  );
}
function pickSub() {
  return (
    '<select aria-label="Filter by subject" onchange="filter=this.value;render()">' +
    opts(filter).replace("General", "All subjects") +
    "</select>"
  );
}
function records() {
  let a = list(page)
    .filter((x) => !filter || x.sub == filter)
    .sort(byDate);

  if (page === 4)
    a.sort(
      (x, y) =>
        Number(x.done || x.date < date()) - Number(y.done || y.date < date()),
    );
  return section(
    names[page],
    (page === 7
        ? "<p class=muted>" +
          a.filter((x) => x.done).length +
          " of " +
          a.length +
          " topics complete</p>"
        : "<div class=tabs>" +
          btn("Import PDF or text", "importBox()", "dark") +
          "</div>") +
      (a.map(entry).join("") ||
        empty(page, "No entries yet", "Use the add button to get started.")),
    pickSub(),
  );
}
function quick() {
  popup(
    "Quick add",
    "<div class=choices>" +
      [
        ["Quick upload", "uploadBox()"],
        ["Study block", "edit(11)"],
        ["Log study", "sessionForm()"],
        ["Start timer", "startClock()"],
        ["Pending lab work", "edit(12)"],
        ["Exam", "edit(4)"],
        ["Attendance", "scanAttendance()"],
        ["Subject", "edit(6)"],
        ["Syllabus topic", "edit(7)"],
      ]
        .map(([l, a]) => btn(l, a, ""))
        .join("") +
      "</div>",
  );
}
function render() {
  if (!Number.isInteger(sem) || sem > terms.open || sem < 2) sem = 2;
  const nav = [
    [0, 0],
    [10, 4],
    [1, 1],
    [3, 3],
    [6, 6],
    [7, 7],
    [4, 2],
    [5, 5],
    [9, 9],
  ];
  $("nav").innerHTML =
    "<strong><i>" +
    icon(10, 23) +
    "</i>PWL</strong>" +
    nav
      .map(([p, i]) =>
        btn(icon(i) + names[p], "go(" + p + ")", p === page ? "active" : ""),
      )
      .join("") +
    btn("✧ Study assistant", "assistantBox()", "ai") +
    btn("Lock tracker", "lockTracker()") +
    "<footer><span class=avatar>PS</span><div>Priyanxhu<br><span id=sync>" +
    esc(syncText) +
    "</span></div></footer>";
  let action =
    page === 5 ? btn("Upload screenshot", "scanAttendance()", "primary") : page === 3
      ? btn("＋ Quick upload", "uploadBox(filter)", "primary")
      : page === 1
        ? btn("＋ Log study", "sessionForm()", "primary")
        : page === 10
          ? btn("＋ Study block", "edit(11)", "primary")
          : labels[page]
            ? btn("＋ Add " + labels[page], "edit(" + page + ")", "primary")
            : btn("＋ Quick add", "quick()", "primary");
  let content = (
    {
      0: overview,
      1: studyPanel,
      3: library,
      5: attendance,
      6: subjects,
      9: settings,
      10: calendar,
    }[page] || records
  )();
  $("app").innerHTML =
    "<header><h1>" +
    names[page] +
    '</h1><div class=row><select aria-label="Semester" onchange="sem=+this.value;localStorage.term=sem;go(0)">' +
    [2, 3, 4, 5, 6, 7]
      .map(
        (i) =>
          '<option value="' +
          i +
          '" ' +
          (i > terms.open ? "disabled" : i === sem ? "selected" : "") +
          ">Semester " +
          i +
          (i > terms.open
            ? " · Locked"
            : terms.completed.includes(i)
              ? " · Completed"
              : "") +
          "</option>",
      )
      .join("") +
    "</select>" +
    action +
    "</div></header>" +
    content;
  if (conflict) showConflict();
  tick();
}
async function readTerms() {
  let r = await secureFetch("/terms", { cache: "no-store" });
  if (!r.ok) throw Error("Cannot check semester access. Reload to retry.");
  let updated = await r.json(),
    changed = JSON.stringify(updated) !== JSON.stringify(terms);
  terms = updated;
  if (changed && $("nav").children.length) {
    if (sem > terms.open) {
      $("modal").close();
      sem = 2;
      page = 0;
    }
    render();
  }
}
function changeLevel(level, finish = null) {
  formBox(
    finish
      ? "Complete Semester " + finish
      : level < terms.open
        ? "Relock semesters"
        : "Unlock semesters",
    "<p class=muted>Semesters 2–" +
      level +
      " will stay accessible. All records are preserved.</p>" +
      field(
        "pin",
        "Confirm your PIN",
        "",
        "password",
        'inputmode=numeric pattern="[0-9]{4}" maxlength=4 required autocomplete=off',
      ),
    async (v) => {
      const r = await secureFetch("/terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: localStorage.pwlDevice,
          pin: v.pin,
          level,
          finish,
        }),
      });
      if (!r.ok)
        throw Error(
          r.status === 429
            ? "Locked. Retry in 15 minutes."
            : r.status === 409
              ? "Refresh and try again."
              : "PIN verification failed.",
        );
      terms = await r.json();
      $("modal").close();
      sem = finish ? Math.min(finish + 1, 7) : level;
      localStorage.term = sem;
      go(9);
    },
    "Confirm",
  );
}
function settings() {
  return (
    section(
      "Semester access",
      "<p class=muted>Complete the current semester or set the highest accessible semester manually. Relocking keeps your records.</p>" +
        [2, 3, 4, 5, 6, 7]
          .map(
            (i) =>
              '<div class="row entry"><b>Semester ' +
              i +
              "</b>" +
              (terms.completed.includes(i) ? "<small>Completed</small>" : "") +
              (i > terms.open
                ? btn("Unlock through " + i, "changeLevel(" + i + ")")
                : i > 3
                  ? btn("Relock from " + i, "changeLevel(" + (i - 1) + ")")
                  : "Open") +
              "</div>",
          )
          .join("") +
        btn(
          "Complete Semester " + sem,
          "changeLevel(" +
            Math.max(terms.open, Math.min(sem + 1, 7)) +
            "," +
            sem +
            ")",
          "dark",
        ),
    ) +
    section(
      "Backup & sync",
      "<p id=state class=muted>" +
        esc(syncText) +
        "</p>" +
        btn("Sync now", "sync()", "") +
        btn("Export full backup", "backup()", "primary") +
        '<label>Restore ZIP or previous JSON backup<input type=file accept=".zip,.json" onchange="restore(this.files[0])"></label><p class=muted>Keep exports private. They include files and records, but not the PIN or semester access permissions.</p>',
    ) +
    trashSection() +
    section(
      "Lab work",
      list(12).map(entry).join(""),
      btn("＋ Add pending work", "edit(12)"),
    )
  );
}
