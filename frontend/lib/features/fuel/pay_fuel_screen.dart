import 'package:flutter/material.dart';
import 'fuel_service.dart';
import 'fuel_confirmation_screen.dart';
import 'fuel_qr_scanner_screen.dart';
import 'fuel_history_screen.dart';
import 'fuel_error_helper.dart';

class PayFuelScreen extends StatefulWidget {
  const PayFuelScreen({super.key});

  @override
  State<PayFuelScreen> createState() => _PayFuelScreenState();
}

class _PayFuelScreenState extends State<PayFuelScreen> {
  final stationCodeController = TextEditingController();
  final amountController = TextEditingController();

  final fuelService = FuelService();

  String selectedFuelType = "petrol"; // <-- Correct fuel type state
  String? message;
  bool isLoading = false;

  Future<void> continueToConfirmation() async {
    final stationCode = stationCodeController.text.trim().toUpperCase();
    final amount = int.tryParse(amountController.text.trim());

    // --- VALIDATION ---
    if (stationCode.isEmpty) {
      setState(() => message = "Enter station payment code");
      return;
    }

    if (amount == null || amount <= 0) {
      setState(() => message = "Enter a valid amount");
      return;
    }

    if (amount < 100) {
      setState(() => message = "Minimum fuel payment amount is 100 RWF");
      return;
    }


    setState(() {
      isLoading = true;
      message = null;
    });

    final result = await fuelService.getBranchByCode(stationCode);

    setState(() => isLoading = false);

    if (result["success"] != true) {
      setState(() {
        message = FuelErrorHelper.friendlyMessage(result["message"]);
      });
      return;
    }

    final branch = result["branch"];

    if (!mounted) return;

    final navigationResult = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => FuelConfirmationScreen(
          stationCode: stationCode,
          amount: amount,
          fuelType: selectedFuelType, // <-- Pass correctly
          branch: branch,
        ),
      ),
    );

    if (navigationResult == true && mounted) {
      Navigator.pop(context, true);
    }
  }

  @override
  void dispose() {
    stationCodeController.dispose();
    amountController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Pay Fuel"),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // --- Payment History Button ---
            ElevatedButton.icon(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const FuelHistoryScreen(),
                  ),
                );
              },
              icon: const Icon(Icons.history),
              label: const Text("Fuel Payment History"),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.blueGrey[50],
                foregroundColor: Colors.blueGrey[900],
                padding: const EdgeInsets.symmetric(vertical: 12),
                elevation: 0,
                side: BorderSide(color: Colors.blueGrey.shade100),
              ),
            ),

            const SizedBox(height: 16),

            // --- QR Scanner Button ---
            ElevatedButton.icon(
              onPressed: () async {
                final result = await Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const FuelQrScannerScreen(),
                  ),
                );

                if (result == true && mounted) {
                  Navigator.pop(context, true);
                }
              },
              icon: const Icon(Icons.qr_code_scanner),
              label: const Text("Scan Fuel QR Code"),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 12),
              ),
            ),

            const SizedBox(height: 25),

            const Row(
              children: [
                Expanded(child: Divider()),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 10),
                  child: Text(
                    "OR ENTER MANUALLY",
                    style: TextStyle(
                      color: Colors.grey,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                Expanded(child: Divider()),
              ],
            ),

            const SizedBox(height: 25),

            // --- Manual Entry Section ---
            TextField(
              controller: stationCodeController,
              textCapitalization: TextCapitalization.characters,
              onChanged: (_) {
                if (message != null) {
                  setState(() => message = null);
                }
              },
              decoration: const InputDecoration(
                labelText: "Station payment code",
                hintText: "Example: KP58291",
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.numbers),
              ),
            ),

            const SizedBox(height: 16),

            TextField(
              controller: amountController,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: "Amount (RWF)",
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.money),
              ),
            ),

            const SizedBox(height: 16),

            // --- Fuel Type Dropdown ---
            DropdownButtonFormField<String>(
              value: selectedFuelType,
              decoration: const InputDecoration(
                labelText: "Fuel Type",
                border: OutlineInputBorder(),
              ),
              items: const [
                DropdownMenuItem(
                  value: "petrol",
                  child: Text("Petrol"),
                ),
                DropdownMenuItem(
                  value: "diesel",
                  child: Text("Diesel"),
                ),
              ],
              onChanged: (value) {
                if (value == null) return;

                setState(() {
                  selectedFuelType = value;
                });
              },
            ),

            const SizedBox(height: 24),

            ElevatedButton(
              onPressed: isLoading ? null : continueToConfirmation,
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 15),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: isLoading
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text(
                      "Continue",
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                    ),
            ),

            if (message != null) ...[
              const SizedBox(height: 20),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.red[50],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  message!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Colors.red,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
