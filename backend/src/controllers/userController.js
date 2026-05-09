const pool = require("../config/db");

const verifyReceiver = async (req, res) => {
  try {
    const { phone_number } = req.body;

    if (!phone_number) {
      return res.status(400).json({
        message: "Phone number is required",
      });
    }

    const result = await pool.query(
      `
      SELECT 
        id,
        full_name,
        phone_number,
        is_verified,
        kyc_status
      FROM users
      WHERE phone_number = $1
        AND is_active = TRUE
      `,
      [phone_number]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Receiver not found",
      });
    }

    res.json({
      message: "Receiver found",
      receiver: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  verifyReceiver,
};