function ErrorBox({ message = "Something went wrong." }) {
  return (
    <div style={styles.card}>
      <strong>Error</strong>
      <p>{message}</p>
    </div>
  );
}

const styles = {
  card: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "#dc2626",
    border: "1px solid #fecaca",
    boxShadow: "0 6px 18px rgba(0,0,0,0.04)",
  },
};

export default ErrorBox;