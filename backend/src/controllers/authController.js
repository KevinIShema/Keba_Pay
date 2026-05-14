const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const logAuditEvent = require("../utils/auditLogger");

const register = async (req, res) => {
  const client = await pool.connect();

  try {
    const { full_name, phone_number, email, password } = req.body;

    const existingUser = await client.query(
      "SELECT id FROM users WHERE phone_number = $1 OR email = $2",
      [phone_number, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    await client.query("BEGIN");

    const newUser = await client.query(
      `
      INSERT INTO users
      (full_name, phone_number, email, password_hash)
      VALUES ($1, $2, $3, $4)
      RETURNING id, full_name, phone_number, email
      `,
      [full_name, phone_number, email, password_hash]
    );

    const user = newUser.rows[0];

    await client.query(
      `
      INSERT INTO wallets
      (user_id, currency, balance, cashback_balance)
      VALUES ($1, 'RWF', 0, 0)
      ON CONFLICT (user_id, currency) DO NOTHING
      `,
      [user.id]
    );

    await client.query("COMMIT");

    const token = jwt.sign(
      {
        userId: user.id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    res.status(201).json({
      message: "User registered successfully",
      token,
      user,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  } finally {
    client.release();
  }
};

const login = async (req, res) => {
  try {
    const { phone_number, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM users WHERE phone_number = $1",
      [phone_number]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    const user = result.rows[0];

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(423).json({
        message: "Account temporarily locked. Please try again later.",
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      const newAttempts = user.failed_login_attempts + 1;

      if (newAttempts >= 5) {
        await pool.query(
          `
          UPDATE users
          SET failed_login_attempts = $1,
              locked_until = now() + interval '15 minutes'
          WHERE id = $2
          `,
          [newAttempts, user.id]
        );

        return res.status(423).json({
          message: "Too many failed attempts. Account locked for 15 minutes.",
        });
      }

      await pool.query(
        `
        UPDATE users
        SET failed_login_attempts = $1
        WHERE id = $2
        `,
        [newAttempts, user.id]
      );

      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    await pool.query(
      `
      UPDATE users
      SET failed_login_attempts = 0,
          locked_until = NULL,
          last_login = now()
      WHERE id = $1
      `,
      [user.id]
    );

    const token = jwt.sign(
      {
        userId: user.id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    await logAuditEvent({
      userId: user.id,
      action: "USER_LOGIN_SUCCESS",
      req,
    });

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone_number: user.phone_number,
        email: user.email,
      },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};





// login by email 

const loginWithEmail = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `
      SELECT *
      FROM users
      WHERE LOWER(email) = $1
      `,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        message: "Account is inactive",
      });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(423).json({
        message: "Account temporarily locked. Please try again later.",
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      const newAttempts = user.failed_login_attempts + 1;

      if (newAttempts >= 5) {
        await pool.query(
          `
          UPDATE users
          SET failed_login_attempts = $1,
              locked_until = now() + interval '15 minutes'
          WHERE id = $2
          `,
          [newAttempts, user.id]
        );

        return res.status(423).json({
          message: "Too many failed attempts. Account locked for 15 minutes.",
        });
      }

      await pool.query(
        `
        UPDATE users
        SET failed_login_attempts = $1
        WHERE id = $2
        `,
        [newAttempts, user.id]
      );

      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    await pool.query(
      `
      UPDATE users
      SET failed_login_attempts = 0,
          locked_until = NULL,
          last_login = now()
      WHERE id = $1
      `,
      [user.id]
    );

    const token = jwt.sign(
      {
        userId: user.id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    await logAuditEvent({
      userId: user.id,
      action: "USER_EMAIL_LOGIN_SUCCESS",
      req,
    });

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone_number: user.phone_number,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Email login error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

//
module.exports = {
  register,
  login,
  loginWithEmail,
};