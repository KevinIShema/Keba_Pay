const pool = require("../config/db");

const logAuditEvent = async ({
  userId = null,
  action,
  req,
  metadata = {},
}) => {
  try {
    await pool.query(
      `
      INSERT INTO audit_logs
      (user_id, action, ip_address, user_agent, metadata)
      VALUES ($1, $2, $3, $4, $5)
      `,
      [
        userId,
        action,
        req?.ip || null,
        req?.headers["user-agent"] || null,
        metadata,
      ]
    );
  } catch (error) {
    console.error("Audit log failed:", error.message);
  }
};

module.exports = logAuditEvent;