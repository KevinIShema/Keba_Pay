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
  assignStationStaffByEmail,
  getStationStaff,
  deactivateStationStaff,
  reactivateStationStaff,
  updateStationStaffRole,
  getMyStations,
  getStationDashboard,



  
} = require("../controllers/fuelController");

const router = express.Router();
const stationAccessMiddleware = require("../middleware/stationAccessMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const stationManagerMiddleware = require("../middleware/stationManagerMiddleware");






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

// NEW ENDPOINT: Get station dashboard data
router.get(
  "/station/:branchCode/dashboard",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
  getStationDashboard
);


// NEW ENDPOINT: Get fuel sales for a station
router.get(
  "/station/:branchCode/sales",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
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


router.post(
  "/station/:branchCode/staff",
  authMiddleware,
  assignStationStaffByEmail
);


router.get(
  "/my-stations",
  authMiddleware,
  getMyStations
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


router.get(
  "/station/:branchCode/staff",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
  getStationStaff
);


router.patch(
  "/station/:branchCode/staff/:staffId/deactivate",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
  deactivateStationStaff
);

router.patch(
  "/station/:branchCode/staff/:staffId/reactivate",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
  reactivateStationStaff
);



router.patch(
  "/station/:branchCode/staff/:staffId/role",
  authMiddleware,
  stationAccessMiddleware,
  stationManagerMiddleware,
  updateStationStaffRole
);

module.exports = router;