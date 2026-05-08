const applyCashback = async ({
  client,
  userId,
  walletId,
  transactionId,
  transactionType,
  amount,
}) => {
  const ruleResult = await client.query(
    `
    SELECT *
    FROM cashback_rules
    WHERE transaction_type = $1
      AND is_active = TRUE
      AND min_transaction_amount <= $2
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [transactionType, amount]
  );

  if (ruleResult.rows.length === 0) {
    return null;
  }

  const rule = ruleResult.rows[0];

  const todayResult = await client.query(
    `
    SELECT COALESCE(SUM(amount), 0) AS total_today
    FROM cashback_rewards
    WHERE user_id = $1
      AND created_at::date = CURRENT_DATE
    `,
    [userId]
  );

  const totalToday = Number(todayResult.rows[0].total_today);

  if (totalToday >= rule.daily_user_cap) {
    return null;
  }

  const calculatedCashback = Math.floor(
    (Number(amount) * Number(rule.percentage)) / 100
  );

  let cashbackAmount = Math.min(
    calculatedCashback,
    Number(rule.max_cashback),
    Number(rule.daily_user_cap) - totalToday
  );

  if (cashbackAmount <= 0) {
    return null;
  }

  const rewardResult = await client.query(
    `
    INSERT INTO cashback_rewards
    (
      user_id,
      wallet_id,
      transaction_id,
      amount,
      metadata
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
    `,
    [
      userId,
      walletId,
      transactionId,
      cashbackAmount,
      {
        rule_id: rule.id,
        rule_name: rule.name,
        percentage: rule.percentage,
      },
    ]
  );

  await client.query(
    `
    UPDATE wallets
    SET cashback_balance = cashback_balance + $1
    WHERE id = $2
    `,
    [cashbackAmount, walletId]
  );

  return rewardResult.rows[0];
};

module.exports = {
  applyCashback,
};