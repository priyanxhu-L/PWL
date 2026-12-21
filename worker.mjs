const linkHash =
  "ed95b5211a7896cd247a0d0d4f3c1e29191d90fd466c9ca100b144cfdd1de2d8";
const enc = new TextEncoder();
function random() {
  return crypto.randomUUID() + crypto.randomUUID();
}
function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
async function digest(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
async function sign(key, s) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(s)));
}
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; worker-src 'self' blob:; img-src 'self' blob: data:; frame-src 'self' blob:",
};
function reply(data, status = 200, extra = {}) {
  return Response.json(data, { status, headers: { ...headers, ...extra } });
}
async function auth(req, bucket) {
  if (
    req.method != "POST" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({}, 405);
  const { key, pin, create } = await req.json();
  if (
    typeof key != "string" ||
    key.length != 48 ||
    (await digest(key)) != linkHash
  )
    return reply({}, 403);
  const row = await bucket.get("tracker-access.json");
  let state = row ? await row.json() : null;
  if (pin === undefined) return reply({ setup: !state });
  if (typeof pin != "string" || !/^\d{4}$/.test(pin)) return reply({}, 400);
  if ((!state && !create) || (state && create)) return reply({}, 409);
  let now = Date.now();
  if (state?.until > now)
    return reply({ seconds: Math.ceil((state.until - now) / 1000) }, 429);
  if (!state)
    state = {
      secret: random(),
      cache: random(),
      fail: 0,
      until: 0,
      epoch: random(),
    };
  const check = await sign(state.secret, key + "|" + pin);
  if (!row) state.check = check;
  const accepted = state.check == check;
  state.fail = accepted ? 0 : state.fail + 1;
  state.until = 0;
  if (state.fail >= 5) {
    state.fail = 0;
    state.until = now + 900000;
  }
  const ok = await bucket.put("tracker-access.json", JSON.stringify(state), {
    onlyIf: row ? { etagMatches: row.etag } : { etagDoesNotMatch: "*" },
  });
  if (!ok) return reply({}, 409);
  if (!accepted)
    return reply(
      { seconds: state.until ? 900 : 0, left: 5 - state.fail },
      state.until ? 429 : 401,
    );
  let exp = String(now + 12 * 3600000);
  return reply({
    token: exp + "." + (await sign(state.secret, state.epoch + "|" + exp)),
    cache: state.cache,
  });
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname,
      bucket = storage(env.DB);
    if (path == "/pin") {
      try {
        return await auth(req, bucket);
      } catch {
        return reply({}, 500);
      }
    }
    const file = /^\/files\/([a-f0-9]{64})$/.exec(path);
    if (!file && path != "/terms" && path != "/records") {
      let name = path == "/" ? "/index.html" : path;
      if (!Object.hasOwn(assets, name)) return reply({}, 404);
      return new Response(assets[name], {
        headers: {
          ...headers,
          "Content-Type":
            name.endsWith(".js") || name.endsWith(".mjs")
              ? "text/javascript; charset=utf-8"
              : name.endsWith(".css")
                ? "text/css; charset=utf-8"
                : name.endsWith(".txt")
                  ? "text/plain"
                  : "text/html; charset=utf-8",
        },
      });
    }
    const token = req.headers.get("X-Tracker-Session") || "";
    let [exp, mac] = token.split(".");
    if (!/^\d{13}$/.test(exp) || Number(exp) <= Date.now() || !mac)
      return reply({}, 401);
    let access = await bucket.get("tracker-access.json");
    if (!access) return reply({}, 401);
    let state = await access.json();
    if (mac !== (await sign(state.secret, state.epoch + "|" + exp)))
      return reply({}, 401);

    if (path === "/terms") {
      const current = await bucket.get("pwl-terms.json");
      const terms = current ? await current.json() : { open: 3, completed: [] };
      if (req.method === "GET") return reply(terms);
      if (req.method !== "POST") return reply({}, 405);
      const { key, pin, level, finish } = await req.clone().json();
      if (!Number.isInteger(level) || level < 3 || level > 7)
        return reply({}, 400);
      const check = await auth(
        new Request(req.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, pin: pin ?? "", create: false }),
        }),
        bucket,
      );
      if (!check.ok) return check;
      if (finish != null) {
        if (
          !Number.isInteger(finish) ||
          finish < 2 ||
          finish > terms.open ||
          level !== Math.max(terms.open, Math.min(7, finish + 1))
        )
          return reply({}, 409);
        terms.completed = [...new Set([...terms.completed, finish])];
      }
      terms.open = level;
      let updated = await bucket.put("pwl-terms.json", JSON.stringify(terms), {
        onlyIf: current
          ? { etagMatches: current.etag }
          : { etagDoesNotMatch: "*" },
      });
      return updated ? reply(terms) : reply({}, 409);
    }
    if (file) {
      const k = "materials/" + file[1];
      if (req.method === "GET") {
        let row = await bucket.get(k);
        return row
          ? new Response(row.body, {
              headers: { ...headers, "Content-Type": "text/plain" },
            })
          : reply({}, 404);
      }
      if (req.method === "DELETE") {
        const records = await bucket.get("semester.json");
        if (records && (await records.json()).some((r) => r.hash === file[1]))
          return reply({}, 409);
        await bucket.delete(k);
        return reply({ ok: true });
      }
      if (req.method !== "PUT") return reply({}, 405);
      if (Number(req.headers.get("content-length")) > 28000000)
        return reply({}, 413);
      const payload = await req.text();
      if (
        !payload.length ||
        payload.length > 28000000 ||
        (await digest(payload)) !== file[1]
      )
        return reply({}, 400);
      if (!(await bucket.get(k)))
        await bucket.put(k, payload, { onlyIf: { etagDoesNotMatch: "*" } });
      return reply({ ok: true });
    }
    if (req.method == "GET") {
      let item = await bucket.get("semester.json");
      return new Response(item ? item.body : "[]", {
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "X-Version": item?.etag || "",
        },
      });
    }
    if (req.method != "PUT" || !req.headers.has("X-Version"))
      return reply({}, 403);
    let body = await req.text(),
      tag = req.headers.get("X-Version");
    if (body.length > 6000000 || !Array.isArray(JSON.parse(body)))
      return reply({}, 400);
    let item = await bucket.put("semester.json", body, {
      onlyIf: tag ? { etagMatches: tag } : { etagDoesNotMatch: "*" },
    });
    return item ? reply({}, 200, { "X-Version": item.etag }) : reply({}, 409);
  },
};

function storage(db) {
  const stmt = (s, ...args) =>
    args.length ? db.prepare(s).bind(...args) : db.prepare(s);
  return {
    async delete(k) {
      await stmt("DELETE FROM chunks WHERE k=?", k).run();
    },
    async get(k) {
      await stmt(
        "CREATE TABLE IF NOT EXISTS chunks (k TEXT, n INTEGER, v TEXT, body TEXT, PRIMARY KEY(k,n))",
      ).run();
      const { results } = await stmt(
        "SELECT body,v FROM chunks WHERE k=? ORDER BY n",
        k,
      ).all();
      if (!results.length) return null;
      const body = results.map((x) => x.body).join("");
      return { body, etag: results[0].v, json: async () => JSON.parse(body) };
    },
    async put(k, body, { onlyIf }) {
      const v = crypto.randomUUID(),
        parts = [];
      for (let i = 0; i < body.length;) {
        let end = Math.min(
          i + (k.startsWith("materials/") ? 950000 : 350000),
          body.length,
        );
        if (end < body.length && /[\uD800-\uDBFF]/.test(body[end - 1])) end--;
        parts.push(body.slice(i, end));
        i = end;
      }
      const ops = [
        onlyIf.etagMatches
          ? stmt(
              "UPDATE chunks SET v=?,body=? WHERE k=? AND n=0 AND v=?",
              v,
              parts[0],
              k,
              onlyIf.etagMatches,
            )
          : stmt(
              "INSERT OR IGNORE INTO chunks VALUES(?,0,?,?)",
              k,
              v,
              parts[0],
            ),
      ];
      ops.push(
        stmt(
          "DELETE FROM chunks WHERE k=? AND n>0 AND EXISTS(SELECT 1 FROM chunks WHERE k=? AND n=0 AND v=?)",
          k,
          k,
          v,
        ),
      );
      for (let n = 1; n < parts.length; n++)
        ops.push(
          stmt(
            "INSERT INTO chunks SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM chunks WHERE k=? AND n=0 AND v=?)",
            k,
            n,
            v,
            parts[n],
            k,
            v,
          ),
        );
      const r = await db.batch(ops);
      return r[0].meta.changes ? { etag: v } : null;
    },
  };
}
