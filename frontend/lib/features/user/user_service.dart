import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class UserService {
  Future<Map<String, dynamic>?> getMe() async {
    final token = await SecureStorage.getToken();

    final response = await http.get(
      Uri.parse("${ApiConstants.baseUrl}/users/me"),
      headers: {
        "Authorization": "Bearer $token",
      },
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    }

    return null;
  }
}