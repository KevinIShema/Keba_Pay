import 'package:flutter/material.dart';
import 'widgets/fuel_receipt_content.dart';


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
      body: FuelReceiptContent(
        payment: fuelPayment,
        buttonText: "Done",
        onButtonPressed: () {
          Navigator.pop(context, true);
        },
      ),
    );

    
  }
}