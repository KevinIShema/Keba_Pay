const pool = require("../config/db");

const getStationAccessByBranchId = async ({ userId, branchId, client = pool }) => {
  const result = await client.query(
    `
    SELECT
      users.role AS system_role,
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
    [branchId, userId]
  );

  if (result.rows.length === 0) {
    return {
      exists: false,
      isAdmin: false,
      isOwner: false,
      isManager: false,
      isAttendant: false,
      stationRole: null,
    };
  }

  const access = result.rows[0];

  return {
    exists: true,
    isAdmin: access.system_role === "admin",
    isOwner: access.owner_user_id === userId,
    isManager: access.station_role === "branch_manager",
    isAttendant: access.station_role === "attendant",
    stationRole: access.station_role,
    attendantId: access.attendant_id,
  };
};

const getStationAccessByBranchCode = async ({
  userId,
  branchCode,
  client = pool,
}) => {
  const result = await client.query(
    `
    SELECT id
    FROM gas_station_branches
    WHERE UPPER(TRIM(branch_code)) = $1
    `,
    [branchCode.trim().toUpperCase()]
  );

  if (result.rows.length === 0) {
    return {
      branchExists: false,
      branchId: null,
      access: null,
    };
  }

  const branchId = result.rows[0].id;

  const access = await getStationAccessByBranchId({
    userId,
    branchId,
    client,
  });

  return {
    branchExists: true,
    branchId,
    access,
  };
};

module.exports = {
  getStationAccessByBranchId,
  getStationAccessByBranchCode,
};