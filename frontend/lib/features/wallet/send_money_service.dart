import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class SendMoneyService {
  Future<Map<String, dynamic>> sendMoney({
    required String receiverPhone,
    required int amount,
    required String transactionPin,
  }) async {
    final token = await SecureStorage.getToken();
    final idempotencyKey = const Uuid().v4();

    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/wallet/send"),
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer $token",
      },
      body: jsonEncode({
        "receiver_phone": receiverPhone,
        "amount": amount,
        "idempotency_key": idempotencyKey,
        "transaction_pin": transactionPin,
          
        
      }),
    );

    return {
      "success": response.statusCode == 200,
      "data": jsonDecode(response.body),
    };
  }
}