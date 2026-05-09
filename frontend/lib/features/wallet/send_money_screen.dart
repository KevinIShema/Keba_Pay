import 'package:flutter/material.dart';
import 'send_money_service.dart';
import '../contacts/contact_picker_screen.dart';
import 'receiver_service.dart';
import 'transfer_confirmation_screen.dart';




class SendMoneyScreen extends StatefulWidget {
  const SendMoneyScreen({super.key});

  @override
  State<SendMoneyScreen> createState() => _SendMoneyScreenState();
}

class _SendMoneyScreenState extends State<SendMoneyScreen> {
  final phoneController = TextEditingController();
  final amountController = TextEditingController();

  
  
  
  // 
  
  final sendMoneyService = SendMoneyService();
  final receiverService = ReceiverService();

  Map<String, dynamic>? verifiedReceiver;
  bool isVerifyingReceiver = false;

  // verify receiver and check if registered on Keba Pay
  Future<void> verifyReceiver() async {
    final phone = phoneController.text.trim();

    if (phone.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text("Enter phone number")),
      );
      return;
    }

    setState(() {
      isVerifyingReceiver = true;
    });

    try {
      final receiver = await receiverService.verifyReceiver(phone);
      setState(() {
        verifiedReceiver = receiver;
        isVerifyingReceiver = false;
      });
    } catch (e) {
      setState(() {
        isVerifyingReceiver = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text("Verification failed: $e")),
        );
      }
    }
  }



  bool isLoading = false;
  String? message;
  bool isSuccess = false;

  // verify if the receiver is registered on Keba Pay
  Future<void> handleSendMoney() async {
    setState(() {
      isLoading = true; 
      message = null;
      isSuccess = false;
    });

    final receiverPhone = phoneController.text.trim();
    final amount = int.tryParse(amountController.text.trim());

    if (receiverPhone.isEmpty || amountController.text.trim().isEmpty) {
      setState(() {
        isLoading = false;
        message = "Receiver phone and amount are required";
        isSuccess = false;
      });
      return;
    }

    if (!RegExp(r'^07[0-9]{8}$').hasMatch(receiverPhone)) {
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

    if (verifiedReceiver == null) {
      setState(() {
        isLoading = false;
        message = "Please verify receiver before sending";
        isSuccess = false;
      });
      return;
    }

    // navigate to confirmation screen


    Navigator.push(
    context,
    MaterialPageRoute(
      builder: (_) => const ContactPickerScreen(),
    ),
  );



    // navigate to confirmation screen
    
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => TransferConfirmationScreen(
          receiver: verifiedReceiver!,
          amount: amount,
        ),
      ),
    );

    setState(() {
      isLoading = false;
    });

    if (result == true && mounted) {
      Navigator.pop(context, true);
    }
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




            // button to pick contact from phone's contact list
            // ElevatedButton.icon(
            //   onPressed: () async {
            //     final selectedContact = await Navigator.push(
            //       context,
            //       MaterialPageRoute(
            //         builder: (_) => const ContactPickerScreen(),
            //       ),
            //     );

            //     if (selectedContact != null) {
            //       phoneController.text = selectedContact["phone"];
            //     }
            //   },
            //   icon: const Icon(Icons.contacts),
            //   label: const Text("Choose from contacts"),
            // ),

            
            
            
            
            
            
            const SizedBox(height: 16),
            // receiver phone number input
            TextField(
              controller: phoneController,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: "Receiver phone number",
                border: OutlineInputBorder(),
              ),
            ),
            
            
            // button to verify if the receiver is registered on Keba Pay

            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: isVerifyingReceiver ? null : verifyReceiver,
              child: isVerifyingReceiver
                  ? const CircularProgressIndicator()
                  : const Text("Verify Receiver"),
            ),

            if (verifiedReceiver != null) ...[
              const SizedBox(height: 12),
              Card(
                child: ListTile(
                  leading: const Icon(Icons.verified_user, color: Colors.green),
                  title: Text(verifiedReceiver!["full_name"]),
                  subtitle: Text(
                    "${verifiedReceiver!["phone_number"]} • ${verifiedReceiver!["kyc_status"]}",
                  ),
                ),
              ),
            ],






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