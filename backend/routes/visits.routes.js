// backend/routes/visits.routes.js
const express = require("express");
const router = express.Router();

const visitController = require("../controllers/visit.controller");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");

// Doctor/Admin tạo hồ sơ khám
router.post("/", auth, requireRole(["doctor", "admin"]), visitController.createVisit);

// Tra cứu hồ sơ khám
router.get("/:id", auth, visitController.lookupVisit);

module.exports = router;