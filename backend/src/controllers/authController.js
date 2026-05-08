const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const logAuditEvent = require("../utils/auditLogger");

const register = async (req, res) => {
  try {
    const { full_name, phone_number, email, password } = req.body;

    // Check if user exists
    const existingUser = await pool.query(
      "SELECT * FROM users WHERE phone_number = $1 OR email = $2",
      [phone_number, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    // Hash password
    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    // Insert user
    
    
const newUser = await pool.query(
  `
  INSERT INTO users
  (full_name, phone_number, email, password_hash)
  VALUES ($1, $2, $3, $4)
  RETURNING id, full_name, phone_number, email
  `,
  [full_name, phone_number, email, password_hash]
);

const user = newUser.rows[0];

// Create wallet automatically
await pool.query(
  `
  INSERT INTO wallets (user_id, currency, balance)
  VALUES ($1, $2, $3)
  `,
  [user.id, "RWF", 0]
);

    // Create JWT token
    const token = jwt.sign(
      {
        userId: newUser.rows[0].id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: newUser.rows[0],
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

const login = async (req, res) => {
  try {
    const { phone_number, password } = req.body;

    // Find user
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
    // Compare password
    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );



    // invalid password block 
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

    // Generate token
    const token = jwt.sign(
      {
        userId: user.id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    // Log audit event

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
  
    // Reset failed attempts on successful login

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

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  register,
  login,
};