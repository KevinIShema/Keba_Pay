const { body, validationResult } = require("express-validator");

const registerValidation = [
  body("full_name")
    .trim()
    .notEmpty()
    .withMessage("Full name is required"),

  body("phone_number")
    .trim()
    .matches(/^0[7][0-9]{8}$/)
    .withMessage("Invalid Rwanda phone number"),

  body("email")
    // .optional()
    .isEmail()
    .withMessage("Invalid email")
    .normalizeEmail(),

  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters"),
];

const loginValidation = [
  body("phone_number")
    .trim()
    .notEmpty()
    .withMessage("Phone number is required"),

  body("password")
    .notEmpty()
    .withMessage("Password is required"),
];

const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      errors: errors.array(),
    });
  }

  next();
};

module.exports = {
  registerValidation,
  loginValidation,
  validate,
};