// backend/controllers/appointment.controller.js
const pool = require("../db");

function normalizeDateTime(input) {
  if (!input) return null;

  const s = String(input).trim();
  if (!s) return null;

  // Hỗ trợ ISO có Z hoặc milliseconds
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const dd = String(parsed.getDate()).padStart(2, "0");
    const hh = String(parsed.getHours()).padStart(2, "0");
    const mi = String(parsed.getMinutes()).padStart(2, "0");
    const ss = String(parsed.getSeconds()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  }

  const normalized = s.replace("T", " ");

  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return `${normalized} 00:00:00`;
  }

  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}$/.test(normalized)) {
    return `${normalized}:00`;
  }

  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(normalized)) {
    return normalized;
  }

  return null;
}

function normalizeStatus(status) {
  if (!status) return "pending";
  const s = String(status).trim().toLowerCase();

  if (s === "confirmed") return "approved";
  if (["pending", "approved", "cancelled", "completed"].includes(s)) return s;

  return null;
}

async function resolvePatientId({ patient_id, patient_name, full_name, phone }) {
  if (patient_id) {
    const [[patient]] = await pool.query(
      "SELECT id FROM patients WHERE id = ? LIMIT 1",
      [patient_id]
    );
    if (!patient) {
      throw new Error("Patient not found");
    }
    return patient.id;
  }

  const name = (patient_name || full_name || "").trim();
  const phoneVal = (phone || "").trim();

  if (!name || !phoneVal) {
    throw new Error("Missing patient information");
  }

  // Ưu tiên tìm theo phone
  const [[existing]] = await pool.query(
    "SELECT id FROM patients WHERE phone = ? LIMIT 1",
    [phoneVal]
  );
  if (existing) return existing.id;

  const [result] = await pool.query(
    `INSERT INTO patients (full_name, phone, created_at, updated_at)
     VALUES (?, ?, NOW(), NOW())`,
    [name, phoneVal]
  );

  return result.insertId;
}

// CREATE
exports.createAppointment = async (req, res, next) => {
  try {
    const {
      patient_id,
      patient_name,
      full_name,
      phone,
      doctor_id,
      doctor_name,
      specialty,
      appointment_time,
      time_slot,
      status
    } = req.body;

    const normalizedAppointmentTime = normalizeDateTime(appointment_time);
    if (!normalizedAppointmentTime) {
      return res.status(400).json({
        ok: false,
        message: "Invalid appointment_time format"
      });
    }

    const normalizedStatus = normalizeStatus(status);
    if (!normalizedStatus) {
      return res.status(400).json({
        ok: false,
        message: "Invalid status"
      });
    }

    let resolvedPatientId;
    try {
      resolvedPatientId = await resolvePatientId({
        patient_id,
        patient_name,
        full_name,
        phone
      });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        message: err.message
      });
    }

    let validDoctorId = null;

    if (doctor_id !== undefined && doctor_id !== null && String(doctor_id).trim() !== "") {
      const [[doctor]] = await pool.query(
        "SELECT id, role FROM users WHERE id = ? LIMIT 1",
        [doctor_id]
      );

      if (!doctor) {
        return res.status(400).json({ ok: false, message: "Doctor not found" });
      }

      if (doctor.role !== "doctor") {
        return res.status(400).json({ ok: false, message: "User is not a doctor" });
      }

      validDoctorId = doctor.id;

      const [[conflict]] = await pool.query(
        `SELECT COUNT(*) AS c
         FROM appointments
         WHERE doctor_id = ?
           AND appointment_time = ?
           AND status IN ('pending','approved')`,
        [validDoctorId, normalizedAppointmentTime]
      );

      if (conflict.c > 0) {
        return res.status(409).json({
          ok: false,
          message: "Doctor is not available at this time"
        });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO appointments
       (
         patient_id,
         doctor_id,
         appointment_time,
         status,
         patient_name,
         phone,
         doctor_name,
         specialty,
         time_slot,
         created_at,
         updated_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        resolvedPatientId,
        validDoctorId,
        normalizedAppointmentTime,
        normalizedStatus,
        (patient_name || full_name || null),
        phone || null,
        doctor_name || null,
        specialty || null,
        time_slot || null
      ]
    );

    const [rows] = await pool.query(
      `SELECT a.*
       FROM appointments a
       WHERE a.id = ?
       LIMIT 1`,
      [result.insertId]
    );

    return res.status(201).json({
      ok: true,
      message: "Đặt lịch thành công",
      appointment: rows[0]
    });
  } catch (err) {
    next(err);
  }
};

// READ ALL
exports.getAllAppointments = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit || "20", 10)));
    const offset = (page - 1) * limit;

    const { patient_id, doctor_id, status, date_from, date_to, date } = req.query;
    const wheres = [];
    const params = [];

    if (patient_id) {
      wheres.push("a.patient_id = ?");
      params.push(patient_id);
    }

    if (doctor_id) {
      wheres.push("a.doctor_id = ?");
      params.push(doctor_id);
    }

    if (status) {
      const s = normalizeStatus(status);
      if (s) {
        wheres.push("a.status = ?");
        params.push(s);
      }
    }

    if (date) {
      wheres.push("DATE(a.appointment_time) = ?");
      params.push(date);
    }

    if (date_from) {
      wheres.push("a.appointment_time >= ?");
      params.push(date_from);
    }

    if (date_to) {
      wheres.push("a.appointment_time <= ?");
      params.push(date_to);
    }

    const whereSQL = wheres.length ? `WHERE ${wheres.join(" AND ")}` : "";

    const [rows] = await pool.query(
      `SELECT a.*
       FROM appointments a
       ${whereSQL}
       ORDER BY a.appointment_time DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM appointments a
       ${whereSQL}`,
      params
    );

    return res.json({
      ok: true,
      data: rows,
      meta: { page, limit, total: total || 0 }
    });
  } catch (err) {
    next(err);
  }
};

// READ ONE
exports.getAppointmentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT a.*
       FROM appointments a
       WHERE a.id = ?
       LIMIT 1`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ ok: false, message: "Appointment not found" });
    }

    return res.json({ ok: true, appointment: rows[0] });
  } catch (err) {
    next(err);
  }
};

// UPDATE
exports.updateAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      doctor_id,
      doctor_name,
      patient_name,
      phone,
      specialty,
      appointment_time,
      time_slot,
      status
    } = req.body;

    const [existingRows] = await pool.query(
      "SELECT * FROM appointments WHERE id = ? LIMIT 1",
      [id]
    );

    if (!existingRows.length) {
      return res.status(404).json({ ok: false, message: "Appointment not found" });
    }

    const existing = existingRows[0];

    let nextAppointmentTime = existing.appointment_time;
    if (appointment_time !== undefined) {
      const dt = normalizeDateTime(appointment_time);
      if (!dt) {
        return res.status(400).json({
          ok: false,
          message: "Invalid appointment_time format"
        });
      }
      nextAppointmentTime = dt;
    }

    let nextDoctorId = existing.doctor_id;

    if (doctor_id !== undefined) {
      if (doctor_id === null || String(doctor_id).trim() === "") {
        nextDoctorId = null;
      } else {
        const [[doctor]] = await pool.query(
          "SELECT id, role FROM users WHERE id = ? LIMIT 1",
          [doctor_id]
        );

        if (!doctor) {
          return res.status(400).json({ ok: false, message: "Doctor not found" });
        }

        if (doctor.role !== "doctor") {
          return res.status(400).json({ ok: false, message: "User is not a doctor" });
        }

        nextDoctorId = doctor.id;
      }
    }

    if (nextDoctorId) {
      const [[conflict]] = await pool.query(
        `SELECT COUNT(*) AS c
         FROM appointments
         WHERE doctor_id = ?
           AND appointment_time = ?
           AND status IN ('pending','approved')
           AND id <> ?`,
        [nextDoctorId, nextAppointmentTime, id]
      );

      if (conflict.c > 0) {
        return res.status(409).json({
          ok: false,
          message: "Doctor is not available at this new time"
        });
      }
    }

    const updates = [];
    const params = [];

    if (appointment_time !== undefined) {
      updates.push("appointment_time = ?");
      params.push(nextAppointmentTime);
    }

    if (doctor_id !== undefined) {
      updates.push("doctor_id = ?");
      params.push(nextDoctorId);
    }

    if (doctor_name !== undefined) {
      updates.push("doctor_name = ?");
      params.push(doctor_name || null);
    }

    if (patient_name !== undefined) {
      updates.push("patient_name = ?");
      params.push(patient_name || null);
    }

    if (phone !== undefined) {
      updates.push("phone = ?");
      params.push(phone || null);
    }

    if (specialty !== undefined) {
      updates.push("specialty = ?");
      params.push(specialty || null);
    }

    if (time_slot !== undefined) {
      updates.push("time_slot = ?");
      params.push(time_slot || null);
    }

    if (status !== undefined) {
      const normalizedStatus = normalizeStatus(status);
      if (!normalizedStatus) {
        return res.status(400).json({ ok: false, message: "Invalid status" });
      }
      updates.push("status = ?");
      params.push(normalizedStatus);
    }

    if (!updates.length) {
      return res.status(400).json({ ok: false, message: "No fields to update" });
    }

    params.push(id);

    await pool.query(
      `UPDATE appointments
       SET ${updates.join(", ")}, updated_at = NOW()
       WHERE id = ?`,
      params
    );

    const [rows] = await pool.query(
      "SELECT * FROM appointments WHERE id = ? LIMIT 1",
      [id]
    );

    return res.json({
      ok: true,
      message: "Cập nhật lịch thành công",
      appointment: rows[0]
    });
  } catch (err) {
    next(err);
  }
};

// UPDATE STATUS
exports.updateStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const normalizedStatus = normalizeStatus(req.body.status);

    if (!normalizedStatus) {
      return res.status(400).json({ ok: false, message: "Invalid status" });
    }

    const [result] = await pool.query(
      "UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?",
      [normalizedStatus, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Appointment not found" });
    }

    const [rows] = await pool.query(
      "SELECT * FROM appointments WHERE id = ? LIMIT 1",
      [id]
    );

    return res.json({ ok: true, appointment: rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE
exports.deleteAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(
      "DELETE FROM appointments WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: "Appointment not found" });
    }

    return res.json({ ok: true, message: "Appointment deleted" });
  } catch (err) {
    next(err);
  }
};