import 'package:flutter/material.dart';
import '../../core/phone_utils.dart';
import 'airtime_service.dart';

class AirtimeScreen extends StatefulWidget {
  const AirtimeScreen({super.key});

  @override
  State<AirtimeScreen> createState() => _AirtimeScreenState();
}

class _AirtimeScreenState extends State<AirtimeScreen> {
  final phoneController = TextEditingController();
  final amountController = TextEditingController();
  final pinController = TextEditingController();

  final airtimeService = AirtimeService();

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  Future<void> handleBuyAirtime() async {
    final phone = PhoneUtils.cleanRwandaPhone(phoneController.text.trim());
    final amount = int.tryParse(amountController.text.trim());
    final pin = pinController.text.trim();

    if (!PhoneUtils.isValidRwandaPhone(phone)) {
      setState(() {
        message = "Enter a valid Rwanda phone number";
        isSuccess = false;
      });
      return;
    }

    if (amount == null) {
      setState(() {
        message = "Enter a valid amount";
        isSuccess = false;
      });
      return;
    }

    if (amount < 100) {
      setState(() {
        message = "Minimum airtime amount is 100 RWF";
        isSuccess = false;
      });
      return;
    }

    if (!RegExp(r'^[0-9]{4}$').hasMatch(pin)) {
      setState(() {
        message = "Enter a valid 4-digit transaction PIN";
        isSuccess = false;
      });
      return;
    }

    setState(() {
      isLoading = true;
      message = null;
      isSuccess = false;
    });

    final result = await airtimeService.buyAirtime(
      phoneNumber: phone,
      amount: amount,
      transactionPin: pin,
    );

    setState(() {
      isLoading = false;
      isSuccess = result["success"];
      message = result["message"];
    });
  }

  @override
  void dispose() {
    phoneController.dispose();
    amountController.dispose();
    pinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Buy Airtime"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            TextField(
              controller: phoneController,
              keyboardType: TextInputType.phone,
              onChanged: (value) {
                final cleaned = PhoneUtils.cleanRwandaPhone(value);

                if (cleaned != value) {
                  phoneController.value = TextEditingValue(
                    text: cleaned,
                    selection: TextSelection.collapsed(offset: cleaned.length),
                  );
                }
              },
              decoration: const InputDecoration(
                labelText: "Phone number",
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

            const SizedBox(height: 16),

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

            const SizedBox(height: 24),

            ElevatedButton(
              onPressed: isLoading ? null : handleBuyAirtime,
              child: isLoading
                  ? const CircularProgressIndicator()
                  : const Text("Buy Airtime"),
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