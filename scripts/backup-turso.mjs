import { createClient } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error("Thiếu TURSO_DATABASE_URL");
  process.exit(1);
}

const client = createClient({ url, authToken });
const outDir = path.join(process.cwd(), "backups");
fs.mkdirSync(outDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");

// 1. Schema
const schemaRes = await client.execute(`
  SELECT type, name, sql
  FROM sqlite_master
  WHERE sql IS NOT NULL
    AND name NOT LIKE 'sqlite_%'
  ORDER BY type DESC, name ASC
`);

const schemaSql = schemaRes.rows
  .map((r) => `-- ${r.type}: ${r.name}\n${r.sql};\n`)
  .join("\n");

fs.writeFileSync(path.join(outDir, `schema-${stamp}.sql`), schemaSql, "utf8");

// 2. Data (JSON an toàn cho ký tự tiếng Việt / xuống dòng)
const tables = schemaRes.rows
  .filter((r) => r.type === "table")
  .map((r) => String(r.name));

const dump = {};
for (const table of tables) {
  const res = await client.execute(`SELECT * FROM "${table}"`);
  dump[table] = res.rows;
}

fs.writeFileSync(
  path.join(outDir, `data-${stamp}.json`),
  JSON.stringify(dump, null, 2),
  "utf8"
);

console.log(`Xong! Đã lưu ${tables.length} bảng vào thư mục backups/`);