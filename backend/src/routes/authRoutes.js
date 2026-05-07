const express = require("express");

const { authLimiter } = require("../middleware/rateLimiter");

const {
  register,
  login,
} = require("../controllers/authController");

const router = express.Router();



module.exports = router;


const {
  registerValidation,
  loginValidation,
  validate,
} = require("../validators/authValidator");


router.post(
  "/register",
  authLimiter,
  registerValidation,
  validate,
  register
);

router.post(
  "/login",
  authLimiter,
  loginValidation,
  validate,
  login
);