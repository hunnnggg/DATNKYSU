// backend/controllers/prescription.controller.js
const pool = require("../db");

function safeStr(v) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function safeInt(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? null : n;
}

/**
 * POST /api/prescriptions
 * Tạo mới hoặc cập nhật theo prescription_code
 */
exports.createPrescription = async (req, res, next) => {
  try {
    const prescription_code = safeStr(req.body.prescription_code || req.body.code);
    const patient_code      = safeStr(req.body.patient_code);
    const prescription_date = req.body.prescription_date || req.body.date || null;
    const patient_name      = safeStr(req.body.patient_name);
    const patient_age       = safeInt(req.body.patient_age);
    const patient_phone     = safeStr(req.body.patient_phone);
    const doctor_name       = safeStr(req.body.doctor_name || req.body.doctor);
    const rx_notes          = safeStr(req.body.rx_notes);
    const pharmacy_name     = safeStr(req.body.pharmacy_name || req.body.pharmacy);
    const dispense_days     = safeInt(req.body.dispense_days);
    const pharm_notes       = safeStr(req.body.pharm_notes);

    const meds = Array.isArray(req.body.meds) ? req.body.meds : [];
    const items_json = JSON.stringify(
      meds.map(m => ({
        name: safeStr(m.name) || "",
        dosage: safeStr(m.dosage) || "",
        freq: safeStr(m.freq) || "",
        days: safeStr(m.days) || ""
      }))
    );

    if (!prescription_code) {
      return res.status(400).json({
        ok: false,
        message: "Thiếu mã đơn thuốc"
      });
    }

    if (!patient_code) {
      return res.status(400).json({
        ok: false,
        message: "Thiếu mã bệnh nhân"
      });
    }

    const [exists] = await pool.query(
      "SELECT id FROM prescriptions WHERE prescription_code = ? LIMIT 1",
      [prescription_code]
    );

    if (exists.length > 0) {
      const id = exists[0].id;

      await pool.query(
        `
        UPDATE prescriptions SET
          patient_code = ?,
          prescription_date = ?,
          patient_name = ?,
          patient_age = ?,
          patient_phone = ?,
          doctor_name = ?,
          rx_notes = ?,
          pharmacy_name = ?,
          dispense_days = ?,
          pharm_notes = ?,
          items_json = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
        [
          patient_code,
          prescription_date,
          patient_name,
          patient_age,
          patient_phone,
          doctor_name,
          rx_notes,
          pharmacy_name,
          dispense_days,
          pharm_notes,
          items_json,
          id
        ]
      );

      return res.json({
        ok: true,
        message: "Prescription updated",
        prescription_id: id
      });
    }

    const [result] = await pool.query(
      `
      INSERT INTO prescriptions (
        prescription_code,
        patient_code,
        prescription_date,
        patient_name,
        patient_age,
        patient_phone,
        doctor_name,
        rx_notes,
        pharmacy_name,
        dispense_days,
        pharm_notes,
        items_json
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        prescription_code,
        patient_code,
        prescription_date,
        patient_name,
        patient_age,
        patient_phone,
        doctor_name,
        rx_notes,
        pharmacy_name,
        dispense_days,
        pharm_notes,
        items_json
      ]
    );

    return res.status(201).json({
      ok: true,
      message: "Prescription created",
      prescription_id: result.insertId
    });
  } catch (err) {
    console.error("createPrescription error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};

/**
 * GET /api/prescriptions/lookup?id=... hoặc ?code=...
 */
exports.lookupPrescription = async (req, res, next) => {
  try {
    const id = req.query.id;
    const code = req.query.code;

    let rows = [];

    if (id) {
      [rows] = await pool.query(
        "SELECT * FROM prescriptions WHERE id = ? LIMIT 1",
        [id]
      );
    } else if (code) {
      [rows] = await pool.query(
        "SELECT * FROM prescriptions WHERE prescription_code = ? LIMIT 1",
        [code]
      );
    } else {
      return res.status(400).json({
        ok: false,
        message: "Provide id or code"
      });
    }

    if (!rows.length) {
      return res.status(404).json({
        ok: false,
        message: "Not found"
      });
    }

    const row = rows[0];
    let meds = [];
    try {
      meds = JSON.parse(row.items_json || "[]");
    } catch {
      meds = [];
    }

    return res.json({
      ok: true,
      prescription: {
        id: row.id,
        prescription_code: row.prescription_code,
        patient_code: row.patient_code,
        prescription_date: row.prescription_date,
        patient_name: row.patient_name,
        patient_age: row.patient_age,
        patient_phone: row.patient_phone,
        doctor_name: row.doctor_name,
        rx_notes: row.rx_notes,
        pharmacy_name: row.pharmacy_name,
        dispense_days: row.dispense_days,
        pharm_notes: row.pharm_notes,
        meds,
        created_at: row.created_at,
        updated_at: row.updated_at
      }
    });
  } catch (err) {
    console.error("lookupPrescription error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};