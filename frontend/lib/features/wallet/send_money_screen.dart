import 'package:flutter/material.dart';
import 'send_money_service.dart';

class SendMoneyScreen extends StatefulWidget {
  const SendMoneyScreen({super.key});

  @override
  State<SendMoneyScreen> createState() => _SendMoneyScreenState();
}

class _SendMoneyScreenState extends State<SendMoneyScreen> {
  final phoneController = TextEditingController();
  final amountController = TextEditingController();

  final sendMoneyService = SendMoneyService();

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  Future<void> handleSendMoney() async {
    setState(() {
      isLoading = true;
      message = null;
      isSuccess = false;
    });

    final amount = int.tryParse(amountController.text.trim());

    if (amount == null) {
      setState(() {
        isLoading = false;
        message = "Enter a valid amount";
      });
      return;
    }

    final result = await sendMoneyService.sendMoney(
      receiverPhone: phoneController.text.trim(),
      amount: amount,
    );

    setState(() {
      isLoading = false;
      isSuccess = result["success"];
      message = result["data"]["message"] ?? "Request completed";
    });
  }

  @override
  void dispose() {
    phoneController.dispose();
    amountController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Send Money"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            TextField(
              controller: phoneController,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: "Receiver phone number",
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),

            TextField(
              controller: amountController,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: "Amount",
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 24),

            ElevatedButton(
              onPressed: isLoading ? null : handleSendMoney,
              child: isLoading
                  ? const CircularProgressIndicator()
                  : const Text("Send Money"),
            ),

            if (message != null) ...[
              const SizedBox(height: 20),
              Text(
                message!,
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