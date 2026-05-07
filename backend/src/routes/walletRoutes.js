const express = require("express");

const { transactionLimiter } = require("../middleware/rateLimiter");
const authMiddleware = require("../middleware/authMiddleware");

const {
  sendMoneyValidation,
  validate,
} = require("../validators/walletValidator");



const {
  getWalletBalance,
  sendMoney,
  getTransactionHistory,
} = require("../controllers/walletController");

const router = express.Router();

router.get(
  "/balance",
  authMiddleware,
  getWalletBalance
);

router.post(
  "/send",
  authMiddleware,
  transactionLimiter,
  sendMoneyValidation,
  validate,
  sendMoney
);

router.get(
  "/transactions",
  authMiddleware,
  getTransactionHistory
);

module.exports = router;



