const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  setTransactionPin,
  changeTransactionPin,
} = require("../controllers/pinController");

const router = express.Router();

router.post("/set", authMiddleware, setTransactionPin);
// router.patch("/change", authMiddleware, changeTransactionPin);

module.exports = router;