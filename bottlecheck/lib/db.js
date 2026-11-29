import pg from "pg";

// One shared pool. Serverless instances can run many at once, and a pool per request would open too many
// connections. Storing it on globalThis lets warm instances reuse it.
const g = globalThis;
export const pool =
  g.__bottlecheckPool ??
  (g.__bottlecheckPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    // Small on purpose: Neon's free plan has a low connection limit, and each function needs one or two.
    max: 3,
  }));
