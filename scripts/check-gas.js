const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const roots = ["main.js", "classes", "tasks"];
const files = [];

function collect(filePath) {
  const stat = fs.statSync(filePath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(filePath)) {
      collect(path.join(filePath, entry));
    }
  } else if (filePath.endsWith(".js")) {
    files.push(filePath);
  }
}

for (const root of roots) collect(root);

const manifest = JSON.parse(fs.readFileSync("appsscript.json", "utf8"));
if (manifest.runtimeVersion !== "V8") {
  throw new Error("Expected appsscript.json to use the V8 runtime");
}

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}

console.log(`Checked manifest and ${files.length} Apps Script JavaScript files.`);
