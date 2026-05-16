class FuelErrorHelper {
  static String friendlyMessage(String? rawMessage) {
    final message = (rawMessage ?? "").toLowerCase();

    if (message.contains("network") ||
        message.contains("internet") ||
        message.contains("connection") ||
        message.contains("timeout")) {
      return "No internet connection. Please check your network and try again.";
    }

    if (message.contains("pin")) {
      return "The transaction PIN is incorrect. Please try again.";
    }

    if (message.contains("insufficient") || message.contains("balance")) {
      return "Insufficient Balance.";
    }

    if (message.contains("expired")) {
      return "This fuel request has expired.";
    }

    if (message.contains("cancelled")) {
      return "This fuel request was cancelled.";
    }

    if (message.contains("paid")) {
      return "This fuel request has already been paid.";
    }

    if (message.contains("not found")) {
      return "Station or fuel request not found. Please check and try again.";
    }

    if (message.contains("invalid server response") ||
        message.contains("server error")) {
      return "We could not complete the request right now. Please try again.";
    }

    if (rawMessage == null || rawMessage.trim().isEmpty) {
      return "Something went wrong. Please try again.";
    }

    return rawMessage;
  }
}