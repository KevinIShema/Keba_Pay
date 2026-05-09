const bcrypt = require("bcrypt");
const pool = require("../config/db");

const setTransactionPin = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { pin } = req.body;

    if (!pin || !/^[0-9]{4}$/.test(pin)) {
      return res.status(400).json({
        message: "PIN must be exactly 4 digits",
      });
    }

    const pinHash = await bcrypt.hash(pin, 10);

    await pool.query(
      `
      UPDATE users
      SET transaction_pin_hash = $1,
          transaction_pin_set = TRUE,
          updated_at = now()
      WHERE id = $2
      `,
      [pinHash, userId]
    );

    res.json({
      message: "Transaction PIN set successfully",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  setTransactionPin,
};





const changeTransactionPin = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { old_pin, new_pin } = req.body;

    if (!old_pin || !new_pin) {
      return res.status(400).json({
        message: "Old PIN and new PIN are required",
      });
    }

    if (!/^[0-9]{4}$/.test(old_pin) || !/^[0-9]{4}$/.test(new_pin)) {
      return res.status(400).json({
        message: "PIN must be exactly 4 digits",
      });
    }

    const result = await pool.query(
      `
      SELECT transaction_pin_hash, transaction_pin_set
      FROM users
      WHERE id = $1
      `,
      [userId]
    );

    const user = result.rows[0];

    if (!user || !user.transaction_pin_set) {
      return res.status(400).json({
        message: "Transaction PIN is not set",
      });
    }

    const validOldPin = await bcrypt.compare(
      old_pin,
      user.transaction_pin_hash
    );

    if (!validOldPin) {
      return res.status(401).json({
        message: "Old PIN is incorrect",
      });
    }

    const newPinHash = await bcrypt.hash(new_pin, 10);

    await pool.query(
      `
      UPDATE users
      SET transaction_pin_hash = $1,
          updated_at = now()
      WHERE id = $2
      `,
      [newPinHash, userId]
    );

    res.json({
      message: "Transaction PIN changed successfully",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};