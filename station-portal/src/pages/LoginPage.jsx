import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { saveAuthSession } from "../utils/auth";
import { loginWithEmail } from "../services/authService";

function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    setIsLoading(true);
    setMessage("");

    try {
      const data = await loginWithEmail({
        email,
        password,
      });

      saveAuthSession({
        token: data.token,
        user: data.user,
      });

      navigate("/stations");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Login failed. Please check your credentials."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="keba-login-page">
      <form onSubmit={handleLogin} className="keba-login-card">
        <h1 className="keba-login-title">Keba Station Portal</h1>
        <p className="keba-login-subtitle">Login with your staff email</p>

        <label className="keba-login-label">Email</label>
        <input
          className="keba-login-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="attendant@example.com"
          required
        />

        <label className="keba-login-label">Password</label>
        <input
          className="keba-login-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
          required
        />

        <button className="keba-login-button" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Login"}
        </button>

        {message && <p className="keba-login-error">{message}</p>}

        <p className="keba-login-switch">
          New gas station? <Link to="/onboard">Register here</Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;