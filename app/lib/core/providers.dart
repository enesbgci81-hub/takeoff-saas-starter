import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api/api_client.dart';
import 'config.dart';
import 'storage/token_storage.dart';

final sharedPreferencesProvider = Provider<SharedPreferences>(
  (ref) => throw UnimplementedError('sharedPreferencesProvider is overridden in main'),
);

final tokenStorageProvider = Provider((ref) => TokenStorage());

final apiClientProvider = Provider(
  (ref) => ApiClient(baseUrl: AppConfig.apiUrl, storage: ref.watch(tokenStorageProvider)),
);
