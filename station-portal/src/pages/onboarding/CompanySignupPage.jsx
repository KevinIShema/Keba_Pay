import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { signupCompany } from "../../services/companyService";

const PHONE_REGEX = /^0[7][0-9]{8}$/;

function validate(form) {
  const errors = {};

  if (!form.company_name.trim()) {
    errors.company_name = "Company name is required";
  }

  if (!form.full_name.trim()) {
    errors.full_name = "Your full name is required";
  }

  if (!PHONE_REGEX.test(form.phone_number.trim())) {
    errors.phone_number = "Enter a valid Rwanda phone number (e.g. 078XXXXXXX)";
  }

  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address";
  }

  if (form.password.length < 8) {
    errors.password = "Password must be at least 8 characters";
  }

  return errors;
}

function CompanySignupPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    company_name: "",
    registration_number: "",
    full_name: "",
    phone_number: "",
    email: "",
    password: "",
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const errors = validate(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsLoading(true);
    setMessage("");

    try {
      await signupCompany({
        company_name: form.company_name.trim(),
        registration_number: form.registration_number.trim() || undefined,
        full_name: form.full_name.trim(),
        phone_number: form.phone_number.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      navigate("/onboard/success");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          error.response?.data?.errors?.[0]?.msg ||
          "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="keba-login-page">
      <form onSubmit={handleSubmit} className="keba-login-card">
        <h1 className="keba-login-title">Register your gas station</h1>
        <p className="keba-login-subtitle">
          Apply to bring your gas company onto Keba Pay
        </p>

        <label className="keba-login-label">Company name</label>
        <input
          className="keba-login-input"
          type="text"
          value={form.company_name}
          onChange={updateField("company_name")}
          placeholder="e.g. Kigali Fuel Ltd"
        />
        {fieldErrors.company_name && (
          <p className="keba-login-field-error">{fieldErrors.company_name}</p>
        )}

        <label className="keba-login-label">Registration number (optional)</label>
        <input
          className="keba-login-input"
          type="text"
          value={form.registration_number}
          onChange={updateField("registration_number")}
          placeholder="e.g. RC12345"
        />

        <label className="keba-login-label">Your full name</label>
        <input
          className="keba-login-input"
          type="text"
          value={form.full_name}
          onChange={updateField("full_name")}
          placeholder="Owner's full name"
        />
        {fieldErrors.full_name && (
          <p className="keba-login-field-error">{fieldErrors.full_name}</p>
        )}

        <label className="keba-login-label">Phone number</label>
        <input
          className="keba-login-input"
          type="tel"
          value={form.phone_number}
          onChange={updateField("phone_number")}
          placeholder="078XXXXXXX"
        />
        {fieldErrors.phone_number && (
          <p className="keba-login-field-error">{fieldErrors.phone_number}</p>
        )}

        <label className="keba-login-label">Email</label>
        <input
          className="keba-login-input"
          type="email"
          value={form.email}
          onChange={updateField("email")}
          placeholder="owner@example.com"
        />
        {fieldErrors.email && (
          <p className="keba-login-field-error">{fieldErrors.email}</p>
        )}

        <label className="keba-login-label">Password</label>
        <input
          className="keba-login-input"
          type="password"
          value={form.password}
          onChange={updateField("password")}
          placeholder="At least 8 characters"
        />
        {fieldErrors.password && (
          <p className="keba-login-field-error">{fieldErrors.password}</p>
        )}

        <button className="keba-login-button" disabled={isLoading}>
          {isLoading ? "Submitting..." : "Submit application"}
        </button>

        {message && <p className="keba-login-error">{message}</p>}

        <p className="keba-login-switch">
          Already registered? <Link to="/">Log in</Link>
        </p>
      </form>
    </div>
  );
}

export default CompanySignupPage;
