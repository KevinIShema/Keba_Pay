import 'package:flutter/material.dart';
import 'user_service.dart';
import '../pin/change_pin_screen.dart';
import '../settings/settings_screen.dart';



class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final userService = UserService();

  bool isLoading = true;
  Map<String, dynamic>? user;

  @override
  void initState() {
    super.initState();
    loadProfile();
  }

  Future<void> loadProfile() async {
    final data = await userService.getMe();

    setState(() {
      user = data;
      isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final fullName = user?["full_name"] ?? "";
    final phone = user?["phone_number"] ?? "";
    final email = user?["email"] ?? "";
    final balance = user?["balance"] ?? "0";
    final cashback = user?["cashback_balance"] ?? "0";
    final currency = user?["currency"] ?? "RWF";
    final pinSet = user?["transaction_pin_set"] == true;
    final kycStatus = user?["kyc_status"] ?? "unverified";

    return Scaffold(
      appBar: AppBar(



        // settings icon


        actions: [
          IconButton(
            icon: const Icon(Icons.settings),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => SettingsScreen(pinSet: pinSet),
                ),
              );
            },
          ),
      ],

////////////////////////////

        //my profile title
        title: const Text("My Profile"),
      ),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const CircleAvatar(
                    radius: 45,
                    child: Icon(Icons.person, size: 50),
                  ),

                  const SizedBox(height: 20),

                  Center(
                    child: Text(
                      fullName,
                      style: const TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),

                  const SizedBox(height: 30),

                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.phone),
                      title: const Text("Phone Number"),
                      subtitle: Text(phone),
                    ),
                  ),

                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.email),
                      title: const Text("Email"),
                      subtitle: Text(email),
                    ),
                  ),

                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.account_balance_wallet),
                      title: const Text("Wallet Balance"),
                      subtitle: Text("$balance $currency"),
                    ),
                  ),

                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.card_giftcard),
                      title: const Text("Cashback Balance"),
                      subtitle: Text("$cashback $currency"),
                    ),
                  ),

                  


                  /////////    
                  //// transaction pin section
                  ///
                  
                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.lock),
                      title: const Text("Transaction PIN"),
                      subtitle: Text(
                        pinSet ? "PIN is set" : "PIN not set",
                      ),
                      trailing: pinSet
                          ? const Icon(Icons.chevron_right)
                          : null,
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
                  ),




                  ////////////////////////
                  ///
                  ///
                  // KYC status Card

                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.verified_user),
                      title: const Text("Verification Status"),
                      subtitle: Text(kycStatus),
                    ),
                  ),
                  //////
                  
                  
                ],
              ),
            ),
    );
  }
}