import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// Build a fresh, migrated SQLite file for the test run.
export default function setup() {
  const env = { ...process.env, DATABASE_URL: "file:./test.db" };
  for (const f of ["test.db", "test.db-journal"]) rmSync(`prisma/${f}`, { force: true });
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  return () => rmSync("prisma/test.db", { force: true });
}
