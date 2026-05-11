import 'package:flutter/material.dart';
import 'package:flutter_contacts/flutter_contacts.dart';
import '../../core/phone_utils.dart';

class ContactPickerScreen extends StatefulWidget {
  const ContactPickerScreen({super.key});

  @override
  State<ContactPickerScreen> createState() => _ContactPickerScreenState();
}

class _ContactPickerScreenState extends State<ContactPickerScreen> {
  bool isLoading = true;
  String? errorMessage;

  List<Contact> contacts = [];
  List<Contact> filteredContacts = [];

  final searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    loadContacts();
  }

  Future<void> loadContacts() async {
    try {
      bool permission = await FlutterContacts.requestPermission(readonly: true);

      if (!permission) {
        setState(() {
          isLoading = false;
          errorMessage = "Contacts permission denied";
        });
        return;
      }

      final fetchedContacts = await FlutterContacts.getContacts(
        withProperties: true,
      );

      final filtered = fetchedContacts.where((c) => c.phones.isNotEmpty).toList();

      setState(() {
        contacts = filtered;
        filteredContacts = filtered; // initial list
        isLoading = false;
      });
    } catch (e) {
      setState(() {
        isLoading = false;
        errorMessage = "Failed to load contacts";
      });
    }
  }
  
  // Filter contacts based on search query
  
  void filterContacts(String query) {
    final q = query.toLowerCase();

    setState(() {
      filteredContacts = contacts.where((contact) {
        final name = contact.displayName.toLowerCase();
        final phone = PhoneUtils.cleanRwandaPhone(
          contact.phones.isNotEmpty ? contact.phones.first.number : "",
        );

        return name.contains(q) || phone.contains(q);
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text("Choose Contact")),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : errorMessage != null
              ? Center(child: Text(errorMessage!))
              : Column(
                  children: [
                    // 🔍 SEARCH BAR
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: TextField(
                        controller: searchController,
                        onChanged: filterContacts,
                        decoration: InputDecoration(
                          hintText: "Search contacts...",
                          prefixIcon: const Icon(Icons.search),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),

                    Expanded(
                      child: filteredContacts.isEmpty
                          ? const Center(child: Text("No matching contacts"))
                          : ListView.builder(
                              itemCount: filteredContacts.length,
                              itemBuilder: (context, index) {
                                final contact = filteredContacts[index];

                                final rawPhone = contact.phones.first.number;
                                final cleanedPhone =
                                    PhoneUtils.cleanRwandaPhone(rawPhone);

                                if (!PhoneUtils.isValidRwandaPhone(cleanedPhone)) {
                                  return const SizedBox.shrink();
                                }

                                final contactName = contact.displayName.isNotEmpty
                                    ? contact.displayName
                                    : "Unknown Contact";

                                return ListTile(
                                  leading: const CircleAvatar(
                                      child: Icon(Icons.person)),
                                  title: Text(contactName),
                                  subtitle: Text(cleanedPhone),
                                  onTap: () {
                                    Navigator.pop(context, {
                                      "name": contactName,
                                      "phone": cleanedPhone,
                                    });
                                  },
                                );
                              },
                            ),
                    ),
                  ],
                ),
    );
  }
}
