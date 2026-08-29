import { BrowserRouter, Routes, Route } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import CompanySignupPage from "./pages/onboarding/CompanySignupPage";
import SignupSuccessPage from "./pages/onboarding/SignupSuccessPage";
import MyStationsPage from "./pages/MyStationsPage";
import CreateFuelRequestPage from "./pages/CreateFuelRequestPage";
import StationDashboardPage from "./pages/StationDashboardPage";
import StationRequestsPage from "./pages/StationRequestsPage";
import StationSalesPage from "./pages/StationSalesPage";
import CompanyDashboardPage from "./pages/CompanyDashboardPage";
import CompanyBranchesPage from "./pages/CompanyBranchesPage";
import CompanyStaffPage from "./pages/CompanyStaffPage";
import CompanyWalletsPage from "./pages/CompanyWalletsPage";
import ProtectedRoute from "./components/ProtectedRoute";
import StationStaffPage from "./pages/StationStaffPage";
import NotFoundPage from "./pages/NotFoundPage";



function App() {
  return (
    <BrowserRouter>
      <Routes>
        
        <Route path="/" element={<LoginPage />} />
        <Route path="/onboard" element={<CompanySignupPage />} />
        <Route path="/onboard/success" element={<SignupSuccessPage />} />

        <Route
          path="/stations"
          element={
            <ProtectedRoute>
              <MyStationsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stations/:branchCode/create-request"
          element={
            <ProtectedRoute>
              <CreateFuelRequestPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stations/:branchCode/dashboard"
          element={
            <ProtectedRoute>
              <StationDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stations/:branchCode/requests"
          element={
            <ProtectedRoute>
              <StationRequestsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stations/:branchCode/sales"
          element={
            <ProtectedRoute>
              <StationSalesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/companies/:companyId/dashboard"
          element={
            <ProtectedRoute>
              <CompanyDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/companies/:companyId/branches"
          element={
            <ProtectedRoute>
              <CompanyBranchesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/companies/:companyId/staff"
          element={
            <ProtectedRoute>
              <CompanyStaffPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/companies/:companyId/wallets"
          element={
            <ProtectedRoute>
              <CompanyWalletsPage />
            </ProtectedRoute>
          }
        />


         
        <Route
          path="/stations/:branchCode/staff"
          element={
            <ProtectedRoute>
              <StationStaffPage />
            </ProtectedRoute>
          }
        />

        
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <NotFoundPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;