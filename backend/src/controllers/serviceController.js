const bcrypt = require("bcrypt");
const pool = require("../config/db");
const { applyCashback } = require("../services/cashbackService");
const { createNotification } = require("../services/notificationService");
const logAuditEvent = require("../utils/auditLogger");

const buyAirtime = async (req, res) => {
  const client = await pool.connect();

  try {
    const userId = req.user.userId;

    const {
      phone_number,
      amount,
      transaction_pin,
      idempotency_key,
    } = req.body;

    if (!phone_number || !amount || !transaction_pin || !idempotency_key) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    if (!/^07[0-9]{8}$/.test(phone_number)) {
      return res.status(400).json({
        message: "Invalid Rwanda phone number",
      });
    }

    if (amount < 100) {
      return res.status(400).json({
        message: "Minimum airtime amount is 100 RWF",
      });
    }

    if (amount > 1000000) {
      return res.status(400).json({
        message: "Maximum airtime amount is 1,000,000 RWF",
      });
    }

    await client.query("BEGIN");

    const existingTxn = await client.query(
      `
      SELECT *
      FROM transactions
      WHERE idempotency_key = $1
      LIMIT 1
      `,
      [idempotency_key]
    );

    if (existingTxn.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(200).json({
        message: "Duplicate request ignored",
        transaction: existingTxn.rows[0],
      });
    }

    const userResult = await client.query(
      `
      SELECT transaction_pin_hash, transaction_pin_set
      FROM users
      WHERE id = $1
      `,
      [userId]
    );

    const user = userResult.rows[0];

    if (!user || !user.transaction_pin_set) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Transaction PIN not set",
      });
    }

    const validPin = await bcrypt.compare(
      transaction_pin,
      user.transaction_pin_hash
    );

    if (!validPin) {
      await client.query("ROLLBACK");

      return res.status(401).json({
        message: "Invalid transaction PIN",
      });
    }

    const walletResult = await client.query(
      `
      SELECT *
      FROM wallets
      WHERE user_id = $1
        AND currency = 'RWF'
      FOR UPDATE
      `,
      [userId]
    );

    if (walletResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    const wallet = walletResult.rows[0];

    if (Number(wallet.balance) < Number(amount)) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Insufficient balance",
      });
    }

    await client.query(
      `
      UPDATE wallets
      SET balance = balance - $1,
          updated_at = now()
      WHERE id = $2
      `,
      [amount, wallet.id]
    );

    const txnResult = await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        amount,
        type,
        status,
        idempotency_key,
        provider_reference,
        metadata,
        processed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, now())
      RETURNING *
      `,
      [
        wallet.id,
        amount,
        "airtime",
        "completed",
        idempotency_key,
        `SIM-AIRTIME-${Date.now()}`,
        {
          phone_number,
          provider: "SIMULATED",
          service: "airtime",
        },
      ]
    );

    const transaction = txnResult.rows[0];

    const cashback = await applyCashback({
      client,
      userId,
      walletId: wallet.id,
      transactionId: transaction.id,
      transactionType: "airtime",
      amount,
    });

    await createNotification({
      client,
      userId,
      title: "Airtime purchased",
      message: `You bought ${amount} RWF airtime for ${phone_number}.`,
      type: "airtime_purchase",
      metadata: {
        amount,
        phone_number,
        transaction_id: transaction.id,
      },
    });

    if (cashback) {
      await createNotification({
        client,
        userId,
        title: "Cashback earned",
        message: `You earned ${cashback.amount} RWF cashback.`,
        type: "cashback_earned",
        metadata: {
          cashback_id: cashback.id,
          amount: cashback.amount,
          transaction_id: transaction.id,
        },
      });
    }

    await client.query("COMMIT");

    await logAuditEvent({
      userId,
      action: "AIRTIME_PURCHASE_SUCCESS",
      req,
      metadata: {
        phone_number,
        amount,
        idempotency_key,
        transaction_id: transaction.id,
      },
    });

    res.json({
      message: "Airtime purchase successful",
      transaction: {
        id: transaction.id,
        amount,
        phone_number,
        type: transaction.type,
        status: transaction.status,
        provider_reference: transaction.provider_reference,
        created_at: transaction.created_at,
      },
      cashback,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};

module.exports = {
  buyAirtime,
};