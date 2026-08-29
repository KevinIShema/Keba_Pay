import { BrowserRouter, Routes, Route } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import CompaniesPage from "./pages/CompaniesPage";
import CompanyDetailPage from "./pages/CompanyDetailPage";
import RequireAdmin from "./components/RequireAdmin";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />

        <Route
          path="/companies"
          element={
            <RequireAdmin>
              <CompaniesPage />
            </RequireAdmin>
          }
        />

        <Route
          path="/companies/:companyId"
          element={
            <RequireAdmin>
              <CompanyDetailPage />
            </RequireAdmin>
          }
        />

        <Route path="*" element={<LoginPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
