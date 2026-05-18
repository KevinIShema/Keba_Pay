const pool = require("../config/db");

const adminMiddleware = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(
      `
      SELECT role
      FROM users
      WHERE id = $1
      `,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (result.rows[0].role !== "admin" && result.rows[0].role !== "owner") {
      return res.status(403).json({
        message: "Admin or Owner access required",
      });
    }

    next();
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = adminMiddleware;