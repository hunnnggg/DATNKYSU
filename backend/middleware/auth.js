// backend/middleware/auth.js
const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  try {
    const header = req.headers.authorization || req.headers.Authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({ ok: false, message: "No token provided" });
    }
    const token = header.split(" ")[1].trim();
    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(500).json({ ok: false, message: "Server configuration error" });

    const payload = jwt.verify(token, secret); // throws if invalid/expired
    // payload contains id, role, email
    req.user = payload;
    next();
  } catch (err) {
    // distinguish expired vs invalid
    if (err && err.name === "TokenExpiredError") {
      return res.status(401).json({ ok: false, message: "Token expired" });
    }
    return res.status(401).json({ ok: false, message: "Invalid or expired token" });
  }
};