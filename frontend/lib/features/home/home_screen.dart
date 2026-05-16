import 'package:flutter/material.dart';
import '../wallet/wallet_service.dart';
import '../cashback/cashback_service.dart';
import '../transactions/transaction_service.dart';
import '../notifications/notification_service.dart';
import '../notifications/notification_screen.dart';
import '../wallet/send_money_screen.dart';
import '../../core/secure_storage.dart';
import '../auth/login_screen.dart';
import '../pin/set_pin_screen.dart';
import '../user/user_service.dart';
import '../user/profile_screen.dart';
import '../services/airtime_screen.dart';
import '../fuel/pay_fuel_screen.dart';

// This screen shows the user's wallet balance and recent transactions
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  // services
  final walletService = WalletService();
  final cashbackService = CashbackService();
  final transactionService = TransactionService();
  final notificationService = NotificationService();
  final userService = UserService();

  // state variables
  Map<String, dynamic>? user;
  Map<String, dynamic>? wallet;
  Map<String, dynamic>? cashback;
  List<dynamic> transactions = [];
  List<dynamic> notifications = [];
  bool isLoading = true;

  @override
  void initState() {
    super.initState();
    loadWallet();
  }

  Future<void> loadWallet() async {
    final userData = await userService.getMe();
    final walletData = await walletService.getBalance();
    final cashbackData = await cashbackService.getCashbackBalance();
    final transactionData = await transactionService.getTransactions();
    final notificationData = await notificationService.getNotifications();

    if (!mounted) return;

    setState(() {
      user = userData;
      wallet = walletData;
      cashback = cashbackData;
      transactions = transactionData;
      notifications = notificationData;
      isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final balance = wallet?["balance"] ?? "0";
    final currency = wallet?["currency"] ?? "RWF";
    final cashbackBalance = cashback?["cashback_balance"] ?? "0";
    final unreadCount = notifications.where((n) => n["is_read"] == false).length;
    final pinSet = user?["transaction_pin_set"] == true;

    return Scaffold(
      appBar: AppBar(
        title: const Text("Keba Pay"),
        actions: [
          IconButton(
            icon: const Icon(Icons.person),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ProfileScreen()),
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await SecureStorage.clearToken();
              if (!context.mounted) return;
              Navigator.pushAndRemoveUntil(
                context,
                MaterialPageRoute(builder: (_) => const LoginScreen()),
                (route) => false,
              );
            },
          ),
        ],
      ),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Notifications
                  InkWell(
                    onTap: () async {
                      await Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const NotificationScreen(),
                        ),
                      );
                      await loadWallet();
                    },
                    child: Text(
                      "Unread notifications: $unreadCount",
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w500,
                        color: Colors.blue,
                      ),
                    ),
                  ),

                  const SizedBox(height: 20),

                  // Wallet Balance
                  const Text(
                    "Wallet Balance",
                    style: TextStyle(fontSize: 16, color: Colors.grey),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    "$balance $currency",
                    style: const TextStyle(
                      fontSize: 32,
                      fontWeight: FontWeight.bold,
                    ),
                  ),

                  // Cashback Balance
                  const SizedBox(height: 24),
                  const Text(
                    "Cashback Balance",
                    style: TextStyle(fontSize: 16, color: Colors.grey),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    "$cashbackBalance RWF",
                    style: const TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.bold,
                      color: Colors.green,
                    ),
                  ),

                  const SizedBox(height: 24),

                  // Action Buttons
                  Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: [
                      ElevatedButton(
                        onPressed: () async {
                          final result = await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => const SendMoneyScreen(),
                            ),
                          );
                          if (result == true) await loadWallet();
                        },
                        child: const Text("Send Money"),
                      ),
                      ElevatedButton(
                        onPressed: () async {
                          await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => const AirtimeScreen(),
                            ),
                          );
                          await loadWallet();
                        },
                        child: const Text("Buy Airtime"),
                      ),
                      
                      
                      ElevatedButton(
                        onPressed: () async {
                          final result = await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => const PayFuelScreen(),
                            ),
                          );

                          if (result == true && context.mounted) {
                            await loadWallet();
                          }
                        },
                        child: const Text("Pay Fuel"),
                      ),


                        
                      if (!pinSet)
                        ElevatedButton(
                          onPressed: () async {
                            await Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => const SetPinScreen(),
                              ),
                            );
                            await loadWallet();
                          },
                          child: const Text("Set Transaction PIN"),
                        ),
                    ],
                  ),

                  const SizedBox(height: 32),
                  const Text(
                    "Recent Transactions",
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Transactions List
                  transactions.isEmpty
                      ? const Text("No transactions yet")
                      : Expanded(
                          child: ListView.builder(
                            itemCount: transactions.length,
                            itemBuilder: (context, index) {
                              final tx = transactions[index];
                              final metadata = tx["metadata"] ?? {};
                              final type = tx["type"].toString();

                              String title;
                              String subtitle;
                              IconData icon;
                              Color color;

                              // Custom Logic for transaction types
                              if (type == "transfer") {
                                title = "Sent to ${metadata["receiver_name"] ?? "Unknown"}";
                                subtitle = metadata["receiver_phone"] ?? tx["status"].toString();
                                icon = Icons.arrow_upward;
                                color = Colors.red;
                              } else if (type == "deposit") {
                                title = "Money received";
                                subtitle = tx["status"].toString();
                                icon = Icons.arrow_downward;
                                color = Colors.green;
                              } else if (type == "fuel_payment") {
                                title = "Fuel payment";
                                subtitle = metadata["branch_name"] ?? "Gas station";
                                icon = Icons.local_gas_station;
                                color = Colors.orange;
                              } else {
                                title = type.toUpperCase();
                                subtitle = tx["status"].toString();
                                icon = Icons.receipt;
                                color = Colors.grey;
                              }

                              return Card(
                                child: ListTile(
                                  leading: Icon(
                                    icon,
                                    color: color,
                                  ),
                                  title: Text(title),
                                  subtitle: Text(subtitle),
                                  trailing: Text(
                                    "${tx["amount"]} RWF",
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      color: color,
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                ],
              ),
            ),
    );
  }
}