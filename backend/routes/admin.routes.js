// backend/routes/admin.routes.js
const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");
const adminController = require("../controllers/admin.controller");

// protected admin-only summary
router.get("/summary", auth, requireRole("admin"), adminController.getDashboardSummary);

module.exports = router;