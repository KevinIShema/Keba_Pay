const pool = require("../config/db");
const generateTransactionReference = require("./generateTransactionReference");

const createUniqueTransactionReference = async (client = pool) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = generateTransactionReference();

    const existingReference = await client.query(
      `
      SELECT id
      FROM transactions
      WHERE reference = $1
      LIMIT 1
      `,
      [reference]
    );

    if (existingReference.rows.length === 0) {
      return reference;
    }
  }

  throw new Error("Failed to generate unique transaction reference");
};

module.exports = createUniqueTransactionReference;