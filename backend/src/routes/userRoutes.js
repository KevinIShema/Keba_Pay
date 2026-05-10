const express = require("express");
const pool = require("../config/db");
const authMiddleware = require("../middleware/authMiddleware");
const { verifyReceiver } = require("../controllers/userController");

const router = express.Router();


router.post("/verify-receiver", authMiddleware, verifyReceiver);




router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    

    const result = await pool.query(
      `
      SELECT 
        users.id,
        users.full_name,
        users.phone_number,
        users.email,
        users.kyc_status,
        users.kyc_verified_at,
        users.transaction_pin_set,
        wallets.balance,
        wallets.currency
      FROM users
      JOIN wallets
      ON users.id = wallets.user_id
      WHERE users.id = $1
      `,
      [userId]
    );

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
});

module.exports = router;