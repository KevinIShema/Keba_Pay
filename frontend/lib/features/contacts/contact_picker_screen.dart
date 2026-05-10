import 'package:flutter/material.dart';
import 'package:flutter_contacts/flutter_contacts.dart';



class ContactPickerScreen extends StatefulWidget {
  const ContactPickerScreen({super.key});

  @override
  State<ContactPickerScreen> createState() => _ContactPickerScreenState();
}

class _ContactPickerScreenState extends State<ContactPickerScreen> {
  bool isLoading = true;
  String? errorMessage;

  List<Contact> contacts = [];

  @override
  void initState() {
    super.initState();
    loadContacts();
  }

  Future<void> loadContacts() async {
    try {
      bool permission = await FlutterContacts.requestPermission();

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
        isLoading = false;
      });
    } catch (e) {
      setState(() {
        isLoading = false;
        errorMessage = "Failed to load contacts";
      });
    }
  }

  String cleanPhoneNumber(String phone) {
    String cleaned = phone.replaceAll(RegExp(r'[^0-9+]'), '');

    if (cleaned.startsWith("+250")) cleaned = "0${cleaned.substring(4)}";
    if (cleaned.startsWith("250")) cleaned = "0${cleaned.substring(3)}";

    return cleaned;
  }

  bool isValidRwandaPhone(String phone) {
    return RegExp(r'^07[0-9]{8}$').hasMatch(phone);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text("Choose Contact")),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : errorMessage != null
              ? Center(child: Text(errorMessage!))
              : contacts.isEmpty
                  ? const Center(child: Text("No contacts found"))
                  : ListView.builder(
                      itemCount: contacts.length,
                      itemBuilder: (context, index) {
                        final contact = contacts[index];

                        final rawPhone = contact.phones.first.number;
                        final cleanedPhone = cleanPhoneNumber(rawPhone);

                        if (!isValidRwandaPhone(cleanedPhone)) {
                          return const SizedBox.shrink();
                        }

                        // final contactName =
                        //     (contact.displayName ?? "").isNotEmpty
                        //         ? contact.displayName!
                        //         : "Unknown Contact";

                        final contactName = contact.displayName.isNotEmpty
                            ? contact.displayName
                            : "Unknown Contact";        

                  

                        return ListTile(
                          leading: const CircleAvatar(child: Icon(Icons.person)),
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
    );
  }
}
