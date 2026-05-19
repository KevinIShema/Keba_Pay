const cron = require("node-cron");
const pool = require("../config/db");

const startExpireFuelRequestsJob = () => {
  cron.schedule("*/5 * * * *", async () => {
    const client = await pool.connect();

    try {
      const result = await client.query(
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

      if (result.rows.length > 0) {
        console.log(`Expired ${result.rows.length} pending fuel request(s)`);
      }

    } catch (error) {
      console.error("Expire fuel requests job error:", error);

    } finally {
      client.release(); 
    }
  });
};

module.exports = startExpireFuelRequestsJob;
