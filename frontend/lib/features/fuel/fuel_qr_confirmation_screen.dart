import 'package:flutter/material.dart';
import 'fuel_service.dart';
import 'fuel_receipt_screen.dart';
import 'fuel_error_helper.dart';

class FuelQrConfirmationScreen extends StatefulWidget {
  final String fuelRequestId;

  const FuelQrConfirmationScreen({
    super.key,
    required this.fuelRequestId,
  });

  @override
  State<FuelQrConfirmationScreen> createState() =>
      _FuelQrConfirmationScreenState();
}

class _FuelQrConfirmationScreenState extends State<FuelQrConfirmationScreen> {
  final pinController = TextEditingController();
  final fuelService = FuelService();

  bool isLoading = true;
  bool isPaying = false;

  Map<String, dynamic>? fuelRequest;
  String? message;
  bool isSuccess = false;

  @override
  void initState() {
    super.initState();
    loadFuelRequest();
  }

  Future<void> loadFuelRequest() async {
    final result = await fuelService.getFuelRequestById(widget.fuelRequestId);

    setState(() {
      isLoading = false;
      isSuccess = result["success"];
      message = FuelErrorHelper.friendlyMessage(result["message"]);
      fuelRequest = result["fuel_request"];
    });
  }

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

    final result = await fuelService.payFuelRequest(
      requestId: widget.fuelRequestId,
      transactionPin: pin,
    );

    setState(() {
      isPaying = false;
      isSuccess = result["success"];
      message = result["message"];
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
    final branchName = fuelRequest?["branch_name"];
    final companyName = fuelRequest?["company_name"];
    final location = fuelRequest?["location"];
    final district = fuelRequest?["district"];
    final amount = fuelRequest?["amount"];
    final fuelType = fuelRequest?["fuel_type"];
    final pumpNumber = fuelRequest?["pump_number"];

    return Scaffold(
      appBar: AppBar(
        title: const Text("Confirm Fuel QR Payment"),
      ),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (fuelRequest != null) ...[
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
                        title: const Text("Amount"),
                        trailing: Text("$amount RWF"),
                      ),
                    ),

                    Card(
                      child: ListTile(
                        title: const Text("Fuel Type"),
                        trailing: Text(fuelType.toString().toUpperCase()),
                      ),
                    ),

                    if (pumpNumber != null)
                      Card(
                        child: ListTile(
                          title: const Text("Pump"),
                          trailing: Text(pumpNumber.toString()),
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
                  ],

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