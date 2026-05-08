import 'package:flutter/material.dart';
import 'notification_service.dart';

class NotificationScreen extends StatefulWidget {
  const NotificationScreen({super.key});

  @override
  State<NotificationScreen> createState() => _NotificationScreenState();
}

class _NotificationScreenState extends State<NotificationScreen> {
  final notificationService = NotificationService();

  bool isLoading = true;
  List<dynamic> notifications = [];

  @override
  void initState() {
    super.initState();
    loadNotifications();
  }

  Future<void> loadNotifications() async {
    final data = await notificationService.getNotifications();

    setState(() {
      notifications = data;
      isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Notifications"),
      ),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : notifications.isEmpty
              ? const Center(child: Text("No notifications yet"))
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: notifications.length,
                  itemBuilder: (context, index) {
                    final item = notifications[index];

                    return Card(
                      child: ListTile(


                        onTap: () async {
                          final success = await notificationService.markAsRead(item["id"]);

                          if (success) {
                            await loadNotifications();
                          }
                        },



                        
                        title: Text(item["title"]),
                        subtitle: Text(item["message"]),
                        trailing: item["is_read"] == false
                            ? const Icon(Icons.circle, size: 12)
                            : null,


                        
                      ),
                    );  
                  },
                ),
    );
  }
} 