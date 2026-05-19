// 


function SummaryCard({ title, value }) {
  return (
    <div className="card summary-card">
      <p className="summary-card-title">{title}</p>
      <h2 className="summary-card-value">{value}</h2>
    </div>
  );
}

export default SummaryCard;