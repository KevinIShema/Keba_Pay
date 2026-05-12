const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { buyAirtime } = require("../controllers/serviceController");

const router = express.Router();

router.post("/airtime", authMiddleware, buyAirtime);

module.exports = router;