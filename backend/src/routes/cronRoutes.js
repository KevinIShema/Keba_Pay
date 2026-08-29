const express = require("express");
const pool = require("../config/db");

const router = express.Router();

router.get("/expire-fuel-requests", async (req, res) => {
  const secret = req.headers["x-cron-secret"];
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const result = await pool.query(
      `
      UPDATE fuel_payment_requests
      SET status = 'expired',
          metadata = metadata || $1::jsonb
      WHERE status = 'pending'
        AND expires_at IS NOT NULL
        AND expires_at < now()
      RETURNING id
      `,
      [
        JSON.stringify({
          expired_by_system: true,
          expired_at: new Date().toISOString(),
        }),
      ]
    );

    res.json({ expired_count: result.rows.length });
  } catch (error) {
    console.error("Expire fuel requests cron error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
