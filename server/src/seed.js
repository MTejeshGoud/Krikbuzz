import "dotenv/config";
import bcrypt from "bcrypt"; // Change to "bcryptjs" if that's what your package.json uses
import { pool } from "./config/database.js";

const seed = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Seed Users (1 Admin + 2 Regular Users)
    const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
    const userPasswordHash = await bcrypt.hash("User@123", 10);

    const usersToInsert = [
      {
        username: "admin",
        email: "admin@krikbuzz.live",
        password_hash: adminPasswordHash,
        role: "admin",
      },
      {
        username: "tejesh",
        email: "tejesh@krikbuzz.live",
        password_hash: userPasswordHash,
        role: "user",
      },
      {
        username: "rohit_fan",
        email: "rohit@krikbuzz.live",
        password_hash: userPasswordHash,
        role: "user",
      },
    ];

    const userIds = {};

    for (const u of usersToInsert) {
      const existing = await client.query(
        `
        SELECT id, username
        FROM users
        WHERE email = $1 OR username = $2
        LIMIT 1
        `,
        [u.email, u.username]
      );

      if (existing.rowCount > 0) {
        userIds[u.username] = existing.rows[0].id;
        continue;
      }

      const res = await client.query(
        `
        INSERT INTO users (username, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id, username
        `,
        [u.username, u.email, u.password_hash, u.role]
      );
      userIds[res.rows[0].username] = res.rows[0].id;
    }

    // 2. Seed Matches (skip if matches already exist)
    const existingMatches = await client.query(
      `SELECT id FROM matches ORDER BY id ASC LIMIT 2`
    );

    let match1Id;
    let match2Id;

    if (existingMatches.rowCount >= 2) {
      match1Id = existingMatches.rows[0].id;
      match2Id = existingMatches.rows[1].id;
    } else {
      const match1 = await client.query(
        `
        INSERT INTO matches (team_a, team_b, status)
        VALUES ($1, $2, $3)
        RETURNING id
        `,
        ["India", "Australia", "live"]
      );

      const match2 = await client.query(
        `
        INSERT INTO matches (team_a, team_b, status)
        VALUES ($1, $2, $3)
        RETURNING id
        `,
        ["England", "South Africa", "upcoming"]
      );

      match1Id = match1.rows[0].id;
      match2Id = match2.rows[0].id;
    }

    // 3. Seed Chat Messages (approved + rejected for Phase 11 testing)
    const existingChat = await client.query(
      `SELECT COUNT(*)::int AS count FROM chat_messages WHERE match_id = $1`,
      [match1Id]
    );

    if (existingChat.rows[0].count === 0) {
      await client.query(
        `
        INSERT INTO chat_messages (
          user_id,
          match_id,
          message,
          moderation_status,
          moderation_reason,
          moderated_at
        )
        VALUES
          ($1, $3, 'What a fantastic cover drive!', 'approved', 'Ordinary cricket discussion.', NOW()),
          ($2, $3, 'That bowling spell is building real pressure.', 'approved', 'Ordinary cricket discussion.', NOW()),
          ($2, $3, 'Sample rejected message for audit check.', 'rejected', 'Flagged by moderation seed data.', NOW())
        `,
        [userIds["tejesh"], userIds["rohit_fan"], match1Id]
      );
    }

    await client.query("COMMIT");

    console.log("Seed completed successfully!");
    console.log("Users:", userIds);
    console.log("Matches:", { match1Id, match2Id });
    console.log("Admin login: admin@krikbuzz.live / Admin@123");
    console.log("User login:  tejesh@krikbuzz.live / User@123");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

seed();