import { Link } from "react-router-dom";

function SignupSuccessPage() {
  return (
    <div className="keba-login-page">
      <div className="keba-login-card keba-login-card-center">
        <h1 className="keba-login-title">Application received</h1>
        <p className="keba-login-subtitle">
          Thanks for applying to join Keba Pay. Our team will review your
          gas station's details and get back to you once it's approved.
          You can log in once your account is active.
        </p>

        <Link to="/" className="keba-login-button keba-login-button-link">
          Back to login
        </Link>
      </div>
    </div>
  );
}

export default SignupSuccessPage;
