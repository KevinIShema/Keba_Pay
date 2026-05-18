function SummaryCard({ title, value }) {
  return (
    <div style={styles.card}>
      <p style={styles.cardTitle}>{title}</p>
      <h2 style={styles.cardValue}>{value}</h2>
    </div>
  );
}

const styles = {
  card: {
    background: "#fff",
    padding: 18,
    borderRadius: 14,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  cardTitle: {
    color: "#000000",
    margin: 0,
    fontSize: 14,
  },
  cardValue: {
  margin: "8px 0 0",
  fontSize: 24,
  fontWeight: 700,
  color: "#059669", // green
},

};

export default SummaryCard;