const pool = require("../../config/db");
const logAuditEvent = require("../../utils/auditLogger");





// creating a Payment request 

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



// get fuel request function 


const getFuelPaymentRequestById = async (req, res) => {
  try {
    const { requestId } = req.params;

    // Validate UUID format for requestId

    // const uuidRegex =
    //   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    // if (!uuidRegex.test(requestId)) {
    //   return res.status(400).json({
    //     message: "Invalid fuel request ID",
    //   });
    // }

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



// cancel fuel request by station attendant made by any mistake 
const cancelFuelPaymentRequest = async (req, res) => {
  const client = await pool.connect();

  try {
    const userId = req.user.userId;
    const { requestId } = req.params;
    const { reason } = req.body;

    // const uuidRegex =
    //   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    // if (!uuidRegex.test(requestId)) {
    //   return res.status(400).json({
    //     message: "Invalid fuel request ID",
    //   });
    // }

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
        station_attendants.id AS attendant_id,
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





module.exports = {
  createFuelPaymentRequest,
  getFuelPaymentRequestById,
  cancelFuelPaymentRequest,
  expirePendingFuelRequests,
};