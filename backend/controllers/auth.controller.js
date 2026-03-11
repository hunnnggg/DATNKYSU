// backend/controllers/auth.controller.js
const pool = require("../db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1h";

if (!JWT_SECRET) {
  console.error("JWT_SECRET is not set in environment!");
}

exports.register = async (req, res, next) => {
  try {
    const { full_name, email, password, role = "patient" } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ ok: false, message: "full_name, email and password are required" });
    }
    // normalize email
    const emailNorm = String(email).trim().toLowerCase();

    // check existing
    const [[exists]] = await pool.query("SELECT id FROM users WHERE email = ? LIMIT 1", [emailNorm]);
    if (exists) return res.status(409).json({ ok: false, message: "Email already registered" });

    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())`,
      [full_name, emailNorm, hash, role]
    );

    const userId = result.insertId;
    const [[user]] = await pool.query("SELECT id, full_name, email, role, created_at FROM users WHERE id = ? LIMIT 1", [userId]);

    res.status(201).json({ ok: true, user });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ ok: false, message: "email and password are required" });

    const emailNorm = String(email).trim().toLowerCase();
    const [[userRow]] = await pool.query("SELECT id, full_name, email, password_hash, role FROM users WHERE email = ? LIMIT 1", [emailNorm]);
    if (!userRow) return res.status(401).json({ ok: false, message: "Invalid credentials" });

    const match = await bcrypt.compare(password, userRow.password_hash);
    if (!match) return res.status(401).json({ ok: false, message: "Invalid credentials" });

    // create token payload (don't include password_hash)
    const payload = { id: userRow.id, role: userRow.role, email: userRow.email };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    const user = { id: userRow.id, full_name: userRow.full_name, email: userRow.email, role: userRow.role };

    res.json({ ok: true, token, user });
  } catch (err) {
    next(err);
  }
};

// optional: get current user from token
exports.me = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ ok: false, message: "Not authenticated" });
    const [[user]] = await pool.query("SELECT id, full_name, email, role FROM users WHERE id = ? LIMIT 1", [userId]);
    if (!user) return res.status(404).json({ ok: false, message: "User not found" });
    res.json({ ok: true, user });
  } catch (err) {
    next(err);
  }
};