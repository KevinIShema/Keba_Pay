const pool = require("../config/db");
const logAuditEvent = require("../utils/auditLogger");
const { applyCashback } = require("../services/cashbackService");
const { createNotification } = require("../services/notificationService");
const bcrypt = require("bcrypt");
const createUniqueTransactionReference = require("../utils/createUniqueTransactionReference");

const getWalletBalance = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT 
        id,
        balance,
        cashback_balance,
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

// SEND MONEY ENGINE
const sendMoney = async (req, res) => {
  const client = await pool.connect();

  try {
    const senderUserId = req.user.userId;

    const {
      receiver_phone,
      amount,
      idempotency_key,
      transaction_pin,
    } = req.body;

    const transferAmount = Number(amount);

    if (!receiver_phone || !amount || !idempotency_key || !transaction_pin) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    const MIN_TRANSFER_AMOUNT = 100;
    const MAX_TRANSFER_AMOUNT = 1000000;

    if (transferAmount < MIN_TRANSFER_AMOUNT) {
      return res.status(400).json({
        message: `Minimum transfer amount is ${MIN_TRANSFER_AMOUNT} RWF`,
      });
    }

    if (transferAmount > MAX_TRANSFER_AMOUNT) {
      return res.status(400).json({
        message: `Maximum transfer amount is ${MAX_TRANSFER_AMOUNT} RWF`,
      });
    }

    await client.query("BEGIN");

    // Validate PIN
    const pinResult = await client.query(
      `
      SELECT transaction_pin_hash, transaction_pin_set
      FROM users
      WHERE id = $1
      `,
      [senderUserId]
    );

    const pinUser = pinResult.rows[0];

    if (!pinUser || !pinUser.transaction_pin_set) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Transaction PIN not set" });
    }

    const validPin = await bcrypt.compare(
      transaction_pin,
      pinUser.transaction_pin_hash
    );

    if (!validPin) {
      await client.query("ROLLBACK");
      return res.status(401).json({ message: "Invalid transaction PIN" });
    }

    // Idempotency check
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

    // Lock sender wallet
    const senderWalletResult = await client.query(
      `
      SELECT wallets.*
      FROM wallets
      JOIN users ON wallets.user_id = users.id
      WHERE users.id = $1
        AND wallets.currency = 'RWF'
      FOR UPDATE
      `,
      [senderUserId]
    );

    if (senderWalletResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Sender wallet not found" });
    }

    const senderWallet = senderWalletResult.rows[0];

    // Get receiver
    const receiverResult = await client.query(
      `
      SELECT
        users.id,
        users.full_name,
        users.phone_number,
        users.kyc_status,
        wallets.id AS wallet_id
      FROM users
      JOIN wallets ON users.id = wallets.user_id
      WHERE users.phone_number = $1
        AND users.is_active = TRUE
        AND wallets.currency = 'RWF'
      LIMIT 1
      `,
      [receiver_phone]
    );

    if (receiverResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Receiver not found" });
    }

    const receiver = receiverResult.rows[0];

    if (receiver.id === senderUserId) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Cannot send money to yourself" });
    }

    if (Number(senderWallet.balance) < transferAmount) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Insufficient balance" });
    }

    // Deduct sender
    await client.query(
      `
      UPDATE wallets
      SET balance = balance - $1,
          updated_at = now()
      WHERE id = $2
      `,
      [transferAmount, senderWallet.id]
    );

    // Add receiver
    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1,
          updated_at = now()
      WHERE id = $2
      `,
      [transferAmount, receiver.wallet_id]
    );

    // Generate reference
    const transactionReference = await createUniqueTransactionReference(client);
    console.log("SEND MONEY REFERENCE:", transactionReference);

    // Sender transaction
    const senderTxnResult = await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        reference,
        idempotency_key,
        metadata,
        processed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
      RETURNING *
      `,
      [
        senderWallet.id,
        receiver.wallet_id,
        transferAmount,
        "transfer",
        "completed",
        transactionReference,
        idempotency_key,
        {
          receiver_user_id: receiver.id,
          receiver_name: receiver.full_name,
          receiver_phone: receiver.phone_number,
        },
      ]
    );

    const senderTransaction = senderTxnResult.rows[0];

    // Receiver transaction — FIXED
    await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        reference,
        idempotency_key,
        metadata,
        processed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
      `,
      [
        receiver.wallet_id,
        senderWallet.id,
        transferAmount,
        "deposit",
        "completed",
        transactionReference,
        idempotency_key, // <-- THIS WAS MISSING
        {
          sender_user_id: senderUserId,
          sender_wallet_id: senderWallet.id,
          sender_transaction_id: senderTransaction.id,
        },
      ]
    );

    // Cashback
    const cashback = await applyCashback({
      client,
      userId: senderUserId,
      walletId: senderWallet.id,
      transactionId: senderTransaction.id,
      transactionType: "transfer",
      amount: transferAmount,
    });

    // Notifications
    await createNotification({
      client,
      userId: senderUserId,
      title: "Money sent",
      message: `You sent ${transferAmount} RWF successfully.`,
      type: "money_sent",
      metadata: {
        amount: transferAmount,
        receiver_phone,
        receiver_name: receiver.full_name,
        transaction_id: senderTransaction.id,
        transaction_reference: senderTransaction.reference,
      },
    });

    await createNotification({
      client,
      userId: receiver.id,
      title: "Money received",
      message: `You received ${transferAmount} RWF.`,
      type: "money_received",
      metadata: {
        amount: transferAmount,
        sender_wallet_id: senderWallet.id,
        transaction_id: senderTransaction.id,
        transaction_reference: senderTransaction.reference,
      },
    });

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
          transaction_reference: senderTransaction.reference,
        },
      });
    }

    await client.query("COMMIT");

    await logAuditEvent({
      userId: senderUserId,
      action: "MONEY_TRANSFER_SUCCESS",
      req,
      metadata: {
        receiver_phone,
        receiver_name: receiver.full_name,
        amount: transferAmount,
        idempotency_key,
        transaction_id: senderTransaction.id,
        transaction_reference: senderTransaction.reference,
      },
    });

    res.json({
      message: "Transfer successful",
      transaction: {
        id: senderTransaction.id,
        reference: senderTransaction.reference,
        amount: transferAmount,
        receiver_phone: receiver.phone_number,
        receiver_name: receiver.full_name,
        receiver_user_id: receiver.id,
        receiver_wallet_id: receiver.wallet_id,
        status: senderTransaction.status,
        type: senderTransaction.type,
        created_at: senderTransaction.created_at,
      },
      cashback,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Send money error:", error);
    res.status(500).json({ message: "Server error" });
  } finally {
    client.release();
  }
};


const getTransactionHistory = async (req, res) => {
  try {
    const userId = req.user.userId;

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

    const transactions = await pool.query(
      `
      SELECT
        id,
        reference,
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        metadata,
        created_at,
        processed_at,

        CASE
          WHEN wallet_id = $1 THEN 'debit'
          WHEN related_wallet_id = $1 THEN 'credit'
          ELSE 'unknown'
        END AS direction
      FROM transactions
      WHERE wallet_id = $1
         OR related_wallet_id = $1
      ORDER BY created_at DESC
      LIMIT 100
      `,
      [walletId]
    );

    res.json(transactions.rows);
  } catch (error) {
    console.error("Get transaction history error:", error);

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