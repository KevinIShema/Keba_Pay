function ErrorBox({ message = "Something went wrong." }) {
  return (
    <div className="error-box">
      <strong>Error</strong>
      <p>{message}</p>
    </div>
  );
}

export default ErrorBox;