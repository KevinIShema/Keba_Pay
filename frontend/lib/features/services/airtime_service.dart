import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';

import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class AirtimeService {
  Future<Map<String, dynamic>> buyAirtime({
    required String phoneNumber,
    required int amount,
    required String transactionPin,
  }) async {
    try {
      final token = await SecureStorage.getToken();
      final idempotencyKey = const Uuid().v4();

      final response = await http
          .post(
            Uri.parse("${ApiConstants.baseUrl}/services/airtime"),
            headers: {
              "Content-Type": "application/json",
              "Authorization": "Bearer $token",
            },
            body: jsonEncode({
              "phone_number": phoneNumber,
              "amount": amount,
              "transaction_pin": transactionPin,
              "idempotency_key": idempotencyKey,
            }),
          )
          .timeout(const Duration(seconds: 15));

      final data = jsonDecode(response.body);

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "data": data,
      };
    } catch (_) {
      return {
        "success": false,
        "message": "No internet connection. Please check your network and try again.",
        "data": null,
      };
    }
  }
}