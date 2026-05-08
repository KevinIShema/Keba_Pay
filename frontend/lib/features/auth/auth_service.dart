import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class AuthService {
  Future<bool> login({
    required String phoneNumber,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/auth/login"),
      headers: {
        "Content-Type": "application/json",
      },
      body: jsonEncode({
        "phone_number": phoneNumber,
        "password": password,
      }),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      await SecureStorage.saveToken(data["token"]);
      return true;
    }

    return false;
  }
}