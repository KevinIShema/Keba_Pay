const pool = require("../../config/db");
const logAuditEvent = require("../../utils/auditLogger");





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



module.exports = {
  assignStationStaffByEmail,
  getStationStaff,
  deactivateStationStaff,
  reactivateStationStaff,
  updateStationStaffRole,
};