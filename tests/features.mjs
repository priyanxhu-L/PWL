import assert from "node:assert";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const store = {}, box = { localStorage: store, document: { getElementById: () => ({ close() {} }) }, confirm: () => true };
vm.createContext(box);
for (const f of ["app", "exams", "files"]) vm.runInContext(readFileSync(new URL(`../dist/${f}.js`, import.meta.url), "utf8"), box);
const run = (c) => vm.runInContext(c, box);
for (const l of ["Maths 18 20 90", "Maths 18 20 2", "Maths 18 20"])
  assert.equal(run(`JSON.stringify(parseAttendance("${l}"))`), '[{"name":"Maths","present":18,"total":20}]');
for (const [l, n] of [["25HU102 Design Thinking 24 18 6 75", 18], ["25HU151 Prof Lab 15 15 0 100", 15], ["25A4S102 Algebra 67 49 18 73.13", 49], ["25MM101 Mentor 44 43 ul 97.73", 43], ["25CS101 Programming in C++ 45 39 6 86.67 +", 39], ["25CS151 Programming in C++ Lab 18 12 6 66.67 [+]", 12], ["25HU102 Design Thinking 24 18 6 75 (+)", 18], ["25HU151 Prof Lab 17 17 0 100 |+]", 17]])
  assert.equal(run(`parseAttendance("${l}")[0].present`), n);
run(`var unlocked = true, cleaned = []; render = () => {}; queueSync = () => {}; cleanupFile = (h) => cleaned.push(h);
  data = [{ id: 1, t: 3, sem: 2, hash: "h", title: "a" }]; removeItem(1)`);
assert.equal(run("list(3).length + ':' + list(9).length"), "0:1");
run("undelete(data[0].id)");
assert.equal(run("list(3).length + ':' + list(9).length"), "1:0");
run("removeItem(1); data[0].at -= KEEP; syncText = 'Cloud synced'; purgeTrash()");
assert.equal(run("data.length + cleaned.join()"), "0h");
assert.equal(run("backupReminder()"), "");
store.backupAt = Date.now() - 15 * 86400000;
assert.match(run("backupReminder()"), /Backup due/);
assert.equal(run(`esc("<a href='x'>&")`), "&lt;a href=&#39;x&#39;&gt;&amp;");
run(`removeItem(999999)`);
run(`unit = "Unit 3"`);
assert.match(run("library()"), /<option selected>Unit 3<\/option>/);
console.log("Feature checks passed.");
