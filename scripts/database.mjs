import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { Client } from "pg";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) loadEnvFile(file);
}

const mode = process.argv[2];
if (mode !== "migrate" && mode !== "cleanup") throw new Error("Choose migrate or cleanup");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  if (mode === "cleanup") {
    const result = await client.query(`
      WITH sessions AS (DELETE FROM demo_sessions WHERE expires_at <= now() RETURNING 1),
           builds AS (DELETE FROM saved_builds WHERE expires_at <= now() RETURNING 1)
      SELECT (SELECT count(*) FROM sessions) AS sessions, (SELECT count(*) FROM builds) AS builds
    `);
    const { sessions, builds } = result.rows[0];
    console.log("Removed expired rows: " + sessions + " sessions, " + builds + " builds");
  } else {
    const migrations = new URL("../db/migrations/", import.meta.url);
    const filenames = (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort();
    await client.query("BEGIN");
    try {
      await client.query("SELECT pg_advisory_xact_lock(44901602)");
      await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)");
      for (const name of filenames) {
        const applied = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]);
        if (applied.rowCount) continue;
        await client.query(await readFile(new URL(name, migrations), "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        console.log("Applied " + name);
      }
      await client.query("COMMIT");
      console.log("Database migrations are current.");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  await client.end();
}
