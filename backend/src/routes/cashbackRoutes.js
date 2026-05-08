const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  getCashbackBalance,
  getCashbackHistory,
} = require("../controllers/cashbackController");

const router = express.Router();

router.get("/balance", authMiddleware, getCashbackBalance);
router.get("/history", authMiddleware, getCashbackHistory);

module.exports = router;