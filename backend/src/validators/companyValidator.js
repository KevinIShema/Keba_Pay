const { body } = require("express-validator");

const signupValidation = [
  body("company_name")
    .trim()
    .notEmpty()
    .withMessage("Company name is required"),

  body("full_name")
    .trim()
    .notEmpty()
    .withMessage("Full name is required"),

  body("phone_number")
    .trim()
    .matches(/^0[7][0-9]{8}$/)
    .withMessage("Invalid Rwanda phone number"),

  body("email")
    .isEmail()
    .withMessage("Invalid email")
    .normalizeEmail(),

  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters"),
];

const statusUpdateValidation = [
  body("status")
    .isIn(["approved", "suspended", "rejected"])
    .withMessage("Status must be one of: approved, suspended, rejected"),

  body("rejection_reason").optional().trim(),
];

module.exports = {
  signupValidation,
  statusUpdateValidation,
};
