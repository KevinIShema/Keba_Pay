import 'package:flutter/material.dart';
import '../pin/change_pin_screen.dart';
import '../kyc/kyc_screen.dart';

class SettingsScreen extends StatelessWidget {
  final bool pinSet;

  const SettingsScreen({
    super.key,
    required this.pinSet,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Settings"),
      ),
      body: ListView(
        
        children: [


          ListTile(
            leading: const Icon(Icons.lock),
            title: const Text("Transaction PIN"),
            subtitle: Text(pinSet ? "Change your PIN" : "PIN not set"),
            trailing: pinSet ? const Icon(Icons.chevron_right) : null,
            onTap: pinSet
                ? () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => const ChangePinScreen(),
                      ),
                    );
                  }
                : null,
          ),


          // KYC sectioncd
          ListTile(
          leading: const Icon(Icons.verified_user),
          title: const Text("Identity Verification"),
          subtitle: const Text("Verify your account"),
          trailing: const Icon(Icons.chevron_right),
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => const KycScreen(),
              ),
            );
          },
        ),
        ////
        ///
        ///
        /// other settings will can go here
        
        ],

        // KYC section

        

      )   
    );
  }
}