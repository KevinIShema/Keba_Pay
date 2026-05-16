function EmptyState({ title = "No data found", message }) {
  return (
    <div style={styles.card}>
      <h3 style={styles.title}>{title}</h3>
      {message && <p style={styles.message}>{message}</p>}
    </div>
  );
}

const styles = {
  card: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "#666",
    boxShadow: "0 6px 18px rgba(0,0,0,0.04)",
  },
  title: {
    margin: 0,
    color: "#111827",
  },
  message: {
    marginBottom: 0,
  },
};

export default EmptyState;