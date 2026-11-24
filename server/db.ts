import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  randomUUID,
  createHash,
} from "node:crypto";

export const uid = () => randomUUID();
export const timestamp = () => new Date().toISOString();
export const hash = (text: string) =>
  createHash("sha256").update(text).digest("hex");
let connection: DatabaseSync | undefined;
let connectionPath = "";

export function dataDir() {
  return path.resolve(process.env.RAKIT_DATA_DIR || "./data");
}
export function db() {
  const folder = dataDir();
  if (connection && connectionPath === folder) return connection;
  connection?.close();
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  connectionPath = folder;
  connection = new DatabaseSync(path.join(folder, "rakit.sqlite"));
  connection.exec(`
    PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,settings TEXT NOT NULL DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS providers(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,config TEXT NOT NULL,secret TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,kind TEXT NOT NULL,content TEXT NOT NULL,version INTEGER NOT NULL,source TEXT NOT NULL,created TEXT NOT NULL,UNIQUE(project_id,kind,version));
    CREATE TABLE IF NOT EXISTS tasks(project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,id TEXT NOT NULL,spec TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('todo','doing','done','failed')),note TEXT NOT NULL DEFAULT '',updated TEXT NOT NULL,PRIMARY KEY(project_id,id));
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_per_project ON tasks(project_id) WHERE status='doing';
    CREATE TABLE IF NOT EXISTS task_events(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,task_id TEXT NOT NULL,action TEXT NOT NULL,note TEXT NOT NULL,created TEXT NOT NULL,FOREIGN KEY(project_id,task_id) REFERENCES tasks(project_id,id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,role TEXT NOT NULL,content TEXT NOT NULL,provider TEXT NOT NULL,created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS refs(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS usage(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,data TEXT NOT NULL);
  `);
  if (
    !(
      connection.prepare("PRAGMA table_info(documents)").all() as {
        name: string;
      }[]
    ).some((c) => c.name === "prototype")
  )
    connection.exec(
      "ALTER TABLE documents ADD COLUMN prototype TEXT NOT NULL DEFAULT ''",
    );
  return connection;
}
export function transaction<T>(fn: () => T): T {
  const c = db();
  c.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    c.exec("COMMIT");
    return result;
  } catch (error) {
    c.exec("ROLLBACK");
    throw error;
  }
}
function master() {
  if (process.env.RAKIT_MASTER_KEY) {
    if (!/^[0-9a-f]{64}$/i.test(process.env.RAKIT_MASTER_KEY))
      throw new Error("RAKIT_MASTER_KEY must be 64 hex characters.");
    return Buffer.from(process.env.RAKIT_MASTER_KEY, "hex");
  }
  mkdirSync(dataDir(), { recursive: true, mode: 0o700 });
  const file = path.join(dataDir(), "master.key");
  if (!existsSync(file)) {
    try {
      writeFileSync(file, randomBytes(32), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (!existsSync(file)) throw error;
    }
  }
  const key = readFileSync(file);
  if (key.length !== 32) throw new Error("Invalid encryption key file.");
  return key;
}
export function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", master(), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
export function unseal(text: string) {
  if (!text) return "";
  const raw = Buffer.from(text, "base64");
  const cipher = createDecipheriv("aes-256-gcm", master(), raw.subarray(0, 12));
  cipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([
    cipher.update(raw.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
}
export function closeDb() {
  connection?.close();
  connection = undefined;
}
