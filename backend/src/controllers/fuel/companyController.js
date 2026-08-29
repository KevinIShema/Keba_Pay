const bcrypt = require("bcrypt");
const pool = require("../../config/db");
const logAuditEvent = require("../../utils/auditLogger");

const generateStationPaymentCode = () => {
  const randomNumber = Math.floor(10000 + Math.random() * 90000);
  return `KP${randomNumber}`;
};




// creating gas companies and their branches
const createGasCompany = async (req, res) => {
  try {
    const { name, registration_number, owner_email } = req.body;

    if (!name || !owner_email) {
      return res.status(400).json({
        message: "Company name and owner email are required",
      });
    }

    const normalizedEmail = owner_email.trim().toLowerCase();

    const ownerResult = await pool.query(
      `
      SELECT id, full_name, email
      FROM users
      WHERE LOWER(email) = $1
        AND is_active = TRUE
      `,
      [normalizedEmail]
    );

    if (ownerResult.rows.length === 0) {
      return res.status(404).json({
        message: "No active user found with this owner email",
      });
    }

    const owner = ownerResult.rows[0];

    const existingCompany = await pool.query(
      `
      SELECT id
      FROM gas_companies
      WHERE LOWER(name) = LOWER($1)
      LIMIT 1
      `,
      [name.trim()]
    );

    if (existingCompany.rows.length > 0) {
      return res.status(400).json({
        message: "Gas company already exists",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO gas_companies (
        name,
        registration_number,
        owner_user_id
      )
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [
        name.trim(),
        registration_number || null,
        owner.id,
      ]
    );

    await logAuditEvent({
      userId: req.user.userId,
      action: "GAS_COMPANY_CREATED",
      req,
      metadata: {
        company_id: result.rows[0].id,
        company_name: result.rows[0].name,
        owner_user_id: owner.id,
        owner_email: owner.email,
      },
    });

    res.status(201).json({
      message: "Gas company created successfully",
      company: {
        ...result.rows[0],
        owner_name: owner.full_name,
        owner_email: owner.email,
      },
    });
  } catch (error) {
    console.error("Create gas company error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



// public self-serve signup: creates the owner's user account, wallet, and
// their gas company in one transaction. Company starts as 'pending' and
// inactive until an admin approves it via updateCompanyStatus below.
// The new owner gets role='user' (NOT 'owner') so they only ever get
// access to their own company via gas_companies.owner_user_id, never the
// platform-wide admin rights that adminMiddleware grants role='owner'.
const signupGasCompany = async (req, res) => {
  const client = await pool.connect();

  try {
    const { company_name, registration_number, full_name, phone_number, email, password } = req.body;

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await client.query(
      "SELECT id FROM users WHERE phone_number = $1 OR LOWER(email) = $2",
      [phone_number, normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        message: "An account with this email or phone number already exists",
      });
    }

    const existingCompany = await client.query(
      `
      SELECT id
      FROM gas_companies
      WHERE LOWER(name) = LOWER($1)
      LIMIT 1
      `,
      [company_name.trim()]
    );

    if (existingCompany.rows.length > 0) {
      return res.status(400).json({
        message: "Gas company already exists",
      });
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    await client.query("BEGIN");

    const newUser = await client.query(
      `
      INSERT INTO users
      (full_name, phone_number, email, password_hash)
      VALUES ($1, $2, $3, $4)
      RETURNING id, full_name, phone_number, email
      `,
      [full_name, phone_number, normalizedEmail, password_hash]
    );

    const owner = newUser.rows[0];

    await client.query(
      `
      INSERT INTO wallets
      (user_id, currency, balance, cashback_balance)
      VALUES ($1, 'RWF', 0, 0)
      ON CONFLICT (user_id, currency) DO NOTHING
      `,
      [owner.id]
    );

    const companyResult = await client.query(
      `
      INSERT INTO gas_companies (
        name,
        registration_number,
        owner_user_id,
        status,
        is_active
      )
      VALUES ($1, $2, $3, 'pending', FALSE)
      RETURNING *
      `,
      [company_name.trim(), registration_number || null, owner.id]
    );

    await client.query("COMMIT");

    const company = companyResult.rows[0];

    await logAuditEvent({
      userId: owner.id,
      action: "GAS_COMPANY_SIGNUP",
      req,
      metadata: {
        company_id: company.id,
        company_name: company.name,
        owner_user_id: owner.id,
        owner_email: owner.email,
      },
    });

    res.status(201).json({
      message: "Application received. We'll notify you once it's reviewed.",
      company: {
        ...company,
        owner_name: owner.full_name,
        owner_email: owner.email,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Gas company signup error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};

// admin-only: approve/suspend/reject a gas company. Suspending or
// rejecting cascades is_active=false to all its branches too, since that
// should stop payments at every station under it; approving reactivates
// the company itself (branches stay as an admin separately set them).
const updateCompanyStatus = async (req, res) => {
  const client = await pool.connect();

  try {
    const { companyId } = req.params;
    const { status, rejection_reason } = req.body;

    await client.query("BEGIN");

    const companyResult = await client.query(
      "SELECT id, name, status FROM gas_companies WHERE id = $1",
      [companyId]
    );

    if (companyResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const isActive = status === "approved";

    const updateResult = await client.query(
      `
      UPDATE gas_companies
      SET status = $1::VARCHAR(20),
          is_active = $2,
          approved_at = CASE WHEN $1::VARCHAR(20) = 'approved' THEN now() ELSE approved_at END,
          approved_by = CASE WHEN $1::VARCHAR(20) = 'approved' THEN $3 ELSE approved_by END,
          rejection_reason = CASE WHEN $1::VARCHAR(20) = 'rejected' THEN $4 ELSE rejection_reason END,
          updated_at = now()
      WHERE id = $5
      RETURNING *
      `,
      [status, isActive, req.user.userId, rejection_reason || null, companyId]
    );

    if (status !== "approved") {
      await client.query(
        "UPDATE gas_station_branches SET is_active = FALSE WHERE company_id = $1",
        [companyId]
      );
    }

    await client.query("COMMIT");

    const company = updateResult.rows[0];

    await logAuditEvent({
      userId: req.user.userId,
      action: "GAS_COMPANY_STATUS_CHANGED",
      req,
      metadata: {
        company_id: company.id,
        company_name: company.name,
        new_status: status,
      },
    });

    res.json({
      message: "Company status updated",
      company,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update company status error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};

const getGasCompanies = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        gas_companies.id,
        gas_companies.name,
        gas_companies.registration_number,
        gas_companies.is_active,
        gas_companies.status,
        gas_companies.approved_at,
        gas_companies.rejection_reason,
        gas_companies.created_at,

        users.id AS owner_user_id,
        users.full_name AS owner_name,
        users.email AS owner_email
      FROM gas_companies
      LEFT JOIN users
        ON gas_companies.owner_user_id = users.id
      ORDER BY gas_companies.created_at DESC
      `
    );

    res.json({
      companies: result.rows,
    });
  } catch (error) {
    console.error("Get gas companies error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
//



// create gas station branch

const createGasStationBranch = async (req, res) => {
  const client = await pool.connect();

  try {
    const { companyId } = req.params;

    const {
      branch_name,
      location,
      district,
      wallet_owner_email,
    } = req.body;

    if (!branch_name || !wallet_owner_email) {
      return res.status(400).json({
        message: "Branch name and wallet owner email are required",
      });
    }

    const normalizedEmail = wallet_owner_email.trim().toLowerCase();

    await client.query("BEGIN");

    const companyResult = await client.query(
      `
      SELECT
        id,
        name,
        owner_user_id,
        is_active
      FROM gas_companies
      WHERE id = $1
      `,
      [companyId]
    );

    if (companyResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const company = companyResult.rows[0];

    if (!company.is_active) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Gas company is inactive",
      });
    }

    const walletOwnerResult = await client.query(
      `
      SELECT id, full_name, email
      FROM users
      WHERE LOWER(email) = $1
        AND is_active = TRUE
      `,
      [normalizedEmail]
    );

    if (walletOwnerResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "No active user found with this wallet owner email",
      });
    }

    const walletOwner = walletOwnerResult.rows[0];

    await client.query(
      `
      INSERT INTO wallets (user_id, currency, balance, cashback_balance)
      VALUES ($1, 'RWF', 0, 0)
      ON CONFLICT (user_id, currency) DO NOTHING
      `,
      [walletOwner.id]
    );

    const walletResult = await client.query(
      `
      SELECT id
      FROM wallets
      WHERE user_id = $1
        AND currency = 'RWF'
      `,
      [walletOwner.id]
    );

    const wallet = walletResult.rows[0];

    let branchCode;
    let codeExists = true;
    let attempts = 0;

    while (codeExists && attempts < 10) {
      branchCode = generateStationPaymentCode();

      const existingCode = await client.query(
        `
        SELECT id
        FROM gas_station_branches
        WHERE branch_code = $1
        `,
        [branchCode]
      );

      codeExists = existingCode.rows.length > 0;
      attempts += 1;
    }

    if (codeExists) {
      await client.query("ROLLBACK");

      return res.status(500).json({
        message: "Failed to generate unique station payment code",
      });
    }

    const branchResult = await client.query(
      `
      INSERT INTO gas_station_branches (
        company_id,
        wallet_id,
        branch_name,
        branch_code,
        location,
        district
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        company.id,
        wallet.id,
        branch_name.trim(),
        branchCode,
        location || null,
        district || null,
      ]
    );

    await client.query("COMMIT");

    const branch = branchResult.rows[0];

    await logAuditEvent({
      userId: req.user.userId,
      action: "GAS_STATION_BRANCH_CREATED",
      req,
      metadata: {
        company_id: company.id,
        company_name: company.name,
        branch_id: branch.id,
        branch_name: branch.branch_name,
        branch_code: branch.branch_code,
        wallet_id: wallet.id,
        wallet_owner_user_id: walletOwner.id,
        wallet_owner_email: walletOwner.email,
      },
    });

    res.status(201).json({
      message: "Gas station branch created successfully",
      branch: {
        ...branch,
        company_name: company.name,
        wallet_owner_name: walletOwner.full_name,
        wallet_owner_email: walletOwner.email,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Create gas station branch error:", error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};
//

// this display all the branches under one gas company 

const getCompanyBranches = async (req, res) => {
  try {
    const { companyId } = req.params;

    const companyResult = await pool.query(
      `
      SELECT
        id,
        name,
        is_active
      FROM gas_companies
      WHERE id = $1
      `,
      [companyId]
    );

    if (companyResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const company = companyResult.rows[0];

    const branchesResult = await pool.query(
      `
      SELECT
        gas_station_branches.id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.wallet_id,
        gas_station_branches.is_active,
        gas_station_branches.created_at,

        wallets.balance,
        wallets.currency
      FROM gas_station_branches
      LEFT JOIN wallets
        ON gas_station_branches.wallet_id = wallets.id
      WHERE gas_station_branches.company_id = $1
      ORDER BY gas_station_branches.created_at DESC
      `,
      [companyId]
    );

    res.json({
      company,
      branches: branchesResult.rows,
    });
  } catch (error) {
    console.error("Get company branches error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

//


// company dashboard with company details, list of branches with their sales summary, and list of staff members across all branches with their roles and associated branches. This allows company owners to have a comprehensive view of their operations in one place.
const getGasCompanyDashboard = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { companyId } = req.params;
    const { start_date, end_date } = req.query;

    // 1. FIRST: Fetch the company and user role to verify access
    const companyResult = await pool.query(
      `
      SELECT 
        gas_companies.id, 
        gas_companies.name, 
        gas_companies.registration_number, 
        gas_companies.owner_user_id, 
        gas_companies.is_active,
        users.role AS requester_role
      FROM gas_companies
      CROSS JOIN users
      WHERE gas_companies.id = $1 
        AND users.id = $2
      `,
      [companyId, userId]
    );

    if (companyResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const company = companyResult.rows[0];

    // 2. NOW define the variables before using them
    const isAdmin = company.requester_role === "admin";
    const isOwner = company.owner_user_id === userId;

    // 3. Perform the security check
    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        message: "You do not have access to this company dashboard",
      });
    }

    // 4. Setup Filters for queries
    let dateFilter = "";
    const filterParams = [companyId];

    if (start_date && end_date) {
      dateFilter = `
        AND fuel_payments.created_at >= $2
        AND fuel_payments.created_at < $3
      `;
      filterParams.push(start_date, end_date);
    }

    // 5. Run Dashboard Queries
    const summaryResult = await pool.query(
      `
      SELECT 
        COUNT(fuel_payments.id) AS total_transactions,
        COALESCE(SUM(fuel_payments.amount), 0) AS total_sales,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'qr' THEN fuel_payments.amount ELSE 0 END), 0) AS qr_total,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'manual' THEN fuel_payments.amount ELSE 0 END), 0) AS manual_total,
        COALESCE(SUM(CASE WHEN fuel_payments.fuel_type = 'petrol' THEN fuel_payments.amount ELSE 0 END), 0) AS petrol_total,
        COALESCE(SUM(CASE WHEN fuel_payments.fuel_type = 'diesel' THEN fuel_payments.amount ELSE 0 END), 0) AS diesel_total
      FROM fuel_payments
      JOIN gas_station_branches ON fuel_payments.branch_id = gas_station_branches.id
      WHERE gas_station_branches.company_id = $1
      ${dateFilter}
      `,
      filterParams
    );

    const todaySummaryResult = await pool.query(
      `
      SELECT 
        COUNT(fuel_payments.id) AS today_transactions,
        COALESCE(SUM(fuel_payments.amount), 0) AS today_sales,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'qr' THEN fuel_payments.amount ELSE 0 END), 0) AS today_qr_total,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'manual' THEN fuel_payments.amount ELSE 0 END), 0) AS today_manual_total
      FROM fuel_payments
      JOIN gas_station_branches ON fuel_payments.branch_id = gas_station_branches.id
      WHERE gas_station_branches.company_id = $1
        AND fuel_payments.created_at >= date_trunc('day', now())
        AND fuel_payments.created_at < date_trunc('day', now()) + interval '1 day'
      `,
      [companyId]
    );

    const branchPerformanceResult = await pool.query(
      `
      SELECT 
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        COUNT(fuel_payments.id) AS total_transactions,
        COALESCE(SUM(fuel_payments.amount), 0) AS total_sales,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'qr' THEN fuel_payments.amount ELSE 0 END), 0) AS qr_total,
        COALESCE(SUM(CASE WHEN fuel_payments.payment_method = 'manual' THEN fuel_payments.amount ELSE 0 END), 0) AS manual_total
      FROM gas_station_branches
      LEFT JOIN fuel_payments ON fuel_payments.branch_id = gas_station_branches.id
      WHERE gas_station_branches.company_id = $1
      ${dateFilter.replace(/fuel_payments/g, 'fuel_payments')} 
      GROUP BY 1,2,3,4,5
      ORDER BY total_sales DESC
      `,
      filterParams
    );

    // Note: Reusing dateFilter logic for requests
    const requestDateFilter = dateFilter.replace(/fuel_payments/g, 'fuel_payment_requests');
    const requestSummaryResult = await pool.query(
      `
      SELECT 
        COUNT(*) FILTER (WHERE fuel_payment_requests.status = 'pending') AS pending_requests,
        COUNT(*) FILTER (WHERE fuel_payment_requests.status = 'paid') AS paid_requests,
        COUNT(*) FILTER (WHERE fuel_payment_requests.status = 'expired') AS expired_requests,
        COUNT(*) FILTER (WHERE fuel_payment_requests.status = 'cancelled') AS cancelled_requests
      FROM fuel_payment_requests
      JOIN gas_station_branches ON fuel_payment_requests.branch_id = gas_station_branches.id
      WHERE gas_station_branches.company_id = $1
      ${requestDateFilter}
      `,
      filterParams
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
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        transactions.id AS transaction_id
      FROM fuel_payments
      JOIN gas_station_branches ON fuel_payments.branch_id = gas_station_branches.id
      JOIN transactions ON fuel_payments.transaction_id = transactions.id
      WHERE gas_station_branches.company_id = $1
      ${dateFilter}
      ORDER BY fuel_payments.created_at DESC
      LIMIT 20
      `,
      filterParams
    );

    // 6. Final Response
    res.json({
      company: {
        id: company.id,
        name: company.name,
        registration_number: company.registration_number,
        is_active: company.is_active,
      },
      filters: {
        start_date: start_date || null,
        end_date: end_date || null,
      },
      period_summary: summaryResult.rows[0],
      today_summary: todaySummaryResult.rows[0],
      request_summary: requestSummaryResult.rows[0],
      branch_performance: branchPerformanceResult.rows,
      latest_payments: latestPaymentsResult.rows,
    });

  } catch (error) {
    console.error("Get gas company dashboard error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

//


/// this is to get the staff members  of a gas company, but only accessible to company owners and admins. Branch managers cannot access this endpoint as they should only manage their own branch staff, not the entire company staff.

const getGasCompanyStaff = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { companyId } = req.params;

    const companyResult = await pool.query(
      `
      SELECT
        gas_companies.id,
        gas_companies.name,
        gas_companies.owner_user_id,
        users.role AS requester_role
      FROM gas_companies
      CROSS JOIN users
      WHERE gas_companies.id = $1
        AND users.id = $2
      `,
      [companyId, userId]
    );

    if (companyResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const company = companyResult.rows[0];

    const isAdmin = company.requester_role === "admin";
    const isOwner = company.owner_user_id === userId;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        message: "You do not have access to this company staff list",
      });
    }

    const staffResult = await pool.query(
      `
      SELECT
        station_attendants.id AS staff_id,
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
        gas_station_branches.location,
        gas_station_branches.district
      FROM station_attendants
      JOIN users
        ON station_attendants.user_id = users.id
      JOIN gas_station_branches
        ON station_attendants.branch_id = gas_station_branches.id
      WHERE gas_station_branches.company_id = $1
      ORDER BY
        gas_station_branches.branch_name,
        station_attendants.role,
        users.full_name
      `,
      [companyId]
    );

    res.json({
      company: {
        id: company.id,
        name: company.name,
      },
      staff: staffResult.rows,
    });
  } catch (error) {
    console.error("Get gas company staff error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};



// company wallet to let the owner see all other wallets 
const getGasCompanyWallets = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { companyId } = req.params;

    const companyResult = await pool.query(
      `
      SELECT
        gas_companies.id,
        gas_companies.name,
        gas_companies.owner_user_id,
        gas_companies.is_active,
        users.role AS requester_role
      FROM gas_companies
      CROSS JOIN users
      WHERE gas_companies.id = $1
        AND users.id = $2
      `,
      [companyId, userId]
    );

    if (companyResult.rows.length === 0) {
      return res.status(404).json({
        message: "Gas company not found",
      });
    }

    const company = companyResult.rows[0];

    const isAdmin = company.requester_role === "admin";
    const isOwner = company.owner_user_id === userId;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        message: "You do not have access to this company wallets",
      });
    }

    const walletsResult = await pool.query(
      `
      SELECT
        gas_station_branches.id AS branch_id,
        gas_station_branches.branch_name,
        gas_station_branches.branch_code,
        gas_station_branches.location,
        gas_station_branches.district,
        gas_station_branches.is_active AS branch_active,

        wallets.id AS wallet_id,
        wallets.balance,
        wallets.cashback_balance,
        wallets.currency,
        wallets.is_active AS wallet_active,
        wallets.created_at AS wallet_created_at,

        users.id AS wallet_owner_user_id,
        users.full_name AS wallet_owner_name,
        users.email AS wallet_owner_email,
        users.phone_number AS wallet_owner_phone
      FROM gas_station_branches
      JOIN wallets
        ON gas_station_branches.wallet_id = wallets.id
      JOIN users
        ON wallets.user_id = users.id
      WHERE gas_station_branches.company_id = $1
      ORDER BY gas_station_branches.branch_name
      `,
      [companyId]
    );

    const summaryResult = await pool.query(
      `
      SELECT
        COUNT(DISTINCT gas_station_branches.id) AS total_branches,
        COUNT(DISTINCT wallets.id) AS total_wallets,
        COALESCE(SUM(wallets.balance), 0) AS total_wallet_balance,
        COALESCE(SUM(wallets.cashback_balance), 0) AS total_cashback_balance
      FROM gas_station_branches
      JOIN wallets
        ON gas_station_branches.wallet_id = wallets.id
      WHERE gas_station_branches.company_id = $1
      `,
      [companyId]
    );

    res.json({
      company: {
        id: company.id,
        name: company.name,
        is_active: company.is_active,
      },
      summary: summaryResult.rows[0],
      wallets: walletsResult.rows,
    });
  } catch (error) {
    console.error("Get gas company wallets error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};
//


module.exports = {
  createGasCompany,
  signupGasCompany,
  updateCompanyStatus,
  getGasCompanies,
  createGasStationBranch,
  getCompanyBranches,
  getGasCompanyDashboard,
  getGasCompanyStaff,
  getGasCompanyWallets,
};