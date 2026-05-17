import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';

import '../../core/api_constants.dart';
import '../../core/secure_storage.dart';

class FuelService {
  String? extractFuelRequestId(String rawValue) {
    final value = rawValue.trim();

    final uuidRegex = RegExp(
      r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$',
    );

    if (uuidRegex.hasMatch(value)) {
      return value;
    }

    try {
      final decoded = jsonDecode(value);

      if (decoded is Map<String, dynamic>) {
        final possibleId =
            decoded["fuel_request_id"] ?? decoded["request_id"] ?? decoded["id"];

        if (possibleId is String && uuidRegex.hasMatch(possibleId.trim())) {
          return possibleId.trim();
        }
      }
    } catch (_) {
      // Not JSON. Continue and return null below.
    }

    return null;
  }

  Map<String, dynamic>? _decodeJsonObject(String body) {
    final trimmedBody = body.trim();

    if (!trimmedBody.startsWith("{")) {
      return null;
    }

    final decoded = jsonDecode(trimmedBody);

    if (decoded is Map<String, dynamic>) {
      return decoded;
    }

    return null;
  }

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

      final data = _decodeJsonObject(response.body);

      if (data == null) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "branch": null,
        };
      }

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
        "message": "Connection error. Please check your network and try again.",
        "branch": null,
      };
    }
  }


  

  Future<List<dynamic>> getMyFuelPayments() async {
    try {
      final token = await SecureStorage.getToken();

      if (token == null) {
        return [];
      }

      final response = await http
          .get(
            Uri.parse("${ApiConstants.baseUrl}/fuel/my-payments"),
            headers: {
              "Authorization": "Bearer $token",
            },
          )
          .timeout(const Duration(seconds: 15));

      final body = response.body.trim();

      if (!body.startsWith("[") && !body.startsWith("{")) {
        return [];
      }

      final decoded = jsonDecode(body);

      if (response.statusCode != 200) {
        return [];
      }

      if (decoded is List) {
        return decoded;
      }

      if (decoded is Map<String, dynamic>) {
        final payments = decoded["payments"];

        if (payments is List) {
          return payments;
        }
      }

      return [];
    } catch (e) {
      print("Fuel history error: $e");
      return [];
    }
  }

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

      final normalizedFuelType =
          fuelType == null || fuelType.trim().isEmpty
              ? "petrol"
              : fuelType.trim().toLowerCase();


              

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
              "fuel_type": normalizedFuelType,
              "transaction_pin": transactionPin,
              "idempotency_key": idempotencyKey,
            }),
          )
          .timeout(const Duration(seconds: 15));

      print("Fuel pay status: ${response.statusCode}");
      print("Fuel pay body: ${response.body}");

      final data = _decodeJsonObject(response.body);

      if (data == null) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "data": null,
        };
      }

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "data": data,
      };
    } catch (e) {
      print("Fuel pay error: $e");

      return {
        "success": false,
        "message": "Connection error. Please check your network and try again.",
        "data": null,
      };
    }
  }

  Future<Map<String, dynamic>> getFuelRequestById(String requestId) async {
    try {
      final token = await SecureStorage.getToken();

      if (token == null) {
        return {
          "success": false,
          "message": "Authentication error. Please log in again.",
          "fuel_request": null,
        };
      }
      
      final cleanRequestId = extractFuelRequestId(requestId);

      print("RAW QR REQUEST ID: $requestId");
      print("CLEAN QR REQUEST ID: $cleanRequestId");

      if (cleanRequestId == null) {
        return {
          "success": false,
          "message":
              "Invalid fuel QR code. Please ask the attendant to generate a new one.",
          "fuel_request": null,
        };
      }

      final response = await http
          .get(
            Uri.parse("${ApiConstants.baseUrl}/fuel/requests/$cleanRequestId"),
            headers: {
              "Authorization": "Bearer $token",
            },
          )
          .timeout(const Duration(seconds: 15));

      print("Fuel request status: ${response.statusCode}");
      print("Fuel request body: ${response.body}");

      final data = _decodeJsonObject(response.body);

      if (data == null) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "fuel_request": null,
        };
      }

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "fuel_request": data["fuel_request"],
      };
    } catch (e) {
      print("Get fuel request error: $e");

      return {
        "success": false,
        "message":
            "No internet connection. Please check your network and try again.",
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

      if (token == null) {
        return {
          "success": false,
          "message": "Authentication error. Please log in again.",
          "data": null,
        };
      }

      final cleanRequestId = extractFuelRequestId(requestId);

      print("RAW PAY QR REQUEST ID: $requestId");
      print("CLEAN PAY QR REQUEST ID: $cleanRequestId");
      print("PAY QR URL: ${ApiConstants.baseUrl}/fuel/requests/$cleanRequestId/pay");


      if (cleanRequestId == null) {
        return {
          "success": false,
          "message":
              "Invalid fuel QR code. Please ask the attendant to generate a new one.",
          "data": null,
        };
      }

      final idempotencyKey = const Uuid().v4();

      final response = await http
          .post(
            Uri.parse("${ApiConstants.baseUrl}/fuel/requests/$cleanRequestId/pay"),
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

      print("Fuel QR pay status: ${response.statusCode}");
      print("Fuel QR pay body: ${response.body}");

      final data = _decodeJsonObject(response.body);

      if (data == null) {
        return {
          "success": false,
          "message": "Invalid server response. Check API URL.",
          "data": null,
        };
      }

      return {
        "success": response.statusCode == 200,
        "message": data["message"] ?? "Request completed",
        "data": data,
      };
    } catch (e) {
      print("Fuel QR pay error: $e");

      return {
        "success": false,
        "message":
            "No internet connection. Please check your network and try again.",
        "data": null,
      };
    }
  }
}