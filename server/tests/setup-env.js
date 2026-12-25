// Gives the test process harmless defaults so modules that read the
// environment at import time can load without a real .env file.
process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/krikbuzz_test";
process.env.REDIS_URL ||= "redis://localhost:6379";
process.env.JWT_SECRET ||= "test-secret-not-for-production";
process.env.JWT_EXPIRES_IN ||= "1d";
process.env.NODE_ENV ||= "test";
process.env.GEMINI_API_KEY ||= "test-key-not-real";
process.env.GEMINI_MODEL ||= "gemini-2.5-flash";
process.env.CLIENT_URL ||= "http://localhost:5173";
