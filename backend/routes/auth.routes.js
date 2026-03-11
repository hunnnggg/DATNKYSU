// backend/routes/auth.routes.js
const express = require("express");
const router = express.Router();
const authController = require("../controllers/auth.controller");
const auth = require("../middleware/auth"); // optional for /me

router.post("/register", authController.register);
router.post("/login", authController.login);

// optional: get current authenticated user
router.get("/me", auth, authController.me);

module.exports = router;