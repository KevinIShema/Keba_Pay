const createNotification = async ({
  client,
  userId,
  title,
  message,
  type,
  metadata = {},
}) => {
  const db = client;

  const result = await db.query(
    `
    INSERT INTO notifications
    (user_id, title, message, type, metadata)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
    `,
    [userId, title, message, type, metadata]
  );

  return result.rows[0];
};

module.exports = {
  createNotification,
};