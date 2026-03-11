// backend/controllers/lookup.controller.js
const pool = require("../db");

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function tryParseJson(text) {
  try {
    return JSON.parse(text || "[]");
  } catch {
    return [];
  }
}

// POST /api/lookup/patient
exports.lookupPatientInfo = async (req, res) => {
  try {
    const code = String(req.body.code || "").trim();
    const phone = String(req.body.phone || "").trim();

    if (!code || !phone) {
      return res.status(400).json({
        ok: false,
        message: "Thiếu mã hồ sơ/mã bệnh nhân hoặc số điện thoại"
      });
    }

    const phoneDigits = normalizePhone(phone);

    // Tìm hồ sơ khám theo patient_code hoặc visit_code + phone
    const [visitRows] = await pool.query(
      `
      SELECT *
      FROM visits
      WHERE (patient_code = ? OR visit_code = ?)
        AND REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '.', ''), '-', ''), '+', '') = ?
      ORDER BY visit_date DESC, id DESC
      LIMIT 1
      `,
      [code, code, phoneDigits]
    );

    if (!visitRows.length) {
      return res.status(404).json({
        ok: false,
        message: "Không tìm thấy hồ sơ phù hợp"
      });
    }

    const visit = visitRows[0];

    // Tìm tất cả đơn thuốc theo patient_code + phone
    const [prescriptionRows] = await pool.query(
      `
      SELECT *
      FROM prescriptions
      WHERE patient_code = ?
        AND REPLACE(REPLACE(REPLACE(REPLACE(patient_phone, ' ', ''), '.', ''), '-', ''), '+', '') = ?
      ORDER BY prescription_date DESC, id DESC
      `,
      [visit.patient_code, phoneDigits]
    );

    const prescriptions = prescriptionRows.map((row) => ({
      id: row.id,
      prescription_code: row.prescription_code,
      prescription_date: row.prescription_date,
      patient_name: row.patient_name,
      patient_age: row.patient_age,
      patient_phone: row.patient_phone,
      doctor_name: row.doctor_name,
      rx_notes: row.rx_notes,
      pharmacy_name: row.pharmacy_name,
      dispense_days: row.dispense_days,
      pharm_notes: row.pharm_notes,
      items: tryParseJson(row.items_json),
      created_at: row.created_at,
      updated_at: row.updated_at
    }));

    return res.json({
      ok: true,
      patient: {
        patient_code: visit.patient_code,
        full_name: visit.full_name,
        phone: visit.phone,
        age: visit.age,
        gender: visit.gender
      },
      visit: {
        id: visit.id,
        visit_code: visit.visit_code,
        visit_date: visit.visit_date,
        full_name: visit.full_name,
        age: visit.age,
        gender: visit.gender,
        department: visit.department,
        phone: visit.phone,
        doctor: visit.doctor,
        assessment: visit.assessment,
        triage: visit.triage,
        refer_to: visit.refer_to,
        plan: visit.plan,
        advice: visit.advice,
        note: visit.note,
        created_at: visit.created_at,
        updated_at: visit.updated_at
      },
      prescriptions
    });
  } catch (err) {
    console.error("lookupPatientInfo error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};