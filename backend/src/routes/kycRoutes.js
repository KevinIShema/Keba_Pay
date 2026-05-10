const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const {
  requestKycVerification,
  getPendingKycUsers,
  approveKycUser,
  rejectKycUser,
} = require("../controllers/kycController");

const router = express.Router();

router.post("/request", authMiddleware, requestKycVerification);

router.get(
  "/admin/pending",
  authMiddleware,
  adminMiddleware,
  getPendingKycUsers
);

router.patch(
  "/admin/:userId/approve",
  authMiddleware,
  adminMiddleware,
  approveKycUser
);

router.patch(
  "/admin/:userId/reject",
  authMiddleware,
  adminMiddleware,
  rejectKycUser
);

module.exports = router;