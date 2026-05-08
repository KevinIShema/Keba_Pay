import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class TransactionService {
  Future<List<dynamic>> getTransactions() async {
    final token = await SecureStorage.getToken();

    final response = await http.get(
      Uri.parse("${ApiConstants.baseUrl}/wallet/transactions"),
      headers: {
        "Authorization": "Bearer $token",
      },
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    }

    return [];
  }
}