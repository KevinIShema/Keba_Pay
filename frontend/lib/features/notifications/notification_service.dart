import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class NotificationService {
  Future<List<dynamic>> getNotifications() async {
    final token = await SecureStorage.getToken();

    final response = await http.get(
      Uri.parse("${ApiConstants.baseUrl}/notifications"),
      headers: {
        "Authorization": "Bearer $token",
      },
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    }

    return [];
  }




 Future<bool> markAsRead(String notificationId) async {
   final token = await SecureStorage.getToken();

   final response = await http.patch(
     Uri.parse("${ApiConstants.baseUrl}/notifications/$notificationId/read"),
     headers: {
       "Authorization": "Bearer $token",
     },
   );

   return response.statusCode == 200;
 }

}