/**
 * npm run dev:test — the site and its APIs on http://localhost:3001 with a
 * separate database on this computer, so testing never touches live members.
 * Emails and phone alerts are off. It can run at the same time as "npm run dev".
 *
 * Data is kept in .testdb/ (git-ignored). Needs MongoDB installed; set MONGOD
 * if mongod isn't in the default Windows folder or on PATH.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { connect } from "node:net";
import path from "node:path";

const DB_PORT = 27018;   // not 27017, so it can't mix with another local MongoDB
const WEB_PORT = 3001;
const dataDir = path.resolve(".testdb");

function findMongod() {
  if (process.env.MONGOD) return process.env.MONGOD;
  const root = "C:/Program Files/MongoDB/Server";
  const found = existsSync(root)
    ? readdirSync(root).map((v) => `${root}/${v}/bin/mongod.exe`).filter(existsSync)
    : [];
  return found.at(-1) ?? "mongod";
}
const isOpen = (port) => new Promise((resolve) => {
  const s = connect(port, "127.0.0.1");
  s.once("connect", () => { s.destroy(); resolve(true); });
  s.once("error", () => resolve(false));
});
function fail(message) { console.error(message); process.exit(1); }

if (await isOpen(DB_PORT)) fail(`Port ${DB_PORT} is in use — is dev:test already running?`);
if (await isOpen(WEB_PORT)) fail(`Port ${WEB_PORT} is in use.`);

mkdirSync(dataDir, { recursive: true });
const db = spawn(findMongod(), ["--dbpath", dataDir, "--port", String(DB_PORT), "--bind_ip", "127.0.0.1", "--quiet"], { stdio: "ignore" });
db.on("error", (e) => fail(`Could not start MongoDB: ${e.message}`));
let dbExited = false;
db.on("exit", () => { dbExited = true; });
for (let i = 0; !(await isOpen(DB_PORT)); i++) {
  if (dbExited || i > 60) { db.kill(); fail("The test database did not start."); }
  await new Promise((r) => setTimeout(r, 500));
}
console.log(`Test database ready (${dataDir})`);

// Values set here win over .env.local
const web = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(WEB_PORT)], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: `mongodb://127.0.0.1:${DB_PORT}/matrimony`,
    NEXTAUTH_URL: `http://localhost:${WEB_PORT}`,
    NEXT_DIST_DIR: ".next-test",
    SMTP_USER: "",
    SMTP_PASS: "",
    EXPO_PUSH_URL: "http://127.0.0.1:3004",   // test:mobile listens here; no real alerts
  },
});
const stop = () => { web.kill(); db.kill(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
web.on("exit", (code) => { db.kill(); process.exit(code ?? 0); });
