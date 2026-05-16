import 'package:flutter/material.dart';
import 'fuel_service.dart';
import 'fuel_payment_detail_screen.dart';



class FuelHistoryScreen extends StatefulWidget {
  const FuelHistoryScreen({super.key});

  @override
  State<FuelHistoryScreen> createState() => _FuelHistoryScreenState();
}

class _FuelHistoryScreenState extends State<FuelHistoryScreen> {
  final fuelService = FuelService();

  bool isLoading = true;
  List<dynamic> payments = [];

  @override
  void initState() {
    super.initState();
    loadFuelPayments();
  }

  Future<void> loadFuelPayments() async {
    final data = await fuelService.getMyFuelPayments();

    setState(() {
      payments = data;
      isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Fuel Payments"),
      ),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : payments.isEmpty
              ? const Center(child: Text("No fuel payments yet"))
              : RefreshIndicator(
                  onRefresh: loadFuelPayments,
                  child: ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: payments.length,
                    itemBuilder: (context, index) {
                      final payment = payments[index];

                      final companyName = payment["company_name"] ?? "";
                      final branchName = payment["branch_name"] ?? "";
                      final amount = payment["amount"] ?? "0";
                      final fuelType = payment["fuel_type"] ?? "Not specified";
                      final method = payment["payment_method"] ?? "";
                      final status = payment["status"] ?? "";

                      return Card(
                        child: ListTile(
                          leading: const Icon(Icons.local_gas_station),
                          title: Text("$companyName - $branchName"),
                          subtitle: Text(
                            "${fuelType.toString().toUpperCase()} • ${method.toString().toUpperCase()} • $status",
                          ),
                          trailing: Text(
                            "$amount RWF",
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => FuelPaymentDetailScreen(
                                  payment: payment,
                                ),
                              ),
                            );
                          },
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}