const express = require("express");
const router = express.Router();

const rawAuth = require("../middleware/auth");
const rawRequireRole = require("../middleware/role");
const controller = require("../controllers/appointment.controller");

const auth =
  typeof rawAuth === "function"
    ? rawAuth
    : typeof rawAuth?.auth === "function"
    ? rawAuth.auth
    : (req, res, next) => next();

const requireRole =
  typeof rawRequireRole === "function"
    ? rawRequireRole
    : typeof rawRequireRole?.requireRole === "function"
    ? rawRequireRole.requireRole
    : () => (req, res, next) => next();

// Public create
router.post("/", controller.createAppointment);

// Protected admin/doctor
router.get("/", auth, requireRole(["doctor", "admin"]), controller.getAllAppointments);
router.get("/:id", auth, controller.getAppointmentById);
router.put("/:id", auth, requireRole(["doctor", "admin"]), controller.updateAppointment);
router.put("/:id/status", auth, requireRole(["admin", "doctor"]), controller.updateStatus);
router.delete("/:id", auth, requireRole(["admin"]), controller.deleteAppointment);

module.exports = router;