import 'package:flutter/material.dart';
import 'send_money_service.dart';

class TransferConfirmationScreen extends StatefulWidget {
  final Map<String, dynamic> receiver;
  final int amount;

  const TransferConfirmationScreen({
    super.key,
    required this.receiver,
    required this.amount,
  });

  @override
  State<TransferConfirmationScreen> createState() =>
      _TransferConfirmationScreenState();
}

class _TransferConfirmationScreenState
    extends State<TransferConfirmationScreen> {
  final sendMoneyService = SendMoneyService();

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  Future<void> confirmTransfer() async {
    setState(() {
      isLoading = true;
      message = null;
      isSuccess = false;
    });

    final result = await sendMoneyService.sendMoney(
      receiverPhone: widget.receiver["phone_number"],
      amount: widget.amount,
    );

    setState(() {
      isLoading = false;
      isSuccess = result["success"];
      message = result["data"]["message"] ?? "Transfer completed";
    });

    if (result["success"] && mounted) {
      Future.delayed(const Duration(seconds: 1), () {
        Navigator.pop(context, true);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final estimatedCashback = (widget.amount * 0.01).floor();

    return Scaffold(
      appBar: AppBar(
        title: const Text("Confirm Transfer"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              "You are sending",
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey),
            ),
            const SizedBox(height: 8),

            Text(
              "${widget.amount} RWF",
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 34,
                fontWeight: FontWeight.bold,
              ),
            ),

            const SizedBox(height: 30),

            Card(
              child: ListTile(
                leading: const Icon(Icons.verified_user, color: Colors.green),
                title: Text(widget.receiver["full_name"]),
                subtitle: Text(
                  "${widget.receiver["phone_number"]} • ${widget.receiver["kyc_status"]}",
                ),
              ),
            ),

            const SizedBox(height: 16),

            Card(
              child: ListTile(
                leading: const Icon(Icons.card_giftcard, color: Colors.orange),
                title: const Text("Estimated Cashback"),
                subtitle: Text("$estimatedCashback RWF"),
              ),
            ),

            const Spacer(),

            if (message != null)
              Text(
                message!,
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: isSuccess ? Colors.green : Colors.red,
                  fontWeight: FontWeight.bold,
                ),
              ),

            const SizedBox(height: 16),

            ElevatedButton(
              onPressed: isLoading ? null : confirmTransfer,
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: isLoading
                  ? const CircularProgressIndicator()
                  : const Text("Confirm & Send"),
            ),
          ],
        ),
      ),
    );
  }
}