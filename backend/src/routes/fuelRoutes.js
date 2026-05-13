const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  getBranchByCode,
  payFuelManual,
  createFuelPaymentRequest,
  getFuelPaymentRequestById,
  payFuelRequest,
  getMyFuelPayments,
  getStationFuelSales,
  getStationFuelRequests,
  cancelFuelPaymentRequest,
  expirePendingFuelRequests,


  
} = require("../controllers/fuelController");

const router = express.Router();
const stationAccessMiddleware = require("../middleware/stationAccessMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");






router.get(
  "/branches/:branchCode",
  authMiddleware,
  getBranchByCode
);

router.post(
  "/pay-manual",
  authMiddleware,
  payFuelManual
);


router.post(
  "/requests",
  authMiddleware,
  createFuelPaymentRequest
);

router.patch(
  "/requests/expire-pending",
  authMiddleware,
  adminMiddleware,
  expirePendingFuelRequests
);


router.get(
  "/my-payments",
  authMiddleware,
  getMyFuelPayments
);


// NEW ENDPOINT: Get fuel sales for a station
router.get(
  "/station/:branchCode/sales",
  authMiddleware,
  stationAccessMiddleware,
  getStationFuelSales

);
//


// NEW ENDPOINT: Get fuel payment requests for a station
router.get(
  "/station/:branchCode/requests",
  authMiddleware,
  stationAccessMiddleware,
  getStationFuelRequests
);


router.get(
  "/requests/:requestId",
  authMiddleware,
  getFuelPaymentRequestById
);


router.post(
  "/requests/:requestId/pay",
  authMiddleware,
  payFuelRequest
);


router.patch(
  "/requests/:requestId/cancel",
  authMiddleware,
  cancelFuelPaymentRequest
);


module.exports = router;