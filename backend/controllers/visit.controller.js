// backend/controllers/visit.controller.js
const pool = require("../db");

exports.createVisit = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { appointment_id, diagnosis, note } = req.body;
    if (!appointment_id) return res.status(400).json({ ok:false, message: "Missing appointment_id" });

    // check appointment exists
    const [[apt]] = await conn.query("SELECT * FROM appointments WHERE id = ? LIMIT 1", [appointment_id]);
    if (!apt) {
      conn.release();
      return res.status(400).json({ ok:false, message: "Appointment not found" });
    }

    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO visits (appointment_id, patient_id, diagnosis, note, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [appointment_id, apt.patient_id, diagnosis || null, note || null]
    );

    // mark appointment completed
    await conn.query(`UPDATE appointments SET status = 'completed' WHERE id = ?`, [appointment_id]);

    await conn.commit();
    conn.release();

    return res.json({ ok:true, visit_id: result.insertId });
  } catch (err) {
    await conn.rollback().catch(() => {});
    conn.release();
    next(err);
  }
};

/**
 * lookupVisit: support GET /api/visits/:id OR /api/visits?appointment_id=...
 */
exports.lookupVisit = async (req, res, next) => {
  try {
    const id = req.params.id;
    const appointment_id = req.query.appointment_id;
    if (id) {
      const [rows] = await pool.query("SELECT * FROM visits WHERE id = ? LIMIT 1", [id]);
      if (!rows.length) return res.status(404).json({ ok:false, message: "Not found" });
      return res.json({ ok:true, visit: rows[0] });
    }
    if (appointment_id) {
      const [rows] = await pool.query("SELECT * FROM visits WHERE appointment_id = ? ORDER BY created_at DESC LIMIT 1", [appointment_id]);
      if (!rows.length) return res.status(404).json({ ok:false, message: "Not found" });
      return res.json({ ok:true, visit: rows[0] });
    }
    return res.status(400).json({ ok:false, message: "Provide id or appointment_id" });
  } catch (err) {
    next(err);
  }
};