// backend/controllers/admin.controller.js
const pool = require("../db");

exports.getDashboardSummary = async (req, res, next) => {
  try {
    // Tổng số bệnh nhân
    const [patientsRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM patients"
    );
    const patientsCount = patientsRows?.[0]?.total || 0;

    // Tổng số bác sĩ
    const [doctorsRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'doctor'"
    );
    const doctorsCount = doctorsRows?.[0]?.total || 0;

    // Tổng số lịch hẹn
    const [appointmentsRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM appointments"
    );
    const appointmentsCount = appointmentsRows?.[0]?.total || 0;

    // Tổng số hồ sơ khám
    const [visitsRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM visits"
    );
    const visitsCount = visitsRows?.[0]?.total || 0;

    // Tổng số đơn thuốc
    const [prescriptionsRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM prescriptions"
    );
    const prescriptionsCount = prescriptionsRows?.[0]?.total || 0;

    // Lịch hôm nay
    const [todayRows] = await pool.query(
      "SELECT COUNT(*) AS total FROM appointments WHERE DATE(appointment_time) = CURDATE()"
    );
    const todayAppointments = todayRows?.[0]?.total || 0;

    // 5 lịch hẹn mới nhất
    const [recentAppointments] = await pool.query(
      `
      SELECT
        a.id,
        a.appointment_time,
        a.status,
        a.patient_name,
        a.phone,
        a.doctor_name,
        a.specialty,
        a.time_slot,
        a.note,
        a.created_at
      FROM appointments a
      ORDER BY a.created_at DESC
      LIMIT 5
      `
    );

    // 5 đơn thuốc mới nhất theo schema mới
    const [recentPrescriptionsRaw] = await pool.query(
      `
      SELECT
        id,
        prescription_code,
        patient_code,
        prescription_date,
        patient_name,
        patient_phone,
        doctor_name,
        pharmacy_name,
        dispense_days,
        created_at,
        items_json
      FROM prescriptions
      ORDER BY created_at DESC
      LIMIT 5
      `
    );

    const recentPrescriptions = recentPrescriptionsRaw.map((row) => {
      let items = [];
      try {
        items = JSON.parse(row.items_json || "[]");
      } catch {
        items = [];
      }

      return {
        id: row.id,
        prescription_code: row.prescription_code,
        patient_code: row.patient_code,
        prescription_date: row.prescription_date,
        patient_name: row.patient_name,
        patient_phone: row.patient_phone,
        doctor_name: row.doctor_name,
        pharmacy_name: row.pharmacy_name,
        dispense_days: row.dispense_days,
        created_at: row.created_at,
        items
      };
    });

    return res.json({
      success: true,
      data: {
        counts: {
          patients: patientsCount,
          doctors: doctorsCount,
          appointments: appointmentsCount,
          todayAppointments,
          visits: visitsCount,
          prescriptions: prescriptionsCount
        },
        recentAppointments,
        recentPrescriptions
      }
    });
  } catch (err) {
    console.error("Error in getDashboardSummary:", err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      detail: err.message
    });
  }
};