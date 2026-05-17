import 'package:flutter/material.dart';
import 'fuel_service.dart';
import 'fuel_receipt_screen.dart';
import 'fuel_error_helper.dart';

class FuelConfirmationScreen extends StatefulWidget {
  final String stationCode;
  final int amount;
  final String fuelType; 
  final Map<String, dynamic> branch;

  const FuelConfirmationScreen({
    super.key,
    required this.stationCode,
    required this.amount,
    required this.fuelType, 
    required this.branch,
  });

  @override
  State<FuelConfirmationScreen> createState() =>
      _FuelConfirmationScreenState();
}

class _FuelConfirmationScreenState extends State<FuelConfirmationScreen> {
  final pinController = TextEditingController();
  final fuelService = FuelService();

  bool isPaying = false;
  String? message;
  bool isSuccess = false;

  Future<void> confirmPayment() async {
    final pin = pinController.text.trim();

    if (!RegExp(r'^[0-9]{4}$').hasMatch(pin)) {
      setState(() {
        message = "Enter a valid 4-digit transaction PIN";
        isSuccess = false;
      });
      return;
    }

    setState(() {
      isPaying = true;
      message = null;
      isSuccess = false;
    });

    // --- SEND FUEL TYPE TO BACKEND (lowercase enforced) ---
    final result = await fuelService.payFuelManual(
      branchCode: widget.stationCode,
      amount: widget.amount,
      transactionPin: pin,
      // fuelType: selectedFuelType,  ??? why  ..does it show an error?
      fuelType: widget.fuelType.toLowerCase()
    );

    setState(() {
      isPaying = false;
      isSuccess = result["success"];
      message = FuelErrorHelper.friendlyMessage(result["message"]);
    });

    if (result["success"] == true && mounted) {
      final data = result["data"];

      final receiptResult = await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => FuelReceiptScreen(
            transaction: data["transaction"],
            fuelPayment: data["fuel_payment"],
          ),
        ),
      );

      if (receiptResult == true && mounted) {
        Navigator.pop(context, true);
      }
    }
  }

  @override
  void dispose() {
    pinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final branchName = widget.branch["branch_name"];
    final companyName = widget.branch["company_name"];
    final location = widget.branch["location"];
    final district = widget.branch["district"];

    return Scaffold(
      appBar: AppBar(
        title: const Text("Confirm Fuel Payment"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: ListTile(
                leading: const Icon(Icons.local_gas_station),
                title: Text("$companyName - $branchName"),
                subtitle: Text("$location, $district"),
              ),
            ),

            const SizedBox(height: 16),

            Card(
              child: ListTile(
                title: const Text("Station Code"),
                trailing: Text(widget.stationCode),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Amount"),
                trailing: Text("${widget.amount} RWF"),
              ),
            ),

            // --- SHOW FUEL TYPE ---
            Card(
              child: ListTile(
                title: const Text("Fuel Type"),
                trailing: Text(widget.fuelType.toUpperCase()), // <-- UPDATED
              ),
            ),

            const SizedBox(height: 20),

            TextField(
              controller: pinController,
              keyboardType: TextInputType.number,
              obscureText: true,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "Transaction PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 20),

            ElevatedButton(
              onPressed: isPaying ? null : confirmPayment,
              child: isPaying
                  ? const CircularProgressIndicator()
                  : const Text("Confirm & Pay"),
            ),

            if (message != null) ...[
              const SizedBox(height: 20),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: isSuccess ? Colors.green : Colors.red,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
