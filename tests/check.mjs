import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { createHash } from "node:crypto";
const key = "c".repeat(48);
const source = fs
  .readFileSync("dist/server/index.js", "utf8")
  .replace(
    /const linkHash\s*=\s*["'][a-f0-9]{64}["']/,
    'const linkHash="' + createHash("sha256").update(key).digest("hex") + '"',
  );
const sql = new DatabaseSync(":memory:");
const env = {
  DB: {
    prepare(query) {
      let args = [];
      let p = sql.prepare(query);
      return {
        bind(...a) {
          args = a;
          return this;
        },
        run() {
          return { meta: p.run(...args) };
        },
        all() {
          return { results: p.all(...args) };
        },
      };
    },
    batch(ops) {
      sql.exec("BEGIN");
      let r = ops.map((o) => o.run());
      sql.exec("COMMIT");
      return r;
    },
  },
};
const worker = (
  await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  )
).default;
const fetcher = (path, opts) =>
  worker.fetch(new Request("https://pwl.test" + path, opts), env);
const login = (pin, create = false) =>
  fetcher("/pin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, pin, create }),
  });
assert.equal((await fetcher("/records")).status, 401);
assert.equal((await login("0123", true)).status, 200);
const { token } = await (await login("0123")).json();
let headers = { "X-Tracker-Session": token, "X-Version": "" };
const set = (pin, level, finish) =>
  fetcher("/terms", {
    method: "POST",
    headers,
    body: JSON.stringify({ pin, key, level, finish }),
  });
assert.equal((await set("9999", 4)).status, 401);
assert.equal((await set("0123", 4, 3)).status, 200);
assert.equal((await set("0123", 3)).status, 200);
let text = JSON.stringify([{ title: "Hi".repeat(210000) }]);
let first = await fetcher("/records", { method: "PUT", headers, body: text });
assert.equal(first.status, 200);
assert.equal(await (await fetcher("/records", { headers })).text(), text);
assert.equal(
  (await fetcher("/records", { method: "PUT", headers, body: "[]" })).status,
  409,
);
let file = "AAAA".repeat(350000),
  path = "/files/" + createHash("sha256").update(file).digest("hex");
assert.equal(
  (await fetcher(path, { method: "PUT", headers, body: file })).status,
  200,
);
assert.equal(await (await fetcher(path, { headers })).text(), file);
assert.equal((await fetcher(path, { method: "DELETE", headers })).status, 200);
assert.equal((await fetcher(path, { headers })).status, 404);
for (let i = 1; i <= 5; i++)
  assert.equal((await login("9999")).status, i === 5 ? 429 : 401);
assert.equal((await fetcher("/favicon.ico")).status, 204);
assert.equal((await fetcher("/.gitignore")).status, 404);
assert.equal(
  (await fetcher("/records", { method: "PUT", headers, body: "{bad json" })).status,
  400,
);
assert.equal(
  (await fetcher("/terms", { method: "POST", headers, body: "{bad json" })).status,
  400,
);
console.log("PWL local checks passed.");

// Run the browser planner against an isolated semester.
import vm from "node:vm";
const state = {
  sem: 2, data: [], uid: () => "day", date: (i = 0) =>
    new Date(Date.UTC(2027, 0, 27 + i)).toISOString().slice(0, 10),
  list: t => state.data.filter(x => x.t === t && x.sem === 2),
  upcoming: () => state.list(4), byDate: (a,b) => a.date.localeCompare(b.date),
  sum: (rows,k) => rows.reduce((n,x) => n + x[k], 0),
  save: next => state.data = next, $: () => ({value: state.input}),
  alert: () => state.alerted = true, formBox: () => state.warned = true,
  hours: String, esc: String, btn: () => "", field: () => ""
};
vm.createContext(state);
for (const name of ["exams","planner"])
  vm.runInContext(fs.readFileSync("dist/" + name + ".js","utf8"),state);
const tellDay = input => { state.input = input; state.tell(); };
const available = i => state.dayInfo(state.date(i)).minutes;
tellDay("kal holiday hai");
assert.equal(available(1),540);
for (let i = 0; i < 2; i++) {
  tellDay("kal 1 hr 30 min bahar");
  assert.equal(available(1),450);
}
tellDay("kal 45 minutes movie");
assert.equal(available(1),495);
tellDay("aaj I will study 2 hours");
assert.equal(available(0),120);
tellDay("aaj outing nahi hai");
assert.ok(state.alerted);
assert.equal(available(0),120);
state.data.push({t:4,sem:2,id:"exam",date:state.date(7),title:"Test"});
tellDay("kal 30 min outing");
assert.ok(state.warned);
assert.equal(available(1),495);
tellDay("aaj doctor");
assert.equal(available(0),0);
const schedule = state.buildPlan();
assert.equal(schedule.days[1].items[0].m,180);
assert.equal(schedule.missed,0);
assert.equal(state.parseRow("Test 27 Jan 2027 2:30 pm").time,"14:30");
assert.equal(state.parseRow("Test 31 Feb 2027"),undefined);
for (const t of [85,90])
  for (let n=1;n<=100;n++)
    for (let p=0;p<=n;p++) {
      let k=0;
      if (100*p < n*t) {
        while (100*(p+k) < (n+k)*t) k++;
        assert.equal(state.target(p,n,t),"Attend the next "+k+" classes");
      } else {
        while (100*p >= (n+k+1)*t) k++;
        assert.equal(state.target(p,n,t),"Reached · can miss "+k+" more");
      }
    }
console.log("Planner, exam and attendance checks passed.");
await import("./features.mjs");
