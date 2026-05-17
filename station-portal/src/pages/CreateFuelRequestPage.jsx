import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import PortalLayout from "../components/PortalLayout";
import { createFuelRequest } from "../services/fuelRequestService";
import EmptyState from "../components/EmptyState";

function CreateFuelRequestPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [amount, setAmount] = useState("");
  const [fuelType, setFuelType] = useState("petrol");
  const [pumpNumber, setPumpNumber] = useState("");

  const [fuelRequest, setFuelRequest] = useState(null);
  const [qrPayload, setQrPayload] = useState(null);

  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const createRequest = async (e) => {
    e.preventDefault();

    const parsedAmount = Number(amount);

    if (!Number.isInteger(parsedAmount) || parsedAmount < 100) {
      setIsSuccess(false);
      setMessage("Enter a valid amount. Minimum is 100 RWF.");
      return;
    }

    setIsLoading(true);
    setMessage("");
    setIsSuccess(false);
    setFuelRequest(null);
    setQrPayload(null);

    try {
      const data = await createFuelRequest({
        branchCode,
        amount: parsedAmount,
        fuelType,
        pumpNumber,
      });

      console.log("Full backend response:", data);

      const createdFuelRequest =
        data?.fuel_request || data?.request || data?.fuelRequest || null;

      const generatedRequestId =
        data?.qr_payload?.fuel_request_id ||
        createdFuelRequest?.id ||
        data?.request_id ||
        data?.id;

      if (!createdFuelRequest) {
        setIsSuccess(false);
        setMessage("Fuel request created, but request details were missing.");
        return;
      }

      if (!generatedRequestId) {
        setIsSuccess(false);
        setMessage("Fuel request created, but QR request ID was missing.");
        return;
      }

      console.log("Generated QR payload:", generatedRequestId);

      setFuelRequest(createdFuelRequest);
      setQrPayload(String(generatedRequestId));
      setIsSuccess(true);
      setMessage("Fuel request created. Show this QR to the driver.");
    } catch (error) {
      setIsSuccess(false);
      setMessage(
        error.response?.data?.message || "Failed to create fuel request."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setAmount("");
    setFuelType("petrol");
    setPumpNumber("");
    setFuelRequest(null);
    setQrPayload(null);
    setMessage("");
    setIsSuccess(false);
  };

  return (
    <PortalLayout
      title="Create Fuel Request"
      subtitle={`Station code: ${branchCode}`}
      actions={
        <>
          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
          >
            My QR Requests
          </button>

          <button
            style={styles.secondaryButton}
            onClick={() => navigate("/stations")}
          >
            Back to Stations
          </button>
        </>
      }
    >
      <div style={styles.layout}>
        <form onSubmit={createRequest} style={styles.card}>
          <h2>Fuel details</h2>

          <label style={styles.label}>Amount (RWF)</label>
          <input
            style={styles.input}
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Example: 10000"
            min="100"
            required
          />

          <label style={styles.label}>Fuel type</label>
          <select
            style={styles.input}
            value={fuelType}
            onChange={(e) => setFuelType(e.target.value)}
          >
            <option value="petrol">Petrol</option>
            <option value="diesel">Diesel</option>
          </select>

          <label style={styles.label}>Pump number</label>
          <input
            style={styles.input}
            value={pumpNumber}
            onChange={(e) => setPumpNumber(e.target.value)}
            placeholder="Example: PUMP-1"
          />

          <button type="submit" style={styles.button} disabled={isLoading}>
            {isLoading ? "Generating..." : "Generate QR"}
          </button>

          {message && (
            <p style={isSuccess ? styles.success : styles.error}>{message}</p>
          )}

          {qrPayload && (
            <p style={styles.qrPayloadText}>
              QR Payload: <span>{qrPayload}</span>
            </p>
          )}
        </form>

        <div style={styles.card}>
          <h2>QR Code</h2>

          {!qrPayload || !fuelRequest ? (
            <EmptyState
              title="No QR generated yet"
              message="Enter fuel details and generate a QR for the driver to scan."
            />
          ) : (
            <div style={styles.qrBox}>
              <QRCodeCanvas value={qrPayload} size={260} />

              <div style={styles.requestDetails}>
                <p>
                  <strong>Amount:</strong> {fuelRequest.amount} RWF
                </p>
                <p>
                  <strong>Fuel:</strong>{" "}
                  {fuelRequest.fuel_type?.toUpperCase() || "N/A"}
                </p>
                <p>
                  <strong>Pump:</strong>{" "}
                  {fuelRequest.pump_number || "Not specified"}
                </p>
                <p>
                  <strong>Status:</strong> {fuelRequest.status || "pending"}
                </p>
                <p>
                  <strong>Expires:</strong>{" "}
                  {fuelRequest.expires_at
                    ? new Date(fuelRequest.expires_at).toLocaleString()
                    : "N/A"}
                </p>
              </div>

              <button style={styles.secondaryButton} onClick={resetForm}>
                Create Another Request
              </button>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}

const styles = {
  layout: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: 20,
  },
  card: {
    background: "#fff",
    padding: 22,
    borderRadius: 14,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  label: {
    display: "block",
    marginBottom: 6,
    fontWeight: 700,
  },
  input: {
    width: "100%",
    padding: 12,
    marginBottom: 16,
    border: "1px solid #ddd",
    borderRadius: 8,
    fontSize: 15,
    boxSizing: "border-box",
  },
  button: {
    width: "100%",
    padding: 13,
    border: "none",
    borderRadius: 8,
    background: "#111827",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 15,
  },
  secondaryButton: {
    padding: "11px 14px",
    border: "none",
    borderRadius: 8,
    background: "#e5e7eb",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
  },
  qrBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 16,
  },
  requestDetails: {
    width: "100%",
    background: "#f9fafb",
    padding: 14,
    borderRadius: 10,
  },
  qrPayloadText: {
    marginTop: 10,
    fontWeight: 700,
    color: "#111827",
    wordBreak: "break-all",
  },
  success: {
    marginTop: 16,
    color: "green",
    fontWeight: 700,
  },
  error: {
    marginTop: 16,
    color: "red",
    fontWeight: 700,
  },
};

export default CreateFuelRequestPage;