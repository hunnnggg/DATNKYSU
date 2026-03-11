// backend/routes/patients.routes.js
const express = require("express");
const router = express.Router();

const patientController = require("../controllers/patient.controller");

// CREATE
router.post("/", patientController.createPatient);

// READ ALL
router.get("/", patientController.getAllPatients);

// READ ONE
router.get("/:id", patientController.getPatientById);

// UPDATE
router.put("/:id", patientController.updatePatient);

// DELETE
router.delete("/:id", patientController.deletePatient);

module.exports = router;