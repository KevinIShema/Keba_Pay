import 'package:flutter/material.dart';
import 'widgets/fuel_receipt_content.dart';

class FuelPaymentDetailScreen extends StatelessWidget {
  final Map<String, dynamic> payment;

  const FuelPaymentDetailScreen({
    super.key,
    required this.payment,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Fuel Receipt"),
      ),
      body: FuelReceiptContent(
        payment: payment,
        buttonText: "Back to history",
        onButtonPressed: () {
          Navigator.pop(context);
        },
      ),
    );
  }
}