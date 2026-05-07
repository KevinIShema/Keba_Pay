const { body, validationResult } = require("express-validator");




const sendMoneyValidation = [
  body("receiver_phone")
    .trim()
    .isLength({ min: 10, max: 15 })
    .withMessage("Invalid receiver phone number"),

  body("amount")
    .isInt({ min: 100 })
    .withMessage("Amount must be at least 100"),

  body("idempotency_key")
    .trim()
    .notEmpty()
    .withMessage("Idempotency key is required"),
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
  sendMoneyValidation,
  validate,
};