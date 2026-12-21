
import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

// Ensure the database URL is configured.
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing in the server .env file");
}

// Create a PostgreSQL connection pool.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  // Maximum connections maintained by this backend instance.
  max: 20,

  // Close idle connections after 30 seconds.
  idleTimeoutMillis: 30000,

  // Wait up to 5 seconds to establish a connection.
  connectionTimeoutMillis: 5000,
});

// Handle unexpected errors on idle connections.
pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL error:", error);
});

// Verify database connectivity during server startup.
export const connectDatabase = async () => {
  try {
    const result = await pool.query(`
      SELECT
        NOW() AS current_time,
        current_database() AS database
    `);

    console.log("PostgreSQL connected successfully");
    console.log("Database:", result.rows[0].database);
    console.log("Server time:", result.rows[0].current_time);

  } catch (error) {
    console.error("PostgreSQL connection failed:", error.message);
    throw error;
  }
};

// Close all database connections gracefully.
export const closeDatabase = async () => {
  try {
    await pool.end();
    console.log("PostgreSQL connection pool closed");
  } catch (error) {
    console.error("Error closing PostgreSQL:", error.message);
  }
};
