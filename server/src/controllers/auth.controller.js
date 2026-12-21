
import {
  registerUser,
  loginUser,
} from "../services/auth.service.js";

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const signup = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        error: "Username, email and password are required",
      });
    }

    if (username.trim().length < 3 ||
        username.trim().length > 30) {
      return res.status(400).json({
        error: "Username must contain 3 to 30 characters",
      });
    }

    if (!isValidEmail(email.trim())) {
      return res.status(400).json({
        error: "Please provide a valid email address",
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        error: "Password must contain 8 to 72 characters",
      });
    }

    const result = await registerUser({
      username,
      email,
      password,
    });

    return res.status(201).json({
      message: "Account created successfully",
      ...result,
    });

  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "Username or email already exists",
      });
    }

    console.error("Signup error:", error);

    return res.status(500).json({
      error: "Unable to create account",
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Email and password are required",
      });
    }

    const result = await loginUser({ email, password });

    if (!result) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    return res.status(200).json({
      message: "Login successful",
      ...result,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      error: "Unable to login",
    });
  }
};
