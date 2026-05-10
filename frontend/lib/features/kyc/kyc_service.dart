import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class KycService {
  Future<Map<String, dynamic>> requestVerification() async {
    final token = await SecureStorage.getToken();

    final response = await http.post(
      Uri.parse("${ApiConstants.baseUrl}/kyc/request"),
      headers: {
        "Authorization": "Bearer $token",
      },
    );

    final data = jsonDecode(response.body);

    return {
      "success": response.statusCode == 200,
      "message": data["message"] ?? "Request completed",
      "kyc_status": data["kyc_status"],
    };
  }




  //this was added to change the kyc status (unverified to pending) when user uploads the document

  Future<Map<String, dynamic>?> getKycStatus() async {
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