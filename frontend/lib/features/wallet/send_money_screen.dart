import 'package:flutter/material.dart';
import 'send_money_service.dart';
import 'receiver_service.dart';
import 'transfer_confirmation_screen.dart';
import '../../core/phone_utils.dart';
import '../contacts/contact_picker_screen.dart';

class SendMoneyScreen extends StatefulWidget {
  const SendMoneyScreen({super.key});

  @override
  State<SendMoneyScreen> createState() => _SendMoneyScreenState();
}

class _SendMoneyScreenState extends State<SendMoneyScreen> {
  final phoneController = TextEditingController();
  final amountController = TextEditingController();

  final sendMoneyService = SendMoneyService();
  final receiverService = ReceiverService();

  Map<String, dynamic>? verifiedReceiver;
  bool isVerifyingReceiver = false;

  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  @override
  void dispose() {
    phoneController.dispose();
    amountController.dispose();
    super.dispose();
  }

  /// Verify receiver using PhoneUtils and ReceiverService
  /// 
  Future<void> verifyReceiver() async {
    final raw = phoneController.text.trim();
    final cleanedPhone = PhoneUtils.cleanRwandaPhone(raw);

    if (cleanedPhone.isEmpty) {
      setState(() {
        message = "Enter phone number";
        isSuccess = false;
      });
      return;
    }

    if (!PhoneUtils.isValidRwandaPhone(cleanedPhone)) {
      setState(() {
        message = "Enter a valid Rwanda phone number";
        isSuccess = false;
      });
      return;
    }

    setState(() {
      isVerifyingReceiver = true;
      message = null;
      isSuccess = false;
    });

    try {
      final receiver = await receiverService.verifyReceiver(cleanedPhone);

      if (!mounted) return;

      setState(() {
        verifiedReceiver = receiver;
        phoneController.text = cleanedPhone; // keep cleaned phone in field
        isVerifyingReceiver = false;
        message = "Receiver verified";
        isSuccess = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        isVerifyingReceiver = false;
        verifiedReceiver = null;
        message = "Verification failed: ${e.toString()}";
        isSuccess = false;
      });
    }
  }

  /// Handle send money flow: validate, require verification, then navigate to confirmation
  Future<void> handleSendMoney() async {
    setState(() {
      isLoading = true;
      message = null;
      isSuccess = false;
    });

    final cleanedPhone = PhoneUtils.cleanRwandaPhone(phoneController.text.trim());
    final amount = int.tryParse(amountController.text.trim());

    // Basic validations
    if (cleanedPhone.isEmpty) {
      setState(() {
        isLoading = false;
        message = "Receiver phone is required";
        isSuccess = false;
      });
      return;
    }

    if (!PhoneUtils.isValidRwandaPhone(cleanedPhone)) {
      setState(() {
        isLoading = false;
        message = "Enter a valid Rwanda phone number";
        isSuccess = false;
      });
      return;
    }

    if (amount == null) {
      setState(() {
        isLoading = false;
        message = "Enter a valid amount";
        isSuccess = false;
      });
      return;
    }

    if (amount < 100) {
      setState(() {
        isLoading = false;
        message = "Minimum transfer amount is 100 RWF";
        isSuccess = false;
      });
      return;
    }

    if (amount > 1000000) {
      setState(() {
        isLoading = false;
        message = "Maximum transfer amount is 1,000,000 RWF";
        isSuccess = false;
      });
      return;
    }

    if (verifiedReceiver == null ||
        verifiedReceiver!["phone_number"]?.toString() != cleanedPhone) {
      setState(() {
        isLoading = false;
        message = "Please verify receiver before sending";
        isSuccess = false;
      });
      return;
    }

    // Navigate to confirmation screen
    final result = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => TransferConfirmationScreen(
          receiver: verifiedReceiver!,
          amount: amount,
        ),
      ),
    );

    if (!mounted) return;

    setState(() {
      isLoading = false;
    });

    if (result == true && mounted) {
      // Optionally pop this screen and return true to previous
      Navigator.pop(context, true);
    }
  }

  /// Choose contact from contact picker and populate phone field
  /// 
  Future<void> chooseContact() async {
    final selectedContact = await Navigator.push<Map<String, dynamic>?>(
      context,
      MaterialPageRoute(
        builder: (_) => const ContactPickerScreen(),
      ),
    );

    if (selectedContact != null && selectedContact["phone"] != null) {
      final cleanedPhone = PhoneUtils.cleanRwandaPhone(
        selectedContact["phone"].toString(),
      );

      setState(() {
        phoneController.text = cleanedPhone;
        verifiedReceiver = null;
        message = null;
        isSuccess = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Send Money"),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            ElevatedButton.icon(
              onPressed: chooseContact,
              icon: const Icon(Icons.contacts),
              label: const Text("Choose from contacts"),
            ),
            const SizedBox(height: 16),

            // Receiver phone number input
            TextField(
              controller: phoneController,
              keyboardType: TextInputType.phone,
              onChanged: (value) {
                final cleaned = PhoneUtils.cleanRwandaPhone(value);

                // Only controller if cleaned differs to avoid cursor jump

                if (cleaned != value) {
                  phoneController.value = TextEditingValue(
                    text: cleaned,
                    selection: TextSelection.collapsed(offset: cleaned.length),
                  );
                }

                setState(() {
                  verifiedReceiver = null;
                  message = null;
                  isSuccess = false;
                });
              },
              decoration: const InputDecoration(
                labelText: "Receiver phone number",
                border: OutlineInputBorder(),
              ),
            ),

            const SizedBox(height: 12),

            // Verify receiver button
            ElevatedButton(
              onPressed: isVerifyingReceiver ? null : verifyReceiver,
              child: isVerifyingReceiver
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Text("Verify Receiver"),
            ),

            if (verifiedReceiver != null) ...[
              const SizedBox(height: 12),
              Card(
                child: ListTile(
                  leading:
                      const Icon(Icons.verified_user, color: Colors.green),
                  title: Text(verifiedReceiver!["full_name"] ?? "Unknown"),
                  subtitle: Text(
                    "${verifiedReceiver!["phone_number"] ?? ''} • ${verifiedReceiver!["kyc_status"] ?? ''}",
                  ),
                ),
              ),
            ],

            const SizedBox(height: 16),

            // Amount input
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
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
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
