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

// This screen will show the user's wallet balance and recent transactions
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  
  


  // services
  final walletService = WalletService();
  

  final cashbackService = CashbackService();
  Map<String, dynamic>? cashback;
  final transactionService = TransactionService();
  List<dynamic> transactions = [];
  final notificationService = NotificationService();
  List<dynamic> notifications = [];
  final userService = UserService();
  Map<String, dynamic>? user;





  bool isLoading = true;
  Map<String, dynamic>? wallet;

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
    final unreadCount =
    notifications.where((n) => n["is_read"] == false).length;
    final pinSet = user?["transaction_pin_set"] == true;



    return Scaffold(
      appBar: AppBar(
        title: const Text("Keba Pay"),
        actions: [
          //profile button


          IconButton(
            icon: const Icon(Icons.person),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const ProfileScreen(),
                ),
              );
            },
          ),



          ////////// logout button
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await SecureStorage.clearToken();

              if (!context.mounted) return;

              Navigator.pushAndRemoveUntil(
                context,
                MaterialPageRoute(
                  builder: (_) => const LoginScreen(),
                ),
                (route) => false,
              );
            },
          ),
        ],
      ),// this is the main body of the home screen

      



       //profile 


      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [

                  // show unread notifications count here

                  InkWell(
                    onTap: () async {

                      final result = await Navigator.push(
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
                    
                    

              
                    
                  

                  // show wallet balance here

                  const Text(
                    "Wallet Balance",
                    style: TextStyle(fontSize: 16, color: Colors.grey),
                  ),
                  
                  // wallet balance section
                  
                  const SizedBox(height: 8),
                  Text(
                    "$balance $currency",
                    style: const TextStyle(
                      fontSize: 32,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                


                  // this is the cashback balance section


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

                


                // send money button


                const SizedBox(height: 24),

                ElevatedButton(
                  onPressed: () async {
                    final result = await Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => const SendMoneyScreen(),
                      ),
                    );

                    if (result == true) {
                      await loadWallet();
                    }
                  },
                  child: const Text("Send Money"),
                ),
                                    
                


              //    set transaction pin button

                if (!pinSet) ...[
                  const SizedBox(height: 12),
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
                
                
                ///////////////////////////////
                  const SizedBox(height: 32),
                  const Text(
                    "Recent Transactions",
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 12),

                      transactions.isEmpty
                          ? const Text("No transactions yet")
                          : Expanded(
                              child: ListView.builder(
                                itemCount: transactions.length,
                                itemBuilder: (context, index) {
                                  final tx = transactions[index];

                                  final metadata = tx["metadata"] ?? {};
                                  final type = tx["type"].toString();

                                  final title = type == "transfer"
                                      ? "Sent to ${metadata["receiver_name"] ?? "Unknown"}"
                                      : "Money received";

                                  final subtitle = type == "transfer"
                                      ? metadata["receiver_phone"] ?? tx["status"].toString()
                                      : tx["status"].toString();

                                  return Card(
                                    child: ListTile(
                                      leading: Icon(
                                        type == "transfer"
                                            ? Icons.arrow_upward
                                            : Icons.arrow_downward,
                                        color: type == "transfer" ? Colors.red : Colors.green,
                                      ),
                                      title: Text(title),
                                      subtitle: Text(subtitle),
                                      trailing: Text(
                                        "${tx["amount"]} RWF",
                                        style: TextStyle(
                                          fontWeight: FontWeight.bold,
                                          color: type == "transfer" ? Colors.red : Colors.green,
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