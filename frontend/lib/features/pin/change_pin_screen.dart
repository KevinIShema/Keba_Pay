import 'package:flutter/material.dart';
import 'pin_service.dart';

class ChangePinScreen extends StatefulWidget {
  const ChangePinScreen({super.key});

  @override
  State<ChangePinScreen> createState() => _ChangePinScreenState();
}

class _ChangePinScreenState extends State<ChangePinScreen> {
  final oldPinController = TextEditingController();
  final newPinController = TextEditingController();
  final confirmNewPinController = TextEditingController();

  final pinService = PinService();

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  Future<void> handleChangePin() async {
    final oldPin = oldPinController.text.trim();
    final newPin = newPinController.text.trim();
    final confirmNewPin = confirmNewPinController.text.trim();

    if (!RegExp(r'^[0-9]{4}$').hasMatch(oldPin) ||
        !RegExp(r'^[0-9]{4}$').hasMatch(newPin)) {
      setState(() {
        message = "PIN must be exactly 4 digits";
        isSuccess = false;
      });
      return;
    }

    if (newPin != confirmNewPin) {
      setState(() {
        message = "New PINs do not match";
        isSuccess = false;
      });
      return;
    }

    setState(() {
      isLoading = true;
      message = null;
      isSuccess = false;
    });

    final result = await pinService.changePin(
      oldPin: oldPin,
      newPin: newPin,
    );

    setState(() {
      isLoading = false;
      message = result["message"];
      isSuccess = result["success"];
    });
  }

  @override
  void dispose() {
    oldPinController.dispose();
    newPinController.dispose();
    confirmNewPinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Change Transaction PIN"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            TextField(
              controller: oldPinController,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "Old PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 16),

            TextField(
              controller: newPinController,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "New PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 16),

            TextField(
              controller: confirmNewPinController,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: "Confirm New PIN",
                border: OutlineInputBorder(),
                counterText: "",
              ),
            ),

            const SizedBox(height: 24),

            ElevatedButton(
              onPressed: isLoading ? null : handleChangePin,
              child: isLoading
                  ? const CircularProgressIndicator()
                  : const Text("Change PIN"),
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