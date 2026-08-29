const { Pool } = require("pg");

// pg parses `sslmode` out of the connection string itself (via
// pg-connection-string), so DATABASE_URL controls SSL on its own:
// Neon's URL includes sslmode=require, a local Postgres URL doesn't.
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : new Pool({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });

module.exports = pool;