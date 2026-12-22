
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";

test("GET /api/health returns healthy status", async () => {
  const response = await request(app)
    .get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
});

test("Signup rejects invalid input", async () => {
  const response = await request(app)
    .post("/api/auth/signup")
    .send({
      username: "x",
      email: "invalid-email",
      password: "123",
    });

  assert.equal(response.status, 400);
});

test("Login rejects missing credentials", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({});

  assert.equal(response.status, 400);
});

test("Ask Match rejects invalid match ID", async () => {
  const response = await request(app)
    .post("/api/matches/invalid/ask")
    .send({
      question: "What is the current score?",
    });

  assert.equal(response.status, 400);
});

test("Ask Match rejects an empty question", async () => {
  const response = await request(app)
    .post("/api/matches/1/ask")
    .send({
      question: "",
    });

  assert.equal(response.status, 400);
});

test("Match API rejects invalid pagination", async () => {
  const response = await request(app)
    .get("/api/matches?limit=invalid");

  assert.equal(response.status, 400);
});
