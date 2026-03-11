USE yte_so;

-- Sửa lỗi seed appointments
ALTER TABLE appointments
MODIFY COLUMN time_slot VARCHAR(20) NOT NULL;

-- Đồng bộ visit_code để sau này tạo đơn thuốc không lỗi
ALTER TABLE prescriptions
MODIFY COLUMN visit_code VARCHAR(50) NOT NULL;
