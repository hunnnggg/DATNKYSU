// backend/routes/prescriptions.routes.js
const express = require("express");
const router = express.Router();

const prescriptionController = require("../controllers/prescription.controller");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");

// Lưu đơn thuốc
router.post("/", auth, requireRole(["doctor", "admin"]), prescriptionController.createPrescription);

// Tra cứu đơn thuốc
router.get("/lookup", auth, prescriptionController.lookupPrescription);

module.exports = router;