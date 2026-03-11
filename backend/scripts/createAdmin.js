// backend/scripts/createAdmin.js
require("dotenv").config();
const pool = require("../db"); // <- sửa ở đây: ../db (vì file db.js nằm ở backend/)
const bcrypt = require("bcryptjs");

async function run() {
  try {
    const password = "Admin123!"; // đổi nếu muốn
    const hash = await bcrypt.hash(password, 10);
    const [res] = await pool.query(
      "INSERT INTO users (email, password_hash, role, name) VALUES (?, ?, 'admin', ?)",
      ["admin@example.com", hash, "Admin"]
    );
    console.log("Inserted id:", res.insertId);
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
run();