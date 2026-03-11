// backend/controllers/patient.controller.js
const pool = require("../db");

/**
 * 1️⃣ CREATE PATIENT
 */
exports.createPatient = async (req, res) => {
  try {
    const { full_name, dob, gender, phone, address } = req.body;

    if (!full_name) {
      return res.status(400).json({ ok: false, message: "Full name is required" });
    }

    const [result] = await pool.query(
      `INSERT INTO patients (full_name, dob, gender, phone, address)
       VALUES (?, ?, ?, ?, ?)`,
      [full_name, dob || null, gender || null, phone || null, address || null]
    );

    return res.json({
      ok: true,
      message: "Patient created successfully",
      patient_id: result.insertId,
    });
  } catch (err) {
    console.error("createPatient error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
};

/**
 * 2️⃣ GET ALL PATIENTS
 */
exports.getAllPatients = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM patients ORDER BY created_at DESC`
    );

    return res.json({ ok: true, data: rows });
  } catch (err) {
    console.error("getAllPatients error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
};

/**
 * 3️⃣ GET PATIENT BY ID
 */
exports.getPatientById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT * FROM patients WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: "Patient not found" });
    }

    return res.json({ ok: true, data: rows[0] });
  } catch (err) {
    console.error("getPatientById error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
};

/**
 * 4️⃣ UPDATE PATIENT
 */
exports.updatePatient = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, dob, gender, phone, address } = req.body;

    const [result] = await pool.query(
      `UPDATE patients
       SET full_name = ?, dob = ?, gender = ?, phone = ?, address = ?
       WHERE id = ?`,
      [full_name, dob, gender, phone, address, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Patient not found" });
    }

    return res.json({ ok: true, message: "Patient updated successfully" });
  } catch (err) {
    console.error("updatePatient error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
};

/**
 * 5️⃣ DELETE PATIENT
 */
exports.deletePatient = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(
      `DELETE FROM patients WHERE id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Patient not found" });
    }

    return res.json({ ok: true, message: "Patient deleted successfully" });
  } catch (err) {
    console.error("deletePatient error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
};