import 'package:flutter/material.dart';
import 'pin_service.dart';

class SetPinScreen extends StatefulWidget {
  const SetPinScreen({super.key});

  @override
  State<SetPinScreen> createState() => _SetPinScreenState();
}

class _SetPinScreenState extends State<SetPinScreen> {
  final pinController = TextEditingController();
  final confirmPinController = TextEditingController();
  final pinService = PinService();

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  Future<void> handleSetPin() async {
    final pin = pinController.text.trim();
    final confirmPin = confirmPinController.text.trim();

    if (!RegExp(r'^[0-9]{4}$').hasMatch(pin)) {
      setState(() {
        message = "PIN must be exactly 4 digits";
        isSuccess = false;
      });
      return;
    }

    if (pin != confirmPin) {
      setState(() {
        message = "PINs do not match";
        isSuccess = false;
      });
      return;
    }

    setState(() {
      isLoading = true;
      message = null;
    });

    final result = await pinService.setPin(pin);

    setState(() {
      isLoading = false;
      message = result["message"];
      isSuccess = result["success"];
    });
  }

  @override
  void dispose() {
    pinController.dispose();
    confirmPinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Set Transaction PIN"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            TextField(
              controller: pinController,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "Enter 4-digit PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 16),

            TextField(
              controller: confirmPinController,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "Confirm PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 24),

            ElevatedButton(
              onPressed: isLoading ? null : handleSetPin,
              child: isLoading
                  ? const CircularProgressIndicator()
                  : const Text("Set PIN"),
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