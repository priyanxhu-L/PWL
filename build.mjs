import fs from "node:fs";
let assets = {};
for (let f of fs.readdirSync("dist")) {
  if (f == "server" || f.startsWith(".")) continue;
  if (fs.statSync("dist/" + f).isFile())
    assets["/" + f] = fs.readFileSync("dist/" + f, "utf8");
}
fs.mkdirSync("dist/server", { recursive: true });
fs.writeFileSync(
  "dist/server/index.js",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    fs.readFileSync("worker.mjs"),
);
