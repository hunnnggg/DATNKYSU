// backend/routes/lookup.routes.js
const express = require("express");
const router = express.Router();

const lookupController = require("../controllers/lookup.controller");

// bệnh nhân tự tra cứu bằng mã + số điện thoại
router.post("/patient", lookupController.lookupPatientInfo);

module.exports = router;