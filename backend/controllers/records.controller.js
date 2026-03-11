// backend/controllers/records.controller.js
const pool = require("../db");

function safeStr(v) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/**
 * POST /api/records
 * Tạo mới hoặc cập nhật theo visit_code
 */
exports.saveRecord = async (req, res) => {
  try {
    const patient_code = safeStr(req.body.patient_code || req.body.code_bn);
    const visit_code   = safeStr(req.body.visit_code || req.body.code_visit);

    const visit_date   = req.body.visit_date || req.body.visitDate || null;
    const full_name    = safeStr(req.body.full_name || req.body.patient_name || req.body.fullName);
    const age          = req.body.age !== undefined && req.body.age !== null && req.body.age !== ""
      ? parseInt(req.body.age, 10)
      : null;
    const gender       = safeStr(req.body.gender);
    const department   = safeStr(req.body.department || req.body.khoa);
    const phone        = safeStr(req.body.phone || req.body.phone_number);
    const doctor       = safeStr(req.body.doctor || req.body.doctor_name);
    const assessment   = safeStr(req.body.assessment || req.body.diagnosis);
    const triage       = safeStr(req.body.triage);
    const refer_to     = safeStr(req.body.refer_to);
    const plan         = safeStr(req.body.plan);
    const advice       = safeStr(req.body.advice);
    const note         = safeStr(req.body.notes || req.body.note);

    if (!patient_code || !visit_code) {
      return res.status(400).json({
        ok: false,
        message: "Thiếu patient_code hoặc visit_code"
      });
    }

    const [exists] = await pool.query(
      "SELECT id FROM visits WHERE visit_code = ? LIMIT 1",
      [visit_code]
    );

    if (exists.length > 0) {
      const id = exists[0].id;

      await pool.query(
        `
        UPDATE visits SET
          patient_code = ?,
          visit_code = ?,
          visit_date = ?,
          full_name = ?,
          age = ?,
          gender = ?,
          department = ?,
          phone = ?,
          doctor = ?,
          assessment = ?,
          triage = ?,
          refer_to = ?,
          plan = ?,
          advice = ?,
          note = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
        [
          patient_code,
          visit_code,
          visit_date,
          full_name,
          age,
          gender,
          department,
          phone,
          doctor,
          assessment,
          triage,
          refer_to,
          plan,
          advice,
          note,
          id
        ]
      );

      return res.json({
        ok: true,
        message: "Record updated",
        visit_id: id
      });
    }

    const [result] = await pool.query(
      `
      INSERT INTO visits (
        patient_code,
        visit_code,
        visit_date,
        full_name,
        age,
        gender,
        department,
        phone,
        doctor,
        assessment,
        triage,
        refer_to,
        plan,
        advice,
        note
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        patient_code,
        visit_code,
        visit_date,
        full_name,
        age,
        gender,
        department,
        phone,
        doctor,
        assessment,
        triage,
        refer_to,
        plan,
        advice,
        note
      ]
    );

    return res.json({
      ok: true,
      message: "Record created",
      visit_id: result.insertId
    });
  } catch (err) {
    console.error("saveRecord error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};

/**
 * PUT /api/records/:id
 * Cập nhật theo id
 */
exports.updateRecord = async (req, res) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res.status(400).json({ ok: false, message: "Missing id" });
    }

    const patient_code = safeStr(req.body.patient_code || req.body.code_bn);
    const visit_code   = safeStr(req.body.visit_code || req.body.code_visit);
    const visit_date   = req.body.visit_date || req.body.visitDate || null;
    const full_name    = safeStr(req.body.full_name || req.body.patient_name || req.body.fullName);
    const age          = req.body.age !== undefined && req.body.age !== null && req.body.age !== ""
      ? parseInt(req.body.age, 10)
      : null;
    const gender       = safeStr(req.body.gender);
    const department   = safeStr(req.body.department || req.body.khoa);
    const phone        = safeStr(req.body.phone || req.body.phone_number);
    const doctor       = safeStr(req.body.doctor || req.body.doctor_name);
    const assessment   = safeStr(req.body.assessment || req.body.diagnosis);
    const triage       = safeStr(req.body.triage);
    const refer_to     = safeStr(req.body.refer_to);
    const plan         = safeStr(req.body.plan);
    const advice       = safeStr(req.body.advice);
    const note         = safeStr(req.body.notes || req.body.note);

    const [rows] = await pool.query(
      "SELECT id FROM visits WHERE id = ? LIMIT 1",
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ ok: false, message: "Record not found" });
    }

    await pool.query(
      `
      UPDATE visits SET
        patient_code = ?,
        visit_code = ?,
        visit_date = ?,
        full_name = ?,
        age = ?,
        gender = ?,
        department = ?,
        phone = ?,
        doctor = ?,
        assessment = ?,
        triage = ?,
        refer_to = ?,
        plan = ?,
        advice = ?,
        note = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
      `,
      [
        patient_code,
        visit_code,
        visit_date,
        full_name,
        age,
        gender,
        department,
        phone,
        doctor,
        assessment,
        triage,
        refer_to,
        plan,
        advice,
        note,
        id
      ]
    );

    return res.json({
      ok: true,
      message: "Record updated",
      visit_id: id
    });
  } catch (err) {
    console.error("updateRecord error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};

/**
 * GET /api/records/:id
 * Lấy theo id hoặc visit_code
 */
exports.getRecord = async (req, res) => {
  try {
    const id = req.params.id;

    if (/^\d+$/.test(String(id))) {
      const [rows] = await pool.query(
        "SELECT * FROM visits WHERE id = ? LIMIT 1",
        [id]
      );
      if (rows.length) return res.json(rows[0]);
    }

    const [rows2] = await pool.query(
      "SELECT * FROM visits WHERE visit_code = ? LIMIT 1",
      [id]
    );

    if (rows2.length) return res.json(rows2[0]);

    return res.status(404).json({
      ok: false,
      message: "Record not found"
    });
  } catch (err) {
    console.error("getRecord error:", err);
    return res.status(500).json({
      ok: false,
      message: "Server error",
      detail: err.message
    });
  }
};  