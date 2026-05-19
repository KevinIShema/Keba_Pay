import 'package:flutter/material.dart';

class FuelReceiptContent extends StatelessWidget {
  final Map<String, dynamic> payment;
  final String buttonText;
  final VoidCallback onButtonPressed;

  const FuelReceiptContent({
    super.key,
    required this.payment,
    required this.buttonText,
    required this.onButtonPressed,
  });

  @override
  Widget build(BuildContext context) {
    final companyName = payment["company_name"] ?? "N/A";
    final branchName = payment["branch_name"] ?? "N/A";
    final branchCode = payment["branch_code"] ?? payment["station_code"] ?? "N/A";
    final location = payment["location"] ?? "N/A";
    final district = payment["district"] ?? "N/A";

    final amount = payment["amount"] ?? "0";
    final fuelType = payment["fuel_type"] ?? "N/A";
    final paymentMethod = payment["payment_method"] ?? "N/A";
    final status = payment["status"] ?? "N/A";

    final transactionReference =
        payment["transaction_reference"] ??
        payment["reference"] ??
        "N/A";

    final createdAt = payment["created_at"] ?? payment["paid_at"] ?? "N/A";

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Card(
        elevation: 2,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
        ),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(
                Icons.local_gas_station,
                size: 58,
                color: Colors.green,
              ),

              const SizedBox(height: 12),

              const Text(
                "Fuel Payment Receipt",
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),

              const SizedBox(height: 8),

              Text(
                "$amount RWF",
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 31,
                  fontWeight: FontWeight.bold,
                ),
              ),

              const SizedBox(height: 8),

              _statusChip(status),

              const SizedBox(height: 24),

              _sectionTitle("Station Details"),
              _receiptRow("Company", companyName.toString()),
              _receiptRow("Station", branchName.toString()),
              _receiptRow("Station Code", branchCode.toString()),
              _receiptRow("Location", "$location, $district"),

              const Divider(height: 32),

              _sectionTitle("Payment Details"),
              _receiptRow("Fuel Type", fuelType.toString().toUpperCase()),
              _receiptRow(
                "Payment Method",
                paymentMethod.toString().toUpperCase(),
              ),
              _receiptRow("Status", status.toString().toUpperCase()),
              _receiptRow("Date", createdAt.toString()),

              const Divider(height: 32),

              _sectionTitle("Reference"),
              _receiptRow("Receipt No.", transactionReference.toString()),

              const SizedBox(height: 18),

              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.orange.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: Colors.orange.withOpacity(0.25),
                  ),
                ),
                child: const Text(
                  "Fiscal invoice / EBM details will be available in a future update.",
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),

              const SizedBox(height: 22),

              ElevatedButton.icon(
                onPressed: onButtonPressed,
                icon: const Icon(Icons.check_circle_outline),
                label: Text(buttonText),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        title,
        style: const TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.bold,
          color: Colors.black87,
        ),
      ),
    );
  }

  Widget _receiptRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 4,
            child: Text(
              label,
              style: const TextStyle(
                color: Colors.grey,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          Expanded(
            flex: 6,
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _statusChip(dynamic statusValue) {
    final status = statusValue.toString().toLowerCase();

    Color color;

    if (status == "completed" || status == "paid" || status == "success") {
      color = Colors.green;
    } else if (status == "pending") {
      color = Colors.orange;
    } else {
      color = Colors.red;
    }

    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 7,
        ),
        decoration: BoxDecoration(
          color: color.withOpacity(0.12),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: color.withOpacity(0.35),
          ),
        ),
        child: Text(
          statusValue.toString().toUpperCase(),
          style: TextStyle(
            color: color,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
    );
  }
}