import 'package:flutter/material.dart';
import '../pin/change_pin_screen.dart';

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
        ],
      ),
    );
  }
}