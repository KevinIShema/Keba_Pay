import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import PortalLayout from "../components/PortalLayout";
import { createFuelRequest } from "../services/fuelRequestService";
import { canViewStationManagement } from "../utils/roles";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";


const createRequest = async (e) => {
  e.preventDefault();
  console.log("CREATE REQUEST CLICKED"); // <-- MUST SHOW

function CreateFuelRequestPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [amount, setAmount] = useState("");
  const [fuelType, setFuelType] = useState("petrol");
  const [pumpNumber, setPumpNumber] = useState("");

  const [fuelRequest, setFuelRequest] = useState(null);
  const [qrPayload, setQrPayload] = useState(null);

  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const createRequest = async (e) => {
    e.preventDefault();

    const parsedAmount = Number(amount);

    if (!parsedAmount || parsedAmount < 100) {
      setMessage("Enter a valid amount. Minimum is 100 RWF.");
      return;
    }

    setIsLoading(true);
    setMessage("");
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
      // setFuelRequest(data.fuel_request);
      // setQrPayload(data.qr_payload.fuel_request_id);
      
      
      // this is the changed QR generation
      const generatedRequestId =
        data?.qr_payload?.fuel_request_id ||
        data?.fuel_request?.id ||
        data?.request?.id;

      if (!generatedRequestId) {
        setMessage("Fuel request created, but QR request ID was missing.");
        return;

      }
      console.log("Generated QR payload:", generatedRequestId);
      setQrPayload(generatedRequestId);
      
    
      //changed QR generation 

      setMessage("Fuel request created. Show this QR to the driver.");
    } catch (error) {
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

            {/* <button
              style={styles.secondaryButton}
              onClick={() => navigate("/stations")}
            >
              Back to Stations
            </button> */}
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

            <button style={styles.button} disabled={isLoading}>
            {isLoading ? "Generating..." : "Generate QR"}
            </button>
             

            {qrPayload && (
              <p style={{ marginTop: 10, fontWeight: "bold" }}>
                QR Payload: {qrPayload}
              </p>
            )}
            <button type="submit" style={styles.button} disabled={isLoading}>
              {isLoading ? "Generating..." : "Generate QR"}
            </button>



            {message && (
            <p style={fuelRequest ? styles.success : styles.error}>{message}</p>
            )}
        </form>

        <div style={styles.card}>
            <h2>QR Code</h2>

            {!qrPayload ? (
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
                    <strong>Fuel:</strong> {fuelRequest.fuel_type?.toUpperCase()}
                </p>
                <p>
                    <strong>Pump:</strong>{" "}
                    {fuelRequest.pump_number || "Not specified"}
                </p>
                <p>
                    <strong>Status:</strong> {fuelRequest.status}
                </p>
                <p>
                    <strong>Expires:</strong>{" "}
                    {new Date(fuelRequest.expires_at).toLocaleString()}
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
  page: {
    minHeight: "100vh",
    padding: 24,
    background: "#f3f4f6",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  subtle: {
    color: "#666",
    marginTop: 4,
  },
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
  emptyQr: {
    minHeight: 260,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#666",
    border: "1px dashed #ccc",
    borderRadius: 12,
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