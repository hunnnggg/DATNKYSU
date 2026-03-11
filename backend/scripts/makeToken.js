// scripts/makeToken.js
require("dotenv").config();
const jwt = require("jsonwebtoken");

const payload = {
  id: 1,
  email: "admin@example.com",
  role: "admin"
};

const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
console.log(token);