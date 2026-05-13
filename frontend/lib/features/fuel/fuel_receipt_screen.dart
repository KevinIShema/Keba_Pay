import 'package:flutter/material.dart';

class FuelReceiptScreen extends StatelessWidget {
  final Map<String, dynamic> transaction;
  final Map<String, dynamic> fuelPayment;

  const FuelReceiptScreen({
    super.key,
    required this.transaction,
    required this.fuelPayment,
  });

  @override
  Widget build(BuildContext context) {
    final fuelType = fuelPayment["fuel_type"] ?? "Not specified";

    return Scaffold(
      appBar: AppBar(
        title: const Text("Fuel Receipt"),
        automaticallyImplyLeading: false,
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Icon(
              Icons.check_circle,
              color: Colors.green,
              size: 80,
            ),

            const SizedBox(height: 16),

            const Text(
              "Fuel Payment Successful",
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
              ),
            ),

            const SizedBox(height: 30),

            Card(
              child: ListTile(
                title: const Text("Station"),
                subtitle: Text(fuelPayment["branch_code"] ?? ""),
                trailing: Text(fuelPayment["branch_name"] ?? ""),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Company"),
                trailing: Text(fuelPayment["company_name"] ?? ""),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Amount"),
                trailing: Text("${fuelPayment["amount"]} RWF"),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Fuel Type"),
                trailing: Text(fuelType.toString().toUpperCase()),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Payment Method"),
                trailing: Text(fuelPayment["payment_method"] ?? "manual"),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Transaction ID"),
                subtitle: Text(transaction["id"] ?? ""),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Status"),
                trailing: Text(transaction["status"] ?? ""),
              ),
            ),

            const Spacer(),

            ElevatedButton(
              onPressed: () {
                Navigator.pop(context, true);
              },
              child: const Text("Done"),
            ),
          ],
        ),
      ),
    );
  }
}