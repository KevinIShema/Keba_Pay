const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const stationAccessMiddleware = require("../middleware/stationAccessMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const stationManagerMiddleware = require("../middleware/stationManagerMiddleware");





const {
  getBranchByCode,
  payFuelManual,
  payFuelRequest,
  getMyFuelPayments,
} = require("../controllers/fuel/driverFuelController");

const {
  createFuelPaymentRequest,
  getFuelPaymentRequestById,
  cancelFuelPaymentRequest,
  expirePendingFuelRequests,
} = require("../controllers/fuel/fuelRequestController");

const {
  getStationFuelSales,
  getStationFuelRequests,
  getStationDashboard,
  getMyStations,
} = require("../controllers/fuel/stationController");

const {
  createGasCompany,
  signupGasCompany,
  updateCompanyStatus,
  getGasCompanies,
  createGasStationBranch,
  getCompanyBranches,
  getGasCompanyDashboard,
  getGasCompanyStaff,
  getGasCompanyWallets,
} = require("../controllers/fuel/companyController");

const {
  signupValidation,
  statusUpdateValidation,
} = require("../validators/companyValidator");
const { validate } = require("../validators/authValidator");

const {
  assignStationStaffByEmail,
  getStationStaff,
  deactivateStationStaff,
  reactivateStationStaff,
  updateStationStaffRole,
} = require("../controllers/fuel/staffController");






const router = express.Router();




router.post(
  "/companies",
  authMiddleware,
  adminMiddleware,
  createGasCompany
);

router.get(
  "/companies",
  authMiddleware,
  adminMiddleware,
  getGasCompanies
);

router.post(
  "/companies/signup",
  signupValidation,
  validate,
  signupGasCompany
);

router.patch(
  "/companies/:companyId/status",
  authMiddleware,
  adminMiddleware,
  statusUpdateValidation,
  validate,
  updateCompanyStatus
);


//


router.post(
  "/companies/:companyId/branches",
  authMiddleware,
  adminMiddleware,
  createGasStationBranch
);


//
router.get(
  "/companies/:companyId/branches",
  authMiddleware,
  adminMiddleware,
  getCompanyBranches
);

//
router.get(
  "/companies/:companyId/staff",
  authMiddleware,
  getGasCompanyStaff
);
//





//
router.get(
  "/companies/:companyId/dashboard",
  authMiddleware,
  getGasCompanyDashboard
);
//

router.get(
  "/companies/:companyId/wallets",
  authMiddleware,
  getGasCompanyWallets
);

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



//


//
module.exports = router;