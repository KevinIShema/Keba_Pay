const express = require("express");
const cors = require("cors");

const helmet = require("helmet");


require("dotenv").config();

const pool = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const walletRoutes = require("./routes/walletRoutes");
const cashbackRoutes = require("./routes/cashbackRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const pinRoutes = require("./routes/pinRoutes");
const kycRoutes = require("./routes/kycRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const fuelRoutes = require("./routes/fuelRoutes");
const startExpireFuelRequestsJob = require("./jobs/expireFuelRequestsJob");


const app = express();
app.set("trust proxy", 1);

app.use(helmet());
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : ["http://localhost:5173"];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients like Postman/mobile apps with no origin
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);



app.use(express.json({ limit: "10kb" }));
app.use("/api/pin", pinRoutes);
app.use("/api/kyc", kycRoutes);




app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/cashback", cashbackRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/fuel", fuelRoutes);

// 



//

app.get("/", async (req, res) => {
  const result = await pool.query("SELECT NOW()");
  res.json(result.rows[0]);
});

const PORT = process.env.PORT || 5000;




startExpireFuelRequestsJob();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  
});