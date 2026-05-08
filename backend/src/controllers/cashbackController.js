const pool = require("../config/db");

const getCashbackBalance = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT cashback_balance, currency
      FROM wallets
      WHERE user_id = $1
      `,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

const getCashbackHistory = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT
        cashback_rewards.id,
        cashback_rewards.amount,
        cashback_rewards.status,
        cashback_rewards.metadata,
        cashback_rewards.created_at,
        transactions.type AS transaction_type,
        transactions.amount AS transaction_amount
      FROM cashback_rewards
      LEFT JOIN transactions
        ON cashback_rewards.transaction_id = transactions.id
      WHERE cashback_rewards.user_id = $1
      ORDER BY cashback_rewards.created_at DESC
      `,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  getCashbackBalance,
  getCashbackHistory,
};