const bcrypt = require("bcrypt");
const pool = require("../config/db");
const { createNotification } = require("../services/notificationService");
const logAuditEvent = require("../utils/auditLogger");
const { get } = require("../routes/authRoutes");

const getBranchByCode = async (req, res) => {
  try {
    const { branchCode } = req.params;

    if (!branchCode) {
      return res.status(400).json({
        message: "Branch code is required",
      });
    }

    const result = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.is_active,
        gas_station_branches.wallet_id,
        gas_companies.id AS company_id,
        gas_companies.name AS company_name
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
        AND gas_station_branches.is_active = TRUE
        AND gas_companies.is_active = TRUE
      `,
      [branchCode.toUpperCase()]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    res.json({
      message: "Gas station branch found",
      branch: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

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
        : null;

    if (normalizedFuelType && !allowedFuelTypes.includes(normalizedFuelType)) {
      return res.status(400).json({
        message: "Invalid fuel type",
      });
    }

    await client.query("BEGIN");

    // Prevent duplicate payment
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

    // Verify transaction PIN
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

    // Find station branch
    const branchResult = await client.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.wallet_id AS station_wallet_id,
        gas_companies.name AS company_name
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE gas_station_branches.branch_code = $1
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

    // Lock driver wallet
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
        message: "Driver wallet not found",
      });
    }

    const driverWallet = driverWalletResult.rows[0];

    // Lock station wallet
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

    // Deduct driver
    await client.query(
      `
      UPDATE wallets
      SET balance = balance - $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, driverWallet.id]
    );

    // Credit station
    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, stationWallet.id]
    );

    // Record transaction
    const txnResult = await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        idempotency_key,
        metadata,
        processed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, now())
      RETURNING *
      `,
      [
        driverWallet.id,
        stationWallet.id,
        paymentAmount,
        "fuel_payment",
        "completed",
        idempotency_key,
        {
          branch_id: branch.branch_id,
          branch_code: branch.branch_code,
          branch_name: branch.branch_name,
          company_name: branch.company_name,
          fuel_type: normalizedFuelType,
          payment_method: "manual",
        },
      ]
    );

    const transaction = txnResult.rows[0];

    // Record fuel payment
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
        },
      ]
    );

    const fuelPayment = fuelPaymentResult.rows[0];

    // Driver notification
    await createNotification({
      client,
      userId: driverUserId,
      title: "Fuel payment successful",
      message: `You paid ${paymentAmount} RWF to ${branch.branch_name}.`,
      type: "fuel_payment",
      metadata: {
        amount: paymentAmount,
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        transaction_id: transaction.id,
        fuel_payment_id: fuelPayment.id,
      },
    });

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
        fuel_payment_id: fuelPayment.id,
      },
    });

    res.json({
      message: "Fuel payment successful",
      transaction: {
        id: transaction.id,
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
        amount: paymentAmount,
        fuel_type: normalizedFuelType,
        payment_method: "manual",
      },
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



// QR PAYMENT 

const createFuelPaymentRequest = async (req, res) => {
  try {
    const userId = req.user.userId;

    const {
      branch_code,
      amount,
      fuel_type,
      pump_number,
    } = req.body;

    if (!branch_code || !amount || !fuel_type) {
      return res.status(400).json({
        message: "Branch code, amount and fuel type are required",
      });
    }

    const normalizedBranchCode = branch_code.trim().toUpperCase();
    const paymentAmount = Number(amount);
    const normalizedFuelType = fuel_type.trim().toLowerCase();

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

    const allowedFuelTypes = ["petrol", "diesel"];

    if (!allowedFuelTypes.includes(normalizedFuelType)) {
      return res.status(400).json({
        message: "Invalid fuel type",
      });
    }

    const branchResult = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.wallet_id,
        gas_companies.name AS company_name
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
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    const branch = branchResult.rows[0];

    const attendantResult = await pool.query(
      `
      SELECT id
      FROM station_attendants
      WHERE user_id = $1
        AND branch_id = $2
        AND is_active = TRUE
      `,
      [userId, branch.branch_id]
    );

    const attendantId =
      attendantResult.rows.length > 0 ? attendantResult.rows[0].id : null;

    const requestResult = await pool.query(
      `
      INSERT INTO fuel_payment_requests
      (
        branch_id,
        attendant_id,
        amount,
        fuel_type,
        pump_number,
        status,
        expires_at,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, 'pending', now() + interval '30 minutes', $6)
      RETURNING *
      `,
      [
        branch.branch_id,
        attendantId,
        paymentAmount,
        normalizedFuelType,
        pump_number || null,
        {
          branch_code: branch.branch_code,
          branch_name: branch.branch_name,
          company_name: branch.company_name,
        },
      ]
    );

    const fuelRequest = requestResult.rows[0];

    res.status(201).json({
      message: "Fuel payment request created",
      fuel_request: {
        id: fuelRequest.id,
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
        amount: fuelRequest.amount,
        fuel_type: fuelRequest.fuel_type,
        pump_number: fuelRequest.pump_number,
        status: fuelRequest.status,
        expires_at: fuelRequest.expires_at,
      },
      qr_payload: {
        fuel_request_id: fuelRequest.id,
      },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
      


///



// Scan QR BY the driver

const getFuelPaymentRequestById = async (req, res) => {
  try {
    const { requestId } = req.params;

    // Validate UUID format for requestId

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(requestId)) {
      return res.status(400).json({
        message: "Invalid fuel request ID",
      });
    }

    if (!requestId) {
      return res.status(400).json({
        message: "Fuel request ID is required",
      });
    }

    const result = await pool.query(
      `
      SELECT
        fuel_payment_requests.id,
        fuel_payment_requests.amount,
        fuel_payment_requests.fuel_type,
        fuel_payment_requests.pump_number,
        fuel_payment_requests.status,
        fuel_payment_requests.expires_at,
        fuel_payment_requests.created_at,

        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,

        gas_companies.name AS company_name
      FROM fuel_payment_requests
      JOIN gas_station_branches
        ON fuel_payment_requests.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE fuel_payment_requests.id = $1
      `,
      [requestId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Fuel payment request not found",
      });
    }

    const request = result.rows[0];

    if (request.status !== "pending") {
      return res.status(400).json({
        message: `Fuel payment request is already ${request.status}`,
        fuel_request: request,
      });
    }

    if (request.expires_at && new Date(request.expires_at) < new Date()) {
      return res.status(400).json({
        message: "Fuel payment request has expired",
        fuel_request: request,
      });
    }

    res.json({
      message: "Fuel payment request found",
      fuel_request: request,
    });
  } catch (error) {
    console.error("Get fuel request error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



//
const payFuelRequest = async (req, res) => {
  const client = await pool.connect();

  try {
    const driverUserId = req.user.userId;
    const { requestId } = req.params;

    const {
      transaction_pin,
      idempotency_key,
    } = req.body;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(requestId)) {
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

    // Prevent duplicate payment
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

    // Verify transaction PIN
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

    // Lock fuel request
    const requestResult = await client.query(
      `
      SELECT
        fuel_payment_requests.*,

        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.wallet_id AS station_wallet_id,

        gas_companies.name AS company_name
      FROM fuel_payment_requests
      JOIN gas_station_branches
        ON fuel_payment_requests.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE fuel_payment_requests.id = $1
      FOR UPDATE
      `,
      [requestId]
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
        SET status = 'expired'
        WHERE id = $1
        `,
        [requestId]
      );

      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Fuel payment request has expired",
      });
    }

    const paymentAmount = Number(fuelRequest.amount);

    // Lock driver wallet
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
        message: "Driver wallet not found",
      });
    }

    const driverWallet = driverWalletResult.rows[0];

    // Lock station wallet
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

    // Deduct driver wallet
    await client.query(
      `
      UPDATE wallets
      SET balance = balance - $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, driverWallet.id]
    );

    // Credit station wallet
    await client.query(
      `
      UPDATE wallets
      SET balance = balance + $1,
          updated_at = now()
      WHERE id = $2
      `,
      [paymentAmount, stationWallet.id]
    );

    // Create transaction
    const txnResult = await client.query(
      `
      INSERT INTO transactions
      (
        wallet_id,
        related_wallet_id,
        amount,
        type,
        status,
        idempotency_key,
        metadata,
        processed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, now())
      RETURNING *
      `,
      [
        driverWallet.id,
        stationWallet.id,
        paymentAmount,
        "fuel_payment",
        "completed",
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

    // Mark request as paid
    await client.query(
      `
      UPDATE fuel_payment_requests
      SET status = 'paid',
          paid_by_user_id = $1,
          paid_transaction_id = $2,
          paid_at = now()
      WHERE id = $3
      `,
      [driverUserId, transaction.id, requestId]
    );

    // Create fuel payment record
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
        },
      ]
    );

    const fuelPayment = fuelPaymentResult.rows[0];

    // Notify driver
    await createNotification({
      client,
      userId: driverUserId,
      title: "Fuel payment successful",
      message: `You paid ${paymentAmount} RWF to ${fuelRequest.branch_name}.`,
      type: "fuel_payment",
      metadata: {
        amount: paymentAmount,
        branch_code: fuelRequest.branch_code,
        branch_name: fuelRequest.branch_name,
        transaction_id: transaction.id,
        fuel_payment_id: fuelPayment.id,
        payment_method: "qr",
      },
    });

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
        fuel_payment_id: fuelPayment.id,
      },
    });

    res.json({
      message: "Fuel request payment successful",
      transaction: {
        id: transaction.id,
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
        amount: paymentAmount,
        fuel_type: fuelRequest.fuel_type,
        pump_number: fuelRequest.pump_number,
        payment_method: "qr",
        fuel_request_id: fuelRequest.id,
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

//


///


///fuel history for drivers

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

        transactions.id AS transaction_id,
        transactions.status AS transaction_status,

        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,

        gas_companies.name AS company_name
      FROM fuel_payments
      JOIN transactions
        ON fuel_payments.transaction_id = transactions.id
      JOIN gas_station_branches
        ON fuel_payments.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE fuel_payments.driver_user_id = $1
      ORDER BY fuel_payments.created_at DESC
      `,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Get my fuel payments error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
//





//Station sides sales Report 


const getStationFuelSales = async (req, res) => {
  try {
    const { branchCode } = req.params;
    const { start_date, end_date } = req.query;

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const branchResult = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_companies.name AS company_name
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
      `,
      [normalizedBranchCode]
    );

    if (branchResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    const branch = branchResult.rows[0];


    let dateFilter = "";
    const queryParams = [branch.branch_id];

    if (start_date && end_date) {
      dateFilter = `
        AND fuel_payments.created_at >= $2
        AND fuel_payments.created_at < $3
      `;

      queryParams.push(start_date, end_date);
    }

    const summaryResult = await pool.query(
      `
      SELECT
        COUNT(*) AS total_transactions,
        COALESCE(SUM(amount), 0) AS total_amount,
        COALESCE(SUM(CASE WHEN payment_method = 'qr' THEN amount ELSE 0 END), 0) AS qr_total,
        COALESCE(SUM(CASE WHEN payment_method = 'manual' THEN amount ELSE 0 END), 0) AS manual_total,
        COALESCE(SUM(CASE WHEN fuel_type = 'petrol' THEN amount ELSE 0 END), 0) AS petrol_total,
        COALESCE(SUM(CASE WHEN fuel_type = 'diesel' THEN amount ELSE 0 END), 0) AS diesel_total
      FROM fuel_payments
      WHERE branch_id = $1
      ${dateFilter}
      `,
      queryParams
    );

    const paymentsResult = await pool.query(
      `
      SELECT
        fuel_payments.id,
        fuel_payments.amount,
        fuel_payments.fuel_type,
        fuel_payments.payment_method,
        fuel_payments.status,
        fuel_payments.created_at,
        transactions.id AS transaction_id
      FROM fuel_payments
      JOIN transactions
        ON fuel_payments.transaction_id = transactions.id
      WHERE fuel_payments.branch_id = $1
      ${dateFilter}
      ORDER BY fuel_payments.created_at DESC
      LIMIT 100
      `,
      queryParams
    );

    res.json({
      branch,
      summary: summaryResult.rows[0],
      payments: paymentsResult.rows,
    });
  } catch (error) {
    console.error("Get station fuel sales error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};


/// fuel request/QR history API
const getStationFuelRequests = async (req, res) => {
  try {
    const { branchCode } = req.params;
    
    const { status } = req.query;

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const branchResult = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_companies.name AS company_name
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
      `,
      [normalizedBranchCode]
    );

    if (branchResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    const branch = branchResult.rows[0];

    const allowedStatuses = ["pending", "paid", "cancelled", "expired"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid request status",
      });
    }

    const requestsResult = await pool.query(
      `
      SELECT
        fuel_payment_requests.id,
        fuel_payment_requests.amount,
        fuel_payment_requests.fuel_type,
        fuel_payment_requests.pump_number,
        fuel_payment_requests.status,
        fuel_payment_requests.expires_at,
        fuel_payment_requests.paid_by_user_id,
        fuel_payment_requests.paid_transaction_id,
        fuel_payment_requests.created_at,
        fuel_payment_requests.paid_at,

        station_attendants.id AS attendant_id,
        users.full_name AS attendant_name
      FROM fuel_payment_requests
      LEFT JOIN station_attendants
        ON fuel_payment_requests.attendant_id = station_attendants.id
      LEFT JOIN users
        ON station_attendants.user_id = users.id
      WHERE fuel_payment_requests.branch_id = $1
        AND ($2::fuel_request_status IS NULL OR fuel_payment_requests.status = $2::fuel_request_status)
      ORDER BY fuel_payment_requests.created_at DESC
      LIMIT 200
      `,
      [branch.branch_id, status || null]
    );

    res.json({
      branch,
      requests: requestsResult.rows,
    });
  } catch (error) {
    console.error("Get station fuel requests error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

// cancel fuel request by station attendant made by any mistake 
const cancelFuelPaymentRequest = async (req, res) => {
  const client = await pool.connect();

  try {
    const userId = req.user.userId;
    const { requestId } = req.params;
    const { reason } = req.body;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(requestId)) {
      return res.status(400).json({
        message: "Invalid fuel request ID",
      });
    }

    await client.query("BEGIN");

    const requestResult = await client.query(
      `
      SELECT
        fuel_payment_requests.id,
        fuel_payment_requests.status,
        fuel_payment_requests.branch_id,
        fuel_payment_requests.attendant_id,
        fuel_payment_requests.metadata,
        gas_station_branches.branch_code
      FROM fuel_payment_requests
      JOIN gas_station_branches
        ON fuel_payment_requests.branch_id = gas_station_branches.id
      WHERE fuel_payment_requests.id = $1
      FOR UPDATE
      `,
      [requestId]
    );

    if (requestResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Fuel payment request not found",
      });
    }

    const request = requestResult.rows[0];

    if (request.status !== "pending") {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: `Only pending requests can be cancelled. Current status is ${request.status}`,
      });
    }

    const accessResult = await client.query(
      `
      SELECT
        users.role,
        gas_companies.owner_user_id,
        station_attendants.id AS attendant_id
        station_attendants.role AS station_role
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      CROSS JOIN users
      LEFT JOIN station_attendants
        ON station_attendants.branch_id = gas_station_branches.id
        AND station_attendants.user_id = users.id
        AND station_attendants.is_active = TRUE
      WHERE gas_station_branches.id = $1
        AND users.id = $2
      `,
      [request.branch_id, userId]
    );

    if (accessResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have access to this station",
      });
    }



    // attendant can only cancel if they created the request, admin and company owner can cancel any request in their station
    const attendantOwnershipResult = await client.query(
      `
      SELECT station_attendants.id
      FROM station_attendants
      WHERE station_attendants.user_id = $1
        AND station_attendants.branch_id = $2
        AND station_attendants.is_active = TRUE
      `,
      [userId, request.branch_id]
    );

    const currentAttendantId =
      attendantOwnershipResult.rows.length > 0
        ? attendantOwnershipResult.rows[0].id
        : null;
    //

    const access = accessResult.rows[0];

    const isAdmin = access.role === "admin";
    const isOwner = access.owner_user_id === userId;
    const isManager = access.station_role === "branch_manager";
    const isAttendant = access.station_role === "attendant";

    const attendantCreatedRequest =
      currentAttendantId && request.attendant_id === currentAttendantId;

    if (
      !isAdmin &&
      !isOwner &&
      !isManager &&
      !(isAttendant && attendantCreatedRequest)
    ) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have permission to cancel this request",
      });
    }

    const updatedResult = await client.query(
      `
      UPDATE fuel_payment_requests
      SET status = 'cancelled',
          metadata = metadata || $2::jsonb
      WHERE id = $1
      RETURNING *
      `,
      [
        requestId,
        JSON.stringify({
          cancelled_by_user_id: userId,
          cancelled_at: new Date().toISOString(),
          cancellation_reason: reason || "No reason provided",
        }),
      ]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId,
      action: "FUEL_REQUEST_CANCELLED",
      req,
      metadata: {
        fuel_request_id: requestId,
        branch_code: request.branch_code,
        reason: reason || "No reason provided",
      },
    });

    res.json({
      message: "Fuel payment request cancelled successfully",
      fuel_request: updatedResult.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Cancel fuel request error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};
//





// expire pending request function 
const expirePendingFuelRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `
      UPDATE fuel_payment_requests
      SET status = 'expired',
          metadata = metadata || $1::jsonb
      WHERE status = 'pending'
        AND expires_at IS NOT NULL
        AND expires_at < now()
      RETURNING
        id,
        amount,
        fuel_type,
        pump_number,
        status,
        expires_at,
        created_at,
        metadata
      `,
      [
        JSON.stringify({
          expired_by_system: true,
          expired_at: new Date().toISOString(),
        }),
      ]
    );

    res.json({
      message: "Expired pending fuel requests updated",
      expired_count: result.rows.length,
      expired_requests: result.rows,
    });
  } catch (error) {
    console.error("Expire pending fuel requests error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
//

//

const assignStationStaffByEmail = async (req, res) => {
  const client = await pool.connect();

  try {
    const currentUserId = req.user.userId;
    const { branchCode } = req.params;
    const { email, role } = req.body;

    if (!branchCode) {
      return res.status(400).json({
        message: "Branch code is required",
      });
    }

    if (!email || !role) {
      return res.status(400).json({
        message: "Email and role are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role.trim().toLowerCase();
    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const allowedRoles = ["attendant", "branch_manager"];

    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({
        message: "Invalid staff role",
      });
    }

    await client.query("BEGIN");

    const branchResult = await client.query(
      `
      SELECT
          
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_code,
        gas_station_branches.branch_name,
        gas_companies.owner_user_id,
        gas_companies.name AS company_name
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

    // Check current user's permission
    const accessResult = await client.query(
      `
      SELECT
        users.role AS system_role,
        station_attendants.role AS station_role
      FROM users
      LEFT JOIN station_attendants
        ON station_attendants.user_id = users.id
        AND station_attendants.branch_id = $2
        AND station_attendants.is_active = TRUE
      WHERE users.id = $1
      `,
      [currentUserId, branch.branch_id]
    );

    const access = accessResult.rows[0];

    const isAdmin = access?.system_role === "admin";
    const isOwner = branch.owner_user_id === currentUserId;
    const isBranchManager = access?.station_role === "branch_manager";

    if (!isAdmin && !isOwner && !isBranchManager) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have permission to assign station staff",
      });
    }

    // Branch managers should only be allowed to add attendants, not other managers
    if (isBranchManager && !isAdmin && !isOwner && normalizedRole === "branch_manager") {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "Branch managers cannot assign other branch managers",
      });
    }

    // Find staff user by email
    const staffUserResult = await client.query(
      `
      SELECT id, full_name, email
      FROM users
      WHERE LOWER(email) = $1
        AND is_active = TRUE
      `,
      [normalizedEmail]
    );

    if (staffUserResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "No active user found with this email",
      });
    }

    const staffUser = staffUserResult.rows[0];

    // Prevent assigning yourself as staff if you are already owner/admin not necessary, but okay to allow.
    const staffResult = await client.query(
      `
      INSERT INTO station_attendants (
        branch_id,
        user_id,
        role,
        is_active
      )
      VALUES ($1, $2, $3, TRUE)
      ON CONFLICT (branch_id, user_id)
      DO UPDATE SET
        role = EXCLUDED.role,
        is_active = TRUE
      RETURNING id, branch_id, user_id, role, is_active, created_at
      `,
      [branch.branch_id, staffUser.id, normalizedRole]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId: currentUserId,
      action: "STATION_STAFF_ASSIGNED",
      req,
      metadata: {
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
        staff_user_id: staffUser.id,
        staff_email: staffUser.email,
        role: normalizedRole,
      },
    });

    res.status(201).json({
      message: "Station staff assigned successfully",
      staff: {
        ...staffResult.rows[0],
        full_name: staffUser.full_name,
        email: staffUser.email,
      },
      branch: {
        branch_id: branch.branch_id,
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Assign station staff error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};
       
// list station branch by branch 
const getStationStaff = async (req, res) => {
  try {
    const { branchCode } = req.params;
    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const result = await pool.query(
      `
      SELECT
        station_attendants.id,
        station_attendants.role,
        station_attendants.is_active,
        station_attendants.created_at,

        users.id AS user_id,
        users.full_name,
        users.email,
        users.phone_number,

        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,

        gas_companies.name AS company_name
      FROM station_attendants
      JOIN users
        ON station_attendants.user_id = users.id
      JOIN gas_station_branches
        ON station_attendants.branch_id = gas_station_branches.id
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
      ORDER BY station_attendants.role, users.full_name
      `,
      [normalizedBranchCode]
    );

    res.json({
      staff: result.rows,
    });
  } catch (error) {
    console.error("Get station staff error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
//



//DEACTIVATE STATION STAFF API - not deleting staff, just marking them as inactive, and they won't be able to perform attendant actions until reactivated by admin/owner/manager. This is to prevent issues with historical data integrity if we were to delete records, and also allows for easy reactivation if someone leaves and then comes back.

const deactivateStationStaff = async (req, res) => {
  const client = await pool.connect();

  try {
    const currentUserId = req.user.userId;
    const { branchCode, staffId } = req.params;

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    await client.query("BEGIN");

    const branchResult = await client.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_code,
        gas_station_branches.branch_name,
        gas_companies.owner_user_id,
        gas_companies.name AS company_name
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

    const accessResult = await client.query(
      `
      SELECT
        users.role AS system_role,
        station_attendants.role AS station_role
      FROM users
      LEFT JOIN station_attendants
        ON station_attendants.user_id = users.id
        AND station_attendants.branch_id = $2
        AND station_attendants.is_active = TRUE
      WHERE users.id = $1
      `,
      [currentUserId, branch.branch_id]
    );

    const access = accessResult.rows[0];

    const isAdmin = access?.system_role === "admin";
    const isOwner = branch.owner_user_id === currentUserId;
    const isBranchManager = access?.station_role === "branch_manager";

    if (!isAdmin && !isOwner && !isBranchManager) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have permission to deactivate station staff",
      });
    }

    const staffResult = await client.query(
      `
      SELECT
        station_attendants.id,
        station_attendants.branch_id,
        station_attendants.user_id,
        station_attendants.role,
        station_attendants.is_active,
        users.full_name,
        users.email
      FROM station_attendants
      JOIN users
        ON station_attendants.user_id = users.id
      WHERE station_attendants.id = $1
        AND station_attendants.branch_id = $2
      FOR UPDATE
      `,
      [staffId, branch.branch_id]
    );

    if (staffResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Station staff not found for this branch",
      });
    }

    const staff = staffResult.rows[0];

    if (!staff.is_active) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Station staff is already inactive",
      });
    }

    if (staff.user_id === currentUserId && !isAdmin) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "You cannot deactivate yourself",
      });
    }

    if (isBranchManager && !isAdmin && !isOwner && staff.role === "branch_manager") {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "Branch managers cannot deactivate other branch managers",
      });
    }

    const updatedResult = await client.query(
      `
      UPDATE station_attendants
      SET is_active = FALSE
      WHERE id = $1
      RETURNING id, branch_id, user_id, role, is_active, created_at
      `,
      [staffId]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId: currentUserId,
      action: "STATION_STAFF_DEACTIVATED",
      req,
      metadata: {
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
        staff_id: staff.id,
        staff_user_id: staff.user_id,
        staff_email: staff.email,
        staff_role: staff.role,
      },
    });

    res.json({
      message: "Station staff deactivated successfully",
      staff: {
        ...updatedResult.rows[0],
        full_name: staff.full_name,
        email: staff.email,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Deactivate station staff error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};
//

// Reactivate
const reactivateStationStaff = async (req, res) => {
  const client = await pool.connect();

  try {
    const currentUserId = req.user.userId;
    const { branchCode, staffId } = req.params;

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    await client.query("BEGIN");

    const branchResult = await client.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_code,
        gas_station_branches.branch_name,
        gas_companies.owner_user_id,
        gas_companies.name AS company_name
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

    const accessResult = await client.query(
      `
      SELECT
        users.role AS system_role,
        station_attendants.role AS station_role
      FROM users
      LEFT JOIN station_attendants
        ON station_attendants.user_id = users.id
        AND station_attendants.branch_id = $2
        AND station_attendants.is_active = TRUE
      WHERE users.id = $1
      `,
      [currentUserId, branch.branch_id]
    );

    const access = accessResult.rows[0];

    const isAdmin = access?.system_role === "admin";
    const isOwner = branch.owner_user_id === currentUserId;
    const isBranchManager = access?.station_role === "branch_manager";

    if (!isAdmin && !isOwner && !isBranchManager) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have permission to reactivate station staff",
      });
    }

    const staffResult = await client.query(
      `
      SELECT
        station_attendants.id,
        station_attendants.branch_id,
        station_attendants.user_id,
        station_attendants.role,
        station_attendants.is_active,
        users.full_name,
        users.email
      FROM station_attendants
      JOIN users
        ON station_attendants.user_id = users.id
      WHERE station_attendants.id = $1
        AND station_attendants.branch_id = $2
      FOR UPDATE
      `,
      [staffId, branch.branch_id]
    );

    if (staffResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Station staff not found for this branch",
      });
    }

    const staff = staffResult.rows[0];

    if (staff.is_active) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Station staff is already active",
      });
    }

    if (isBranchManager && !isAdmin && !isOwner && staff.role === "branch_manager") {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "Branch managers cannot reactivate other branch managers",
      });
    }

    const updatedResult = await client.query(
      `
      UPDATE station_attendants
      SET is_active = TRUE
      WHERE id = $1
      RETURNING id, branch_id, user_id, role, is_active, created_at
      `,
      [staffId]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId: currentUserId,
      action: "STATION_STAFF_REACTIVATED",
      req,
      metadata: {
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
        staff_id: staff.id,
        staff_user_id: staff.user_id,
        staff_email: staff.email,
        staff_role: staff.role,
      },
    });

    res.json({
      message: "Station staff reactivated successfully",
      staff: {
        ...updatedResult.rows[0],
        full_name: staff.full_name,
        email: staff.email,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Reactivate station staff error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
}; 

//




//

const updateStationStaffRole = async (req, res) => {
  const client = await pool.connect();

  try {
    const currentUserId = req.user.userId;
    const { branchCode, staffId } = req.params;
    const { role } = req.body;

    if (!role) {
      return res.status(400).json({
        message: "Role is required",
      });
    }

    const normalizedBranchCode = branchCode.trim().toUpperCase();
    const normalizedRole = role.trim().toLowerCase();

    const allowedRoles = ["attendant", "branch_manager"];

    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({
        message: "Invalid staff role",
      });
    }

    await client.query("BEGIN");

    const branchResult = await client.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_code,
        gas_station_branches.branch_name,
        gas_companies.owner_user_id,
        gas_companies.name AS company_name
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

    const accessResult = await client.query(
      `
      SELECT
        users.role AS system_role,
        station_attendants.role AS station_role
      FROM users
      LEFT JOIN station_attendants
        ON station_attendants.user_id = users.id
        AND station_attendants.branch_id = $2
        AND station_attendants.is_active = TRUE
      WHERE users.id = $1
      `,
      [currentUserId, branch.branch_id]
    );

    const access = accessResult.rows[0];

    const isAdmin = access?.system_role === "admin";
    const isOwner = branch.owner_user_id === currentUserId;
    const isBranchManager = access?.station_role === "branch_manager";

    if (!isAdmin && !isOwner && !isBranchManager) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You do not have permission to update station staff roles",
      });
    }

    const staffResult = await client.query(
      `
      SELECT
        station_attendants.id,
        station_attendants.branch_id,
        station_attendants.user_id,
        station_attendants.role,
        station_attendants.is_active,
        users.full_name,
        users.email
      FROM station_attendants
      JOIN users
        ON station_attendants.user_id = users.id
      WHERE station_attendants.id = $1
        AND station_attendants.branch_id = $2
      FOR UPDATE
      `,
      [staffId, branch.branch_id]
    );

    if (staffResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Station staff not found for this branch",
      });
    }

    const staff = staffResult.rows[0];

    if (!staff.is_active) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Cannot update role of inactive staff",
      });
    }

    if (staff.user_id === currentUserId && !isAdmin) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "You cannot change your own station role",
      });
    }

    // Branch managers have limited power:
    // - cannot promote anyone to branch_manager
    // - cannot change another branch_manager
    if (isBranchManager && !isAdmin && !isOwner) {
      if (normalizedRole === "branch_manager") {
        await client.query("ROLLBACK");

        return res.status(403).json({
          message: "Branch managers cannot promote staff to branch manager",
        });
      }

      if (staff.role === "branch_manager") {
        await client.query("ROLLBACK");

        return res.status(403).json({
          message: "Branch managers cannot change another branch manager",
        });
      }
    }

    if (staff.role === normalizedRole) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: `Staff is already ${normalizedRole}`,
      });
    }

    const updatedResult = await client.query(
      `
      UPDATE station_attendants
      SET role = $1
      WHERE id = $2
      RETURNING id, branch_id, user_id, role, is_active, created_at
      `,
      [normalizedRole, staffId]
    );

    await client.query("COMMIT");

    await logAuditEvent({
      userId: currentUserId,
      action: "STATION_STAFF_ROLE_UPDATED",
      req,
      metadata: {
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        company_name: branch.company_name,
        staff_id: staff.id,
        staff_user_id: staff.user_id,
        staff_email: staff.email,
        old_role: staff.role,
        new_role: normalizedRole,
      },
    });

    res.json({
      message: "Station staff role updated successfully",
      staff: {
        ...updatedResult.rows[0],
        full_name: staff.full_name,
        email: staff.email,
        old_role: staff.role,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update station staff role error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};


///

const getMyStations = async (req, res) => {
  try {
    const userId = req.user.userId;

    const userResult = await pool.query(
      `
      SELECT role
      FROM users
      WHERE id = $1
      `,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const systemRole = userResult.rows[0].role;

    let result;

    if (systemRole === "admin") {
      result = await pool.query(
        `
        SELECT
          gas_station_branches.id AS branch_id,
          gas_station_branches.branch_name,
          gas_station_branches.branch_code,
          gas_station_branches.location,
          gas_station_branches.district,
          gas_station_branches.is_active,

          gas_companies.id AS company_id,
          gas_companies.name AS company_name,

          'admin' AS access_role
        FROM gas_station_branches
        JOIN gas_companies
          ON gas_station_branches.company_id = gas_companies.id
        WHERE gas_station_branches.is_active = TRUE
          AND gas_companies.is_active = TRUE
        ORDER BY gas_companies.name, gas_station_branches.branch_name
        `
      );
    } else {
      result = await pool.query(
        `
        SELECT DISTINCT
          gas_station_branches.id AS branch_id,
          gas_station_branches.branch_name,
          gas_station_branches.branch_code,
          gas_station_branches.location,
          gas_station_branches.district,
          gas_station_branches.is_active,

          gas_companies.id AS company_id,
          gas_companies.name AS company_name,

          CASE
            WHEN gas_companies.owner_user_id = $1 THEN 'gas_company_owner'
            ELSE station_attendants.role
          END AS access_role
        FROM gas_station_branches
        JOIN gas_companies
          ON gas_station_branches.company_id = gas_companies.id
        LEFT JOIN station_attendants
          ON station_attendants.branch_id = gas_station_branches.id
          AND station_attendants.user_id = $1
          AND station_attendants.is_active = TRUE
        WHERE gas_station_branches.is_active = TRUE
          AND gas_companies.is_active = TRUE
          AND (
            gas_companies.owner_user_id = $1
            OR station_attendants.user_id = $1
          )
        ORDER BY gas_companies.name, gas_station_branches.branch_name
        `,
        [userId]
      );
    }

    res.json({
      stations: result.rows,
    });
  } catch (error) {
    console.error("Get my stations error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



// station dashboard 

const getStationDashboard = async (req, res) => {
  try {
    const { branchCode } = req.params;
    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const branchResult = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_companies.name AS company_name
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
      return res.status(404).json({
        message: "Gas station branch not found",
      });
    }

    const branch = branchResult.rows[0];

    const todaySalesResult = await pool.query(
      `
      SELECT
        COUNT(*) AS today_transaction_count,
        COALESCE(SUM(amount), 0) AS today_total_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'qr' THEN amount ELSE 0 END), 0) AS today_qr_total,
        COALESCE(SUM(CASE WHEN payment_method = 'manual' THEN amount ELSE 0 END), 0) AS today_manual_total,
        COALESCE(SUM(CASE WHEN fuel_type = 'petrol' THEN amount ELSE 0 END), 0) AS today_petrol_total,
        COALESCE(SUM(CASE WHEN fuel_type = 'diesel' THEN amount ELSE 0 END), 0) AS today_diesel_total
      FROM fuel_payments
      WHERE branch_id = $1
        AND created_at >= date_trunc('day', now())
        AND created_at < date_trunc('day', now()) + interval '1 day'
      `,
      [branch.branch_id]
    );

    const requestSummaryResult = await pool.query(
      `
      SELECT
        COUNT(*) FILTER (WHERE status = 'pending') AS pending_requests,
        COUNT(*) FILTER (WHERE status = 'paid') AS paid_requests,
        COUNT(*) FILTER (WHERE status = 'expired') AS expired_requests,
        COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_requests
      FROM fuel_payment_requests
      WHERE branch_id = $1
        AND created_at >= date_trunc('day', now())
        AND created_at < date_trunc('day', now()) + interval '1 day'
      `,
      [branch.branch_id]
    );

    const latestPaymentsResult = await pool.query(
      `
      SELECT
        fuel_payments.id,
        fuel_payments.amount,
        fuel_payments.fuel_type,
        fuel_payments.payment_method,
        fuel_payments.status,
        fuel_payments.created_at,
        transactions.id AS transaction_id
      FROM fuel_payments
      JOIN transactions
        ON fuel_payments.transaction_id = transactions.id
      WHERE fuel_payments.branch_id = $1
      ORDER BY fuel_payments.created_at DESC
      LIMIT 10
      `,
      [branch.branch_id]
    );

    res.json({
      branch,
      today_sales: todaySalesResult.rows[0],
      today_requests: requestSummaryResult.rows[0],
      latest_payments: latestPaymentsResult.rows,
    });
  } catch (error) {
    console.error("Get station dashboard error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};


module.exports = {
  getBranchByCode,
  payFuelManual,
  createFuelPaymentRequest,
  getFuelPaymentRequestById,
  payFuelRequest,
  getMyFuelPayments,
  getStationFuelSales,
  getStationFuelRequests,
  cancelFuelPaymentRequest,
  expirePendingFuelRequests,
  assignStationStaffByEmail,
  getStationStaff,
  deactivateStationStaff,
  reactivateStationStaff,
  updateStationStaffRole,
  getMyStations,
  getStationDashboard,
};