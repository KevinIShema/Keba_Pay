class PhoneUtils {
  static String cleanRwandaPhone(String phone) {
    String cleaned = phone.replaceAll(RegExp(r'[^0-9+]'), '');

    if (cleaned.startsWith("+250")) {
      cleaned = "0${cleaned.substring(4)}";
    }

    if (cleaned.startsWith("250")) {
      cleaned = "0${cleaned.substring(3)}";
    }

    return cleaned;
  }

  static bool isValidRwandaPhone(String phone) {
    return RegExp(r'^07[0-9]{8}$').hasMatch(phone);
  }
}