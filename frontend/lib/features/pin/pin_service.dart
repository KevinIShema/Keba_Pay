import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class PinService {
  Future<Map<String, dynamic>> setPin(String pin) async {
    final token = await SecureStorage.getToken();

    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/pin/set"),
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer $token",
      },
      body: jsonEncode({
        "pin": pin,
      }),
    );

    final data = jsonDecode(response.body);

    return {
      "success": response.statusCode == 200,
      "message": data["message"] ?? "Request completed",
    };
  }









  // chnage pin

  Future<Map<String, dynamic>> changePin({
    required String oldPin,
    required String newPin,
  }) async {
    final token = await SecureStorage.getToken();

    final response = await http.patch(
      Uri.parse("${ApiConstants.baseUrl}/pin/change"),
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer $token",
      },
      body: jsonEncode({
        "old_pin": oldPin,
        "new_pin": newPin,
      }),
    );

    final data = jsonDecode(response.body);

    return {
      "success": response.statusCode == 200,
      "message": data["message"] ?? "Request completed",
    };
  }

  //////
}