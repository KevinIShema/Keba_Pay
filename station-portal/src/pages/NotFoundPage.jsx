function NotFoundPage() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.code}>404</h1>

        <p style={styles.message}>Page not found.</p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    fontFamily: "Arial, sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    background: "#fff",
    padding: 34,
    borderRadius: 16,
    boxShadow: "0 12px 35px rgba(0,0,0,0.08)",
    textAlign: "center",
  },
  code: {
    fontSize: 72,
    margin: 0,
    color: "#111827",
    lineHeight: 1,
  },
  message: {
    marginTop: 14,
    color: "#6b7280",
    fontSize: 18,
    fontWeight: 600,
  },
};

export default NotFoundPage;