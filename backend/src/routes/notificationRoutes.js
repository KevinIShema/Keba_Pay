const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  getNotifications,
  markNotificationAsRead,
} = require("../controllers/notificationController");

const router = express.Router();

router.get("/", authMiddleware, getNotifications);

router.patch("/:id/read", authMiddleware, markNotificationAsRead);

module.exports = router;