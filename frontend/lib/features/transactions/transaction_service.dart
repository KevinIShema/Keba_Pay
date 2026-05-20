import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class TransactionService {
  Future<List<dynamic>> getTransactions() async {
    try {
      final token = await SecureStorage.getToken();

      if (token == null) {
        return [];
      }

      final response = await http.get(
        Uri.parse("${ApiConstants.baseUrl}/wallet/transactions"),
        headers: {
          "Authorization": "Bearer $token",
        },
      ).timeout(const Duration(seconds: 15));

      if (response.statusCode != 200) {
        return [];
      }

      final decoded = jsonDecode(response.body);

      if (decoded is List) {
        return decoded;
      }

      return [];
    } catch (_) {
      return [];
    }
  }
}