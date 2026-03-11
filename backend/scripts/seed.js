// backend/scripts/seed.js
// Usage: node backend/scripts/seed.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

async function up() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) Create users: admin and doctor (if not exists)
    const adminEmail = 'admin@example.com';
    const doctorEmail = 'doctor@example.com';
    const defaultPassword = 'Password123!'; // change later in prod

    // helper: insert user if not exists
    async function ensureUser(email, full_name, role) {
      const [rows] = await conn.execute(
        `SELECT id FROM users WHERE email = ? LIMIT 1`,
        [email]
      );
      if (rows.length) {
        console.log(`User ${email} already exists (id=${rows[0].id})`);
        return rows[0].id;
      }
      const password_hash = await bcrypt.hash(defaultPassword, 10);
      const [res] = await conn.execute(
        `INSERT INTO users (full_name, email, password_hash, role, is_active, created_at)
         VALUES (?, ?, ?, ?, 1, NOW())`,
        [full_name, email, password_hash, role]
      );
      console.log(`Inserted user ${email} id=${res.insertId}`);
      return res.insertId;
    }

    const adminId = await ensureUser(adminEmail, 'Seed Admin', 'admin');
    const doctorId = await ensureUser(doctorEmail, 'Seed Doctor', 'doctor');

    // 2) Insert sample appointments (do not duplicate identical rows)
    // We'll insert a few appointments with varying doctors, dates and statuses.
    const sampleAppointments = [
      {
        full_name: 'Nguyen Van A',
        phone: '0901000001',
        specialty: 'General',
        doctor: 'Dr. Tran',
        visit_date: (new Date()).toISOString().slice(0,10), // today
        time_slot: '09:00-09:15',
        note: 'Khám tổng quát',
        status: 'pending'
      },
      {
        full_name: 'Le Thi B',
        phone: '0901000002',
        specialty: 'Pediatrics',
        doctor: 'Dr. Nguyen',
        visit_date: (new Date()).toISOString().slice(0,10),
        time_slot: '10:00-10:15',
        note: 'Sốt cao',
        status: 'confirmed'
      },
      {
        full_name: 'Tran Van C',
        phone: '0901000003',
        specialty: 'Cardiology',
        doctor: 'Dr. Tran',
        visit_date: (new Date(Date.now() + 24*3600*1000)).toISOString().slice(0,10), // tomorrow
        time_slot: '11:00-11:15',
        note: '',
        status: 'pending'
      },
      {
        full_name: 'Pham Thi D',
        phone: '0901000004',
        specialty: 'Dermatology',
        doctor: '',
        visit_date: (new Date(Date.now() - 2*24*3600*1000)).toISOString().slice(0,10), // 2 days ago
        time_slot: '14:00-14:15',
        note: 'Nổi mẩn',
        status: 'cancelled'
      },
      {
        full_name: 'Seed Patient',
        phone: '0901999999',
        specialty: 'General',
        doctor: 'Dr. Seed',
        visit_date: (new Date()).toISOString().slice(0,10),
        time_slot: '15:00-15:15',
        note: 'Testing seed',
        status: 'confirmed'
      }
    ];

    for (const appt of sampleAppointments) {
      // avoid duplicate appointment with same phone + visit_date + time_slot
      const [exists] = await conn.execute(
        `SELECT id FROM appointments WHERE phone = ? AND visit_date = ? AND time_slot = ? LIMIT 1`,
        [appt.phone, appt.visit_date, appt.time_slot]
      );
      if (exists.length) {
        console.log(`Appointment already exists for ${appt.phone} on ${appt.visit_date} ${appt.time_slot}`);
        continue;
      }

      await conn.execute(
        `INSERT INTO appointments
         (full_name, phone, specialty, doctor, visit_date, time_slot, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          appt.full_name,
          appt.phone,
          appt.specialty,
          appt.doctor || null,
          appt.visit_date,
          appt.time_slot,
          appt.note || null,
          appt.status || 'pending'
        ]
      );
      console.log(`Inserted appointment ${appt.full_name} (${appt.phone}) on ${appt.visit_date}`);
    }

    await conn.commit();
    console.log('✅ Seed finished successfully.');
    console.log(`Admin login: ${adminEmail} / ${defaultPassword}`);
    console.log(`Doctor login: ${doctorEmail} / ${defaultPassword}`);
  } catch (err) {
    await conn.rollback();
    console.error('❌ Seed failed:', err);
    process.exitCode = 1;
  } finally {
    conn.release();
    process.exit();
  }
}

up();