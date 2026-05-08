const pool = require("../config/db");
const logAuditEvent = require("../utils/auditLogger");
const { applyCashback } = require("../services/cashbackService");
const { createNotification } = require("../services/notificationService");

const getWalletBalance = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT 
        id,
        balance,
        currency,
        created_at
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








// send money ENGINE 

const sendMoney = async (req, res) => {
  const client = await pool.connect();

  try {
    const senderUserId = req.user.userId;

    const {
      receiver_phone,
      amount,
      idempotency_key,
    } = req.body;

    // Validation
    if (!receiver_phone || !amount) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    if (amount <= 0) {
      return res.status(400).json({
        message: "Invalid amount",
      });
    }

// Transfer limits

    const MIN_TRANSFER_AMOUNT = 100;
const MAX_TRANSFER_AMOUNT = 1000000;

if (amount < MIN_TRANSFER_AMOUNT) {
  return res.status(400).json({
    message: `Minimum transfer amount is ${MIN_TRANSFER_AMOUNT} RWF`,
  });
}

if (amount > MAX_TRANSFER_AMOUNT) {
  return res.status(400).json({
    message: `Maximum transfer amount is ${MAX_TRANSFER_AMOUNT} RWF`,
  });
}

    // Start DB transaction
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

    // Sender wallet
    const senderWalletResult = await client.query(
      `
      SELECT wallets.*
      FROM wallets
      JOIN users
      ON wallets.user_id = users.id
      WHERE users.id = $1
      `,
      [senderUserId]
    );

    const senderWallet = senderWalletResult.rows[0];

    // Receiver user
    const receiverResult = await client.query(
      `
      SELECT users.id, wallets.id AS wallet_id
      FROM users
      JOIN wallets
      ON users.id = wallets.user_id
      WHERE users.phone_number = $1
      `,
      [receiver_phone]
    );

    if (receiverResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Receiver not found",
      });
    }

    const receiver = receiverResult.rows[0];

    // Prevent self transfer
    if (receiver.id === senderUserId) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Cannot send money to yourself",
      });
    }

    // Balance check
    if (senderWallet.balance < amount) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Insufficient balance",
      });
    }

    // Deduct sender balance
    await client.query(
      `
      UPDATE wallets
      SET balance = balance - $1
      WHERE id = $2
      `,
      [amount, senderWallet.id]
    );

    // Add receiver balance
    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1
      WHERE id = $2
      `,
      [amount, receiver.wallet_id]
    );

    // Record sender transaction
    const senderTxnResult = await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        idempotency_key
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        senderWallet.id,
        receiver.wallet_id,
        amount,
        "transfer",
        "completed",
        idempotency_key,
      ]
    );

    const senderTransaction = senderTxnResult.rows[0];

    // Record receiver transaction
    await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status
      )
      VALUES ($1, $2, $3, $4, $5)
      `,
      [
        receiver.wallet_id,
        senderWallet.id,
        amount,
        "deposit",
        "completed",
      ]
    );

// cashback processing

    const cashback = await applyCashback({
      client,
      userId: senderUserId,
      walletId: senderWallet.id,
      transactionId: senderTransaction.id,
      transactionType: "transfer",
      amount,
    });



    //  Create notification for receiver and sender

  await createNotification({
    client,
    userId: senderUserId,
    title: "Money sent",
    message: `You sent ${amount} RWF successfully.`,
    type: "money_sent",
    metadata: {
      amount,
      receiver_phone,
      transaction_id: senderTransaction.id,
    },
  });

  await createNotification({
    client,
    userId: receiver.id,
    title: "Money received",
    message: `You received ${amount} RWF.`,
    type: "money_received",
    metadata: {
      amount,
      sender_wallet_id: senderWallet.id,
      transaction_id: senderTransaction.id,
    },
  });


  //  Cashback notification



  if (cashback) {
    await createNotification({
      client,
      userId: senderUserId,
      title: "Cashback earned",
      message: `You earned ${cashback.amount} RWF cashback.`,
      type: "cashback_earned",
      metadata: {
        cashback_id: cashback.id,
        amount: cashback.amount,
        transaction_id: senderTransaction.id,
      },
    });
  }
    // Commit transaction
    await client.query("COMMIT");

    // Audit log
    await logAuditEvent({
    userId: senderUserId,
    action: "MONEY_TRANSFER_SUCCESS",
    req,
    metadata: {
      receiver_phone,
      amount,
      idempotency_key,
    },
  });

    res.json({
      message: "Transfer successful",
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


const getTransactionHistory = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Find user's wallet
    const walletResult = await pool.query(
      `
      SELECT id
      FROM wallets
      WHERE user_id = $1
      `,
      [userId]
    );

    if (walletResult.rows.length === 0) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    const walletId = walletResult.rows[0].id;

    // Get transactions
    const transactions = await pool.query(
      `
      SELECT
        id,
        related_wallet_id,
        amount,
        type,
        status,
        created_at
      FROM transactions
      WHERE wallet_id = $1
      ORDER BY created_at DESC
      `,
      [walletId]
    );

    res.json(transactions.rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



module.exports = {
  getWalletBalance,
  sendMoney,
  getTransactionHistory,
};