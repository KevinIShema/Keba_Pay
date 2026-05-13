const pool = require("../config/db");

const stationAccessMiddleware = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { branchCode } = req.params;

    const normalizedBranchCode = branchCode.trim().toUpperCase();

    const result = await pool.query(
      `
      SELECT
        users.role,
        gas_companies.owner_user_id,
        station_attendants.id AS attendant_id
      FROM gas_station_branches
      JOIN gas_companies
        ON gas_station_branches.company_id = gas_companies.id
      CROSS JOIN users
      LEFT JOIN station_attendants
        ON station_attendants.branch_id = gas_station_branches.id
        AND station_attendants.user_id = users.id
        AND station_attendants.is_active = TRUE
      WHERE UPPER(TRIM(gas_station_branches.branch_code)) = $1
        AND users.id = $2
      `,
      [normalizedBranchCode, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Station branch not found",
      });
    }

    const access = result.rows[0];

    const isAdmin = access.role === "admin";
    const isOwner = access.owner_user_id === userId;
    const isAttendant = access.attendant_id !== null;

    if (!isAdmin && !isOwner && !isAttendant) {
      return res.status(403).json({
        message: "You do not have access to this station",
      });
    }

    next();
  } catch (error) {
    console.error("Station access middleware error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = stationAccessMiddleware;