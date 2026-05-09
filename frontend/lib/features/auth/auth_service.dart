import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class AuthService {

  // This will be used for login

  Future<Map<String, dynamic>> login({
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

    final data = jsonDecode(response.body);

    if (response.statusCode == 200) {
      await SecureStorage.saveToken(data["token"]);
      return {
        "success": true,
        "message": data["message"],
      };
    }

    return {
      "success": false,
      "message": data["message"] ?? "Login failed",
    };
  }

  // This will be used for registration 

  Future<Map<String, dynamic>> register({
    required String fullName,
    required String phoneNumber,
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/auth/register"),
      headers: {
        "Content-Type": "application/json",
      },
      body: jsonEncode({
        "full_name": fullName,
        "phone_number": phoneNumber,
        "email": email,
        "password": password,
      }),
    );

    final data = jsonDecode(response.body);

    if (response.statusCode == 201) {
      await SecureStorage.saveToken(data["token"]);
      return {
        "success": true,
        "message": data["message"],
      };
    }

    return {
      "success": false,
      "message": data["message"] ?? "Registration failed",
    };
  }
}