const bcrypt = require("bcrypt");
const pool = require("../../config/db");
const { createNotification } = require("../../services/notificationService");
const logAuditEvent = require("../../utils/auditLogger");
const generateTransactionReference = require("../../utils/generateTransactionReference");





//Transaction reference helper 
const createUniqueTransactionReference = async (client) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = generateTransactionReference();

    const existingReference = await client.query(
      `
      SELECT id
      FROM transactions
      WHERE reference = $1
      LIMIT 1
      `,
      [reference]
    );

    if (existingReference.rows.length === 0) {
      return reference;
    }
  }

  throw new Error("Failed to generate unique transaction reference");
};

// getbranch by code function

const getBranchByCode = async (req, res) => {
  try {
    const { branchCode } = req.params;

    if (!branchCode) {
      return res.status(400).json({
        message: "Branch code is required",
      });
    }

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const result = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.is_active,
        gas_station_branches.wallet_id AS station_wallet_id,

        gas_companies.id AS company_id,
        gas_companies.name AS company_name,
        gas_companies.owner_user_id
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
        AND gas_station_branches.is_active = TRUE
        AND gas_companies.is_active = TRUE
      LIMIT 1
      `,
      [normalizedBranchCode]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    return res.json({
      message: "Gas station branch found",
      branch: result.rows[0],
    });
  } catch (error) {
    console.error("Get branch by code error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};


const getMyFuelPayments = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT
        fuel_payments.id,
        fuel_payments.amount,
        fuel_payments.fuel_type,
        fuel_payments.payment_method,
        fuel_payments.status,
        fuel_payments.created_at,
        fuel_payments.transaction_id,

        transactions.reference AS transaction_reference,

        gas_companies.name AS company_name,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district
      FROM fuel_payments
      JOIN transactions
        ON fuel_payments.transaction_id = transactions.id
      JOIN gas_station_branches
        ON fuel_payments.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE fuel_payments.driver_user_id = $1
      ORDER BY fuel_payments.created_at DESC
      LIMIT 100
      `,
      [userId]
    );

    res.json({
      payments: result.rows,
    });
  } catch (error) {
    console.error("Get my fuel payments error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};




// Payfuel manually function 

const payFuelManual = async (req, res) => {
  const client = await pool.connect();

  try {
    const driverUserId = req.user.userId;

    const {
      branch_code,
      amount,
      fuel_type,
      transaction_pin,
      idempotency_key,
    } = req.body;

    if (!branch_code || !amount || !transaction_pin || !idempotency_key) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    const normalizedBranchCode = branch_code.trim().toUpperCase();
    const paymentAmount = Number(amount);

    if (!Number.isInteger(paymentAmount) || paymentAmount <= 0) {
      return res.status(400).json({
        message: "Invalid amount",
      });
    }

    if (paymentAmount < 100) {
      return res.status(400).json({
        message: "Minimum fuel payment amount is 100 RWF",
      });
    }

    if (paymentAmount > 1000000) {
      return res.status(400).json({
        message: "Maximum fuel payment amount is 1,000,000 RWF",
      });
    }

    const allowedFuelTypes = ["petrol", "diesel"];

    const normalizedFuelType =
      fuel_type && fuel_type.trim() !== ""
        ? fuel_type.trim().toLowerCase()
        : "petrol";

    if (!allowedFuelTypes.includes(normalizedFuelType)) {
      return res.status(400).json({
        message: "Invalid fuel type",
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
      [driverUserId]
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

    const branchResult = await client.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.wallet_id AS station_wallet_id,
        gas_companies.name AS company_name,
        gas_companies.owner_user_id
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
        AND gas_station_branches.is_active = TRUE
        AND gas_companies.is_active = TRUE
      `,
      [normalizedBranchCode]
    );

    if (branchResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    const branch = branchResult.rows[0];

    const driverWalletResult = await client.query(
      `
      SELECT *
      FROM wallets
      WHERE user_id = $1
        AND currency = 'RWF'
      FOR UPDATE
      `,
      [driverUserId]
    );

    if (driverWalletResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    const driverWallet = driverWalletResult.rows[0];

    const stationWalletResult = await client.query(
      `
      SELECT *
      FROM wallets
      WHERE id = $1
        AND currency = 'RWF'
      FOR UPDATE
      `,
      [branch.station_wallet_id]
    );

    if (stationWalletResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Station wallet not found",
      });
    }

    const stationWallet = stationWalletResult.rows[0];

    if (driverWallet.id === stationWallet.id) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Cannot pay your own station wallet",
      });
    }

    if (Number(driverWallet.balance) < paymentAmount) {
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
      [paymentAmount, driverWallet.id]
    );

    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, stationWallet.id]
    );

    const transactionReference = await createUniqueTransactionReference(client);

    const transactionMetadata = {
      branch_id: branch.branch_id,
      branch_code: branch.branch_code,
      branch_name: branch.branch_name,
      company_name: branch.company_name,
      fuel_type: normalizedFuelType,
      payment_method: "manual",
    };

    const txnResult = await client.query(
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
        driverWallet.id,
        stationWallet.id,
        paymentAmount,
        "fuel_payment",
        "completed",
        transactionReference,
        idempotency_key,
        transactionMetadata,
      ]
    );

    const transaction = txnResult.rows[0];

    const fuelPaymentResult = await client.query(
      `
      INSERT INTO fuel_payments
      (
        driver_user_id,
        branch_id,
        station_wallet_id,
        transaction_id,
        amount,
        fuel_type,
        payment_method,
        status,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
      `,
      [
        driverUserId,
        branch.branch_id,
        stationWallet.id,
        transaction.id,
        paymentAmount,
        normalizedFuelType,
        "manual",
        "completed",
        {
          branch_code: branch.branch_code,
          branch_name: branch.branch_name,
          company_name: branch.company_name,
          transaction_reference: transaction.reference,
        },
      ]
    );

    const fuelPayment = fuelPaymentResult.rows[0];

    await createNotification({
      client,
      userId: driverUserId,
      title: "Fuel payment successful",
      message: `You paid ${paymentAmount} RWF to ${branch.branch_name}.`,
      type: "fuel_payment_successful",
      metadata: {
        fuel_payment_id: fuelPayment.id,
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        branch_id: branch.branch_id,
        branch_code: branch.branch_code,
        amount: paymentAmount,
        fuel_type: normalizedFuelType,
        payment_method: "manual",
      },
    });

    const receiverUserIds = [
      branch.owner_user_id,
      stationWallet.user_id,
    ].filter(Boolean);

    const uniqueReceiverUserIds = [...new Set(receiverUserIds)].filter(
      (receiverUserId) => receiverUserId !== driverUserId
    );

    for (const receiverUserId of uniqueReceiverUserIds) {
      await createNotification({
        client,
        userId: receiverUserId,
        title: "Fuel payment received",
        message: `${branch.branch_name} received ${paymentAmount} RWF fuel payment.`,
        type: "fuel_payment_received",
        metadata: {
          fuel_payment_id: fuelPayment.id,
          transaction_id: transaction.id,
          transaction_reference: transaction.reference,
          branch_id: branch.branch_id,
          branch_code: branch.branch_code,
          amount: paymentAmount,
          fuel_type: normalizedFuelType,
          payment_method: "manual",
        },
      });
    }

    await client.query("COMMIT");

    await logAuditEvent({
      userId: driverUserId,
      action: "FUEL_PAYMENT_MANUAL_SUCCESS",
      req,
      metadata: {
        amount: paymentAmount,
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        idempotency_key,
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        fuel_payment_id: fuelPayment.id,
      },
    });

    res.json({
      message: "Fuel payment successful",
      transaction: {
        id: transaction.id,
        reference: transaction.reference,
        amount: paymentAmount,
        type: transaction.type,
        status: transaction.status,
        created_at: transaction.created_at,
      },
      fuel_payment: {
        id: fuelPayment.id,
        branch_name: branch.branch_name,
        branch_code: branch.branch_code,
        company_name: branch.company_name,
        location: branch.location,
        district: branch.district,
        amount: paymentAmount,
        fuel_type: normalizedFuelType,
        payment_method: "manual",
        status: fuelPayment.status || "completed",
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        created_at: fuelPayment.created_at || transaction.created_at,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Pay fuel manual error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};


// QR Payments
const payFuelRequest = async (req, res) => {
  const client = await pool.connect();

  try {
    const driverUserId = req.user.userId;

    const rawRequestId =
      req.params.requestId ||
      req.params.id ||
      req.params.fuelRequestId ||
      req.params.request_id;

    const cleanRequestId =
      typeof rawRequestId === "string" ? rawRequestId.trim() : "";

    const { transaction_pin, idempotency_key } = req.body;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!cleanRequestId || !uuidRegex.test(cleanRequestId)) {
      return res.status(400).json({
        message: "Invalid fuel request ID",
      });
    }

    if (!transaction_pin || !idempotency_key) {
      return res.status(400).json({
        message: "Transaction PIN and idempotency key are required",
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
      [driverUserId]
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

    const requestResult = await client.query(
      `
      SELECT
        fuel_payment_requests.id,
        fuel_payment_requests.branch_id,
        fuel_payment_requests.attendant_id,
        fuel_payment_requests.amount,
        fuel_payment_requests.fuel_type,
        fuel_payment_requests.pump_number,
        fuel_payment_requests.status,
        fuel_payment_requests.expires_at,

        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.wallet_id AS station_wallet_id,

        gas_companies.name AS company_name,
        gas_companies.owner_user_id
      FROM fuel_payment_requests
      JOIN gas_station_branches
        ON fuel_payment_requests.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE fuel_payment_requests.id = $1
      FOR UPDATE
      `,
      [cleanRequestId]
    );

    if (requestResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Fuel payment request not found",
      });
    }

    const fuelRequest = requestResult.rows[0];

    if (fuelRequest.status !== "pending") {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: `Fuel payment request is already ${fuelRequest.status}`,
      });
    }

    if (
      fuelRequest.expires_at &&
      new Date(fuelRequest.expires_at) < new Date()
    ) {
      await client.query(
        `
        UPDATE fuel_payment_requests
        SET status = 'expired',
            updated_at = now()
        WHERE id = $1
        `,
        [cleanRequestId]
      );

      await client.query("COMMIT");

      return res.status(400).json({
        message: "Fuel payment request expired",
      });
    }

    const paymentAmount = Number(fuelRequest.amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Invalid fuel payment amount",
      });
    }

    const driverWalletResult = await client.query(
      `
      SELECT *
      FROM wallets
      WHERE user_id = $1
        AND currency = 'RWF'
      FOR UPDATE
      `,
      [driverUserId]
    );

    if (driverWalletResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    const driverWallet = driverWalletResult.rows[0];

    const stationWalletResult = await client.query(
      `
      SELECT *
      FROM wallets
      WHERE id = $1
        AND currency = 'RWF'
      FOR UPDATE
      `,
      [fuelRequest.station_wallet_id]
    );

    if (stationWalletResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Station wallet not found",
      });
    }

    const stationWallet = stationWalletResult.rows[0];

    if (driverWallet.id === stationWallet.id) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Cannot pay your own station wallet",
      });
    }

    if (Number(driverWallet.balance) < paymentAmount) {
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
      [paymentAmount, driverWallet.id]
    );

    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, stationWallet.id]
    );

    const transactionReference = await createUniqueTransactionReference(client);

    const txnResult = await client.query(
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
        driverWallet.id,
        stationWallet.id,
        paymentAmount,
        "fuel_payment",
        "completed",
        transactionReference,
        idempotency_key,
        {
          branch_id: fuelRequest.branch_id,
          branch_code: fuelRequest.branch_code,
          branch_name: fuelRequest.branch_name,
          company_name: fuelRequest.company_name,
          fuel_type: fuelRequest.fuel_type,
          pump_number: fuelRequest.pump_number,
          payment_method: "qr",
          fuel_request_id: fuelRequest.id,
        },
      ]
    );

    const transaction = txnResult.rows[0];

    await client.query(
      `
      UPDATE fuel_payment_requests
      SET status = 'paid',
          paid_by_user_id = $1,
          paid_transaction_id = $2,
          paid_at = now(),
          updated_at = now()
      WHERE id = $3
      `,
      [driverUserId, transaction.id, cleanRequestId]
    );

    const fuelPaymentResult = await client.query(
      `
      INSERT INTO fuel_payments
      (
        driver_user_id,
        branch_id,
        station_wallet_id,
        fuel_request_id,
        transaction_id,
        amount,
        fuel_type,
        payment_method,
        status,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
      `,
      [
        driverUserId,
        fuelRequest.branch_id,
        stationWallet.id,
        fuelRequest.id,
        transaction.id,
        paymentAmount,
        fuelRequest.fuel_type,
        "qr",
        "completed",
        {
          branch_code: fuelRequest.branch_code,
          branch_name: fuelRequest.branch_name,
          company_name: fuelRequest.company_name,
          pump_number: fuelRequest.pump_number,
          transaction_reference: transaction.reference,
        },
      ]
    );

    const fuelPayment = fuelPaymentResult.rows[0];

    await createNotification({
      client,
      userId: driverUserId,
      title: "Fuel payment successful",
      message: `You paid ${paymentAmount} RWF to ${fuelRequest.branch_name}.`,
      type: "fuel_payment_successful",
      metadata: {
        fuel_payment_id: fuelPayment.id,
        fuel_request_id: fuelRequest.id,
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        branch_id: fuelRequest.branch_id,
        branch_code: fuelRequest.branch_code,
        amount: paymentAmount,
        fuel_type: fuelRequest.fuel_type,
        payment_method: "qr",
      },
    });

    const qrReceiverUserIds = [
      fuelRequest.owner_user_id,
      stationWallet.user_id,
    ].filter(Boolean);

    const uniqueQrReceiverUserIds = [
      ...new Set(qrReceiverUserIds),
    ].filter((receiverUserId) => receiverUserId !== driverUserId);

    for (const receiverUserId of uniqueQrReceiverUserIds) {
      await createNotification({
        client,
        userId: receiverUserId,
        title: "Fuel payment received",
        message: `${fuelRequest.branch_name} received ${paymentAmount} RWF fuel payment.`,
        type: "fuel_payment_received",
        metadata: {
          fuel_payment_id: fuelPayment.id,
          fuel_request_id: fuelRequest.id,
          transaction_id: transaction.id,
          transaction_reference: transaction.reference,
          branch_id: fuelRequest.branch_id,
          branch_code: fuelRequest.branch_code,
          amount: paymentAmount,
          fuel_type: fuelRequest.fuel_type,
          payment_method: "qr",
        },
      });
    }

    await client.query("COMMIT");

    await logAuditEvent({
      userId: driverUserId,
      action: "FUEL_PAYMENT_QR_SUCCESS",
      req,
      metadata: {
        amount: paymentAmount,
        branch_code: fuelRequest.branch_code,
        branch_name: fuelRequest.branch_name,
        fuel_request_id: fuelRequest.id,
        idempotency_key,
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        fuel_payment_id: fuelPayment.id,
      },
    });

    res.json({
      message: "Fuel payment successful",
      transaction: {
        id: transaction.id,
        reference: transaction.reference,
        amount: paymentAmount,
        type: transaction.type,
        status: transaction.status,
        created_at: transaction.created_at,
      },
      fuel_payment: {
        id: fuelPayment.id,
        branch_name: fuelRequest.branch_name,
        branch_code: fuelRequest.branch_code,
        company_name: fuelRequest.company_name,
        location: fuelRequest.location,
        district: fuelRequest.district,
        amount: paymentAmount,
        fuel_type: fuelRequest.fuel_type,
        payment_method: "qr",
        status: fuelPayment.status || "completed",
        transaction_id: transaction.id,
        transaction_reference: transaction.reference,
        created_at: fuelPayment.created_at || transaction.created_at,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Pay fuel request error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};


module.exports = {
  getBranchByCode,
  payFuelManual,
  payFuelRequest,
  getMyFuelPayments,
};








