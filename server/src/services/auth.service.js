
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../config/database.js";

const SALT_ROUNDS = 12;

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {
      sub: String(user.id),
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      issuer: "krikbuzz-live",
      audience: "krikbuzz-live-client",
    }
  );
};

const sanitizeUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  role: user.role,
  created_at: user.created_at,
});

export const registerUser = async ({
  username,
  email,
  password,
}) => {
  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  const query = `
    INSERT INTO users (username, email, password_hash)
    VALUES ($1, $2, $3)
    RETURNING id, username, email, role, created_at
  `;

  const result = await pool.query(query, [
    normalizedUsername,
    normalizedEmail,
    passwordHash,
  ]);

  const user = result.rows[0];

  return {
    user: sanitizeUser(user),
    token: generateToken(user),
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const query = `
    SELECT id, username, email, password_hash, role, created_at
    FROM users
    WHERE email = $1
  `;

  const result = await pool.query(query, [normalizedEmail]);

  if (result.rows.length === 0) {
    return null;
  }

  const user = result.rows[0];

  const passwordMatches = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!passwordMatches) {
    return null;
  }

  return {
    user: sanitizeUser(user),
    token: generateToken(user),
  };
};

export const findUserById = async (userId) => {
  const result = await pool.query(
    `SELECT id, username, email, role, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  return result.rows[0] || null;
};
