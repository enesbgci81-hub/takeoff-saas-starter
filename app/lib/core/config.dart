import 'package:flutter/foundation.dart';

abstract final class AppConfig {
  static const _apiUrl = String.fromEnvironment('API_URL');
  static const googleServerClientId = String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID');

  static String get apiUrl {
    if (_apiUrl.isNotEmpty) return _apiUrl;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }
}
