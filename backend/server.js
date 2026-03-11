// backend/server.js
require("dotenv").config();

const express = require("express");
const cors = require("cors");

// ===== INIT APP =====
const app = express();

// ===== GLOBAL MIDDLEWARE =====
const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500"
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Not allowed by CORS: " + origin), false);
  },
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== HEALTH CHECK =====
app.get("/", (req, res) => {
  res.json({ message: "API OK" });
});

// ===== REQUIRE ROUTES =====
const adminRoutes = require("./routes/admin.routes");
const appointmentRoutes = require("./routes/appointments.routes");
const visitRoutes = require("./routes/visits.routes");
const prescriptionRoutes = require("./routes/prescriptions.routes");
const authRoutes = require("./routes/auth.routes");
const patientRoutes = require("./routes/patients.routes");
const recordsRoutes = require("./routes/records.routes");
const lookupRoutes = require("./routes/lookup.routes");

console.log("adminRoutes:", typeof adminRoutes);
console.log("appointmentRoutes:", typeof appointmentRoutes);
console.log("visitRoutes:", typeof visitRoutes);
console.log("prescriptionRoutes:", typeof prescriptionRoutes);
console.log("authRoutes:", typeof authRoutes);
console.log("patientRoutes:", typeof patientRoutes);
console.log("recordsRoutes:", typeof recordsRoutes);
console.log("lookupRoutes:", typeof lookupRoutes);

// ===== ROUTES =====
app.use("/api/admin", adminRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/records", recordsRoutes);
app.use("/api/lookup", lookupRoutes);

// ===== TEST DB CONNECTION =====
const pool = require("./db");

(async () => {
  try {
    const [rows] = await pool.query(
      "SELECT DATABASE() as db, @@hostname as host, @@port as port"
    );
    console.log("CONNECTED DB:", rows);
  } catch (err) {
    console.error("❌ DB CONNECT FAIL:", err.message);
  }
})();

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// ===== GLOBAL ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error("❌ GLOBAL ERROR:", err);
  res.status(500).json({
    message: "Internal Server Error",
    error: process.env.NODE_ENV === "development" ? err.message : undefined
  });
});

// ===== START SERVER =====
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});