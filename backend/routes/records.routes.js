// backend/routes/records.routes.js
const express = require("express");
const router = express.Router();

const recordsController = require("../controllers/records.controller");

// Tạo mới hoặc cập nhật theo visit_code
router.post("/", recordsController.saveRecord);

// Cập nhật theo id
router.put("/:id", recordsController.updateRecord);

// Lấy theo id hoặc visit_code
router.get("/:id", recordsController.getRecord);

module.exports = router;