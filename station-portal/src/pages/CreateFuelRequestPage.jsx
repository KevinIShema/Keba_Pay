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

    if (isLoading) return;

    const parsedAmount = Number(amount);

    if (!Number.isInteger(parsedAmount) || parsedAmount < 100) {
      setIsSuccess(false);
      setMessage("Enter a valid amount. Minimum is 100 RWF.");
      return;
    }

    if (!["petrol", "diesel"].includes(fuelType)) {
      setIsSuccess(false);
      setMessage("Please select a valid fuel type.");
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
        pumpNumber: pumpNumber.trim(),
      });

      const createdFuelRequest =
        data?.fuel_request || data?.request || data?.fuelRequest || null;

      const generatedRequestId =
        data?.qr_payload?.fuel_request_id ||
        createdFuelRequest?.id ||
        data?.request_id ||
        data?.id;

      if (!createdFuelRequest || !generatedRequestId) {
        setIsSuccess(false);
        setMessage("Fuel request was created, but QR details were missing.");
        return;
      }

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
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
          >
            My QR Requests
          </button>
        </>
      }
    >
      <div className="layout-grid">
        <form onSubmit={createRequest} className="card">
          <h2 className="section-title">Fuel details</h2>

          <label className="form-label">Amount (RWF)</label>
          <input
            className="form-input"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Example: 10000"
            min="100"
            required
            disabled={isLoading}
          />

          <label className="form-label">Fuel type</label>
          <select
            className="form-input"
            value={fuelType}
            onChange={(e) => setFuelType(e.target.value)}
            disabled={isLoading}
          >
            <option value="petrol">Petrol</option>
            <option value="diesel">Diesel</option>
          </select>

          <label className="form-label">Pump number</label>
          <input
            className="form-input"
            value={pumpNumber}
            onChange={(e) => setPumpNumber(e.target.value)}
            placeholder="Example: PUMP-1"
            disabled={isLoading}
          />

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={isLoading}
          >
            {isLoading ? "Generating..." : "Generate QR"}
          </button>

          {message && (
            <p className={isSuccess ? "message-success" : "message-error"}>
              {message}
            </p>
          )}
        </form>

        <div className="card">
          <h2 className="section-title">QR Code</h2>

          {!qrPayload || !fuelRequest ? (
            <EmptyState
              title="No QR generated yet"
              message="Enter fuel details and generate a QR for the driver to scan."
            />
          ) : (
            <div className="qr-box">
              <QRCodeCanvas value={qrPayload} size={260} />

              <div className="request-details">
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
                  <strong>Status:</strong>{" "}
                  {(fuelRequest.status || "pending").toUpperCase()}
                </p>

                <p>
                  <strong>Expires:</strong>{" "}
                  {fuelRequest.expires_at
                    ? new Date(fuelRequest.expires_at).toLocaleString()
                    : "N/A"}
                </p>
              </div>

              <button className="btn btn-secondary" onClick={resetForm}>
                Create Another Request
              </button>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}

export default CreateFuelRequestPage;