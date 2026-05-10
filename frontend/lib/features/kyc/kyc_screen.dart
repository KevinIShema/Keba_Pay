import 'package:flutter/material.dart';
import 'kyc_service.dart';

class KycScreen extends StatefulWidget {
  const KycScreen({super.key});

  @override
  State<KycScreen> createState() => _KycScreenState();
}

class _KycScreenState extends State<KycScreen> {
  final kycService = KycService();

  bool isLoading = false;
  String status = "unverified";
  String? message;

  Future<void> requestKyc() async {
    setState(() {
      isLoading = true;
      message = null;
    });

    final result = await kycService.requestVerification();

    setState(() {
      isLoading = false;
      message = result["message"];
      if (result["kyc_status"] != null) {
        status = result["kyc_status"];
      }
    });
  }

  // KYC STATUS CHANGE

  @override
  void initState() {
    super.initState();
    loadKycStatus();
  }

  Future<void> loadKycStatus() async {
    final data = await kycService.getKycStatus();

    if (data != null) {
      setState(() {
        status = data["kyc_status"] ?? "unverified";
      });
    }
  }

  //



  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Identity Verification"),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Icon(
              Icons.verified_user,
              size: 80,
              color: Colors.green,
            ),
            const SizedBox(height: 20),
            const Text(
              "Verify your identity",
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            const Text(
              "Verification helps protect your account, reduce fraud, increase limits, and support future financial services.",
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            Text(
              "Current status: $status",
              textAlign: TextAlign.center,
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 24),
            
            //verification button

            ElevatedButton(
              onPressed: isLoading || status == "pending" || status == "verified"
                  ? null
                  : requestKyc,
              child: isLoading
                  ? const CircularProgressIndicator()
                  : Text(
                      status == "pending"
                          ? "Verification Pending"
                          : status == "verified"
                              ? "Already Verified"
                              : "Start Verification",
                    ),
            ),


            /////////
            if (message != null) ...[
              const SizedBox(height: 20),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ],
          ],
        ),
      ),
    );
  }
} 