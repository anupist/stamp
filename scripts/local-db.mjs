import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dataDir = path.join(root, ".pgdata");

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 5433,
  persistent: true,
  autoRehydrateSymlinks: true,
  // Windows initdb defaults to the active code page (WIN1252), which cannot
  // store Bengali text or the taka sign. Force a UTF-8 cluster.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (message) => {
    if (process.env.PG_VERBOSE === "1") console.log(message);
  },
  onError: (message) => console.error(message),
});

const initialised = existsSync(path.join(dataDir, "PG_VERSION"));

if (!initialised) {
  console.log("Initialising embedded PostgreSQL cluster in", dataDir);
  await pg.initialise();
}

await pg.start();
console.log("PostgreSQL listening on localhost:5433");

for (const database of ["stamp_dev", "stamp_test"]) {
  try {
    await pg.createDatabase(database);
    console.log("Created database", database);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/already exists/i.test(message)) {
      console.log("Database already exists:", database);
    } else {
      throw error;
    }
  }
}

console.log("Embedded PostgreSQL ready. Press Ctrl+C to stop.");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log("Stopping embedded PostgreSQL...");
  try {
    await pg.stop();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Keep the Node process (and the database) alive.
setInterval(() => {}, 1 << 30);
