import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';

import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';



class FuelService {
  Future<Map<String, dynamic>> getBranchByCode(String branchCode) async {
    try {
      final token = await SecureStorage.getToken();

      if (token == null) {
        return {
          "success": false,
          "message": "Authentication error. Please log in again.",
          "branch": null,
        };
      }

      // Build URL
      final url =
          "${ApiConstants.baseUrl}/fuel/branches/${branchCode.trim().toUpperCase()}";

      print("FUEL LOOKUP URL: $url");

      final response = await http
          .get(
            Uri.parse(url),
            headers: {
              "Authorization": "Bearer $token",
            },
          )
          .timeout(const Duration(seconds: 15));

      print("Fuel branch status: ${response.statusCode}");
      print("Fuel branch body: ${response.body}");

      // NEW: Validate JSON before decoding
      final body = response.body;

      if (!body.trim().startsWith("{") && !body.trim().startsWith("[")) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "branch": null,
        };
      }

      final data = jsonDecode(body);

      if (response.statusCode == 200) {
        return {
          "success": true,
          "message": data["message"],
          "branch": data["branch"],
        };
      }

      return {
        "success": false,
        "message": data["message"] ?? "Station payment code not found",
        "branch": null,
      };
    } catch (e) {
      print("Fuel branch lookup error: $e");

      return {
        "success": false,
        "message": "Connection error: $e",
        "branch": null,
      };
    }
  }


  // fuel history 

  Future<List<dynamic>> getMyFuelPayments() async {
    try {
      final token = await SecureStorage.getToken();

      final response = await http
          .get(
            Uri.parse("${ApiConstants.baseUrl}/fuel/my-payments"),
            headers: {
              "Authorization": "Bearer $token",
            },
          )
          .timeout(const Duration(seconds: 15));

      final body = response.body;

      if (!body.trim().startsWith("[") && !body.trim().startsWith("{")) {
        return [];
      }

      if (response.statusCode == 200) {
        return jsonDecode(body);
      }

      return [];
    } catch (_) {
      return [];
    }
  }
  //

  Future<Map<String, dynamic>> payFuelManual({
    required String branchCode,
    required int amount,
    required String transactionPin,
    String? fuelType,
  }) async {
    try {
      final token = await SecureStorage.getToken();

      if (token == null) {
        return {
          "success": false,
          "message": "Authentication error. Please log in again.",
          "data": null,
        };
      }

      final idempotencyKey = const Uuid().v4();

      final response = await http
          .post(
            Uri.parse("${ApiConstants.baseUrl}/fuel/pay-manual"),
            headers: {
              "Content-Type": "application/json",
              "Authorization": "Bearer $token",
            },
            body: jsonEncode({
              "branch_code": branchCode.trim().toUpperCase(),
              "amount": amount,
              "fuel_type": fuelType,
              "transaction_pin": transactionPin,
              "idempotency_key": idempotencyKey,
            }),
          )
          .timeout(const Duration(seconds: 15));

      print("Fuel pay status: ${response.statusCode}");
      print("Fuel pay body: ${response.body}");

      // NEW: Validate JSON before decoding
      final body = response.body;

      if (!body.trim().startsWith("{") && !body.trim().startsWith("[")) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "data": null,
        };
      }

      final data = jsonDecode(body);

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "data": data,
      };
    } catch (e) {
      print("Fuel pay error: $e");

      return {
        "success": false,
        "message": "Connection error: $e",
        "data": null,
      };
    }
  }



  // qr methods will go here
  Future<Map<String, dynamic>> getFuelRequestById(String requestId) async {
    try {
      final token = await SecureStorage.getToken();

      final response = await http
          .get(
            Uri.parse("${ApiConstants.baseUrl}/fuel/requests/$requestId"),
            headers: {
              "Authorization": "Bearer $token",
            },
          )
          .timeout(const Duration(seconds: 15));

      final body = response.body;

      if (!body.trim().startsWith("{") && !body.trim().startsWith("[")) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "fuel_request": null,
        };
      }

      final data = jsonDecode(body);

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "fuel_request": data["fuel_request"],
      };
    } catch (_) {
      return {
        "success": false,
        "message": "No internet connection. Please check your network and try again.",
        "fuel_request": null,
      };
    }
  }

  Future<Map<String, dynamic>> payFuelRequest({
    required String requestId,
    required String transactionPin,
  }) async {
    try {
      final token = await SecureStorage.getToken();
      final idempotencyKey = const Uuid().v4();

      final response = await http
          .post(
            Uri.parse("${ApiConstants.baseUrl}/fuel/requests/$requestId/pay"),
            headers: {
              "Content-Type": "application/json",
              "Authorization": "Bearer $token",
            },
            body: jsonEncode({
              "transaction_pin": transactionPin,
              "idempotency_key": idempotencyKey,
            }),
          )
          .timeout(const Duration(seconds: 15));

      final body = response.body;

      if (!body.trim().startsWith("{") && !body.trim().startsWith("[")) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "data": null,
        };
      }

      final data = jsonDecode(body);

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

  //
}
