-- DB & bảng cơ bản cho project yte_so
CREATE DATABASE IF NOT EXISTS yte_so CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE yte_so;

-- users: quản lý account (admin/doctor/staff/patient)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) UNIQUE,
  password_hash VARCHAR(255),
  role ENUM('admin','doctor','staff','patient') NOT NULL DEFAULT 'patient',
  full_name VARCHAR(255),
  phone VARCHAR(50),
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- appointments: lịch hẹn
CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  patient_id BIGINT UNSIGNED NULL,         -- nếu bệnh nhân có account
  patient_name VARCHAR(255) NOT NULL,
  patient_phone VARCHAR(50) NULL,
  doctor_id BIGINT UNSIGNED NULL,          -- bác sĩ được chọn (nếu có)
  specialty VARCHAR(200) NULL,
  visit_date DATE NOT NULL,
  time_slot VARCHAR(50) NULL,
  status ENUM('pending','confirmed','cancelled','done') NOT NULL DEFAULT 'pending',
  note TEXT,
  created_by BIGINT UNSIGNED NULL,         -- user id tạo (nếu có)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_date ON appointments(visit_date);

-- audit_logs (tùy, ghi lại hành động admin)
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(200),
  target_type VARCHAR(100),
  target_id BIGINT UNSIGNED NULL,
  details TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);