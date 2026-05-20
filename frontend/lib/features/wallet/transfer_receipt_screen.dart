import 'package:flutter/material.dart';

class TransferReceiptScreen extends StatelessWidget {
  final Map<String, dynamic> transaction;
  final Map<String, dynamic>? cashback;

  const TransferReceiptScreen({
    super.key,
    required this.transaction,
    required this.cashback,
  });

  @override
  Widget build(BuildContext context) {
    final cashbackAmount = cashback?["amount"] ?? "0";

    return Scaffold(
      appBar: AppBar(
        title: const Text("Transfer Receipt"),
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
              "Transfer Successful",
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.bold,
              ),
            ),

            const SizedBox(height: 30),

            Card(
              child: ListTile(
                title: const Text("Amount"),
                trailing: Text("${transaction["amount"]} RWF"),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Receiver"),
                subtitle: Text(transaction["receiver_phone"]),
                trailing: Text(transaction["receiver_name"]),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Cashback Earned"),
                trailing: Text("$cashbackAmount RWF"),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Receipt No."),
                subtitle: Text(
                  transaction["reference"]?.toString() ??
                      transaction["transaction_reference"]?.toString() ??
                      "N/A",
                ),
              ),
            ),

            Card(
              child: ListTile(
                title: const Text("Status"),
                trailing: Text(transaction["status"]),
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