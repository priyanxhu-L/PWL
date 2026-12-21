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
console.log("PWL local checks passed.");
