import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class ReceiverService {
  Future<Map<String, dynamic>?> verifyReceiver(String phoneNumber) async {
    final token = await SecureStorage.getToken();

    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/users/verify-receiver"),
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer $token",
      },
      body: jsonEncode({
        "phone_number": phoneNumber,
      }),
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body)["receiver"];
    }

    return null;
  }
}