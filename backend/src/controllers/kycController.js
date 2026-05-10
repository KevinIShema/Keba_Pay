const pool = require("../config/db");

const requestKycVerification = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT kyc_status
      FROM users
      WHERE id = $1
      `,
      [userId]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (user.kyc_status === "verified") {
      return res.status(400).json({
        message: "User is already verified",
      });
    }

    if (user.kyc_status === "pending") {
      return res.status(400).json({
        message: "Verification already pending",
      });
    }

    await pool.query(
      `
      UPDATE users
      SET kyc_status = 'pending',
          updated_at = now()
      WHERE id = $1
      `,
      [userId]
    );

    res.json({
      message: "KYC verification request submitted",
      kyc_status: "pending",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



const getPendingKycUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        id,
        full_name,
        phone_number,
        email,
        kyc_status,
        created_at
      FROM users
      WHERE kyc_status = 'pending'
      ORDER BY created_at DESC
      `
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

const approveKycUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `
      UPDATE users
      SET kyc_status = 'verified',
          kyc_verified_at = now(),
          is_verified = TRUE,
          updated_at = now()
      WHERE id = $1
        AND kyc_status = 'pending'
      RETURNING id, full_name, phone_number, kyc_status, kyc_verified_at
      `,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Pending KYC user not found",
      });
    }

    res.json({
      message: "KYC approved successfully",
      user: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

const rejectKycUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `
      UPDATE users
      SET kyc_status = 'rejected',
          kyc_verified_at = NULL,
          is_verified = FALSE,
          updated_at = now()
      WHERE id = $1
        AND kyc_status = 'pending'
      RETURNING id, full_name, phone_number, kyc_status
      `,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Pending KYC user not found",
      });
    }

    res.json({
      message: "KYC rejected successfully",
      user: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  requestKycVerification,
  getPendingKycUsers,
  approveKycUser,
  rejectKycUser,
};