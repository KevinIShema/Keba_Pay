const rateLimit = require("express-rate-limit");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    message: "Too many login/register attempts. Please try again later.",
  },
});

const transactionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: {
    message: "Too many transaction attempts. Please wait and try again.",
  },
});

module.exports = {
  authLimiter,
  transactionLimiter,
};