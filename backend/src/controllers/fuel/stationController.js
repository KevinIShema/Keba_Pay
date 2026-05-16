const pool = require("../../config/db");


// getstation fuel sales function 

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





// get station fuel requests 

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

    // 🔥 NEW: Access awareness
    const access = req.stationAccess;

    let attendantFilter = "";
    const queryParams = [branch.branch_id, status || null];

    if (
      access?.isAttendant &&
      !access?.isManager &&
      !access?.isOwner &&
      !access?.isAdmin
    ) {
      attendantFilter = "AND fuel_payment_requests.attendant_id = $3";
      queryParams.push(access.attendantId);
    }

    // 🔥 NEW: Safer filtered query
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
        ${attendantFilter}
      ORDER BY fuel_payment_requests.created_at DESC
      LIMIT 200
      `,
      queryParams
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




// getmystations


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



module.exports = {
  getStationFuelSales,
  getStationFuelRequests,
  getStationDashboard,
  getMyStations,
};
