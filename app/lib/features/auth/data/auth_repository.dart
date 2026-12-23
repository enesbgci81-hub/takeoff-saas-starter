import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/providers.dart';
import '../../../core/storage/token_storage.dart';
import '../domain/user.dart';

final authRepositoryProvider = Provider(
  (ref) => AuthRepository(ref.watch(apiClientProvider), ref.watch(tokenStorageProvider)),
);

class AuthRepository {
  AuthRepository(this._api, this._storage);

  final ApiClient _api;
  final TokenStorage _storage;

  Future<User?> restore() async {
    if (await _storage.read() == null) return null;
    try {
      final response = await _api.dio.get<Map<String, dynamic>>('/auth/me');
      return User.fromJson(response.data!);
    } catch (error) {
      final exception = ApiException.from(error);
      if (exception.statusCode == 401) {
        await _storage.clear();
        return null;
      }
      throw exception;
    }
  }

  Future<User> login(String email, String password) => _session('/auth/login', {'email': email, 'password': password});

  Future<User> register(String email, String password, String? name) => _session('/auth/register', {
    'email': email,
    'password': password,
    if (name != null && name.isNotEmpty) 'name': name,
  });

  Future<User> signInWithGoogle(String idToken) => _session('/auth/google', {'idToken': idToken});

  Future<void> logout() async {
    final tokens = await _storage.read();
    await _storage.clear();
    if (tokens == null) return;
    try {
      await _api.dio.post<void>('/auth/logout', data: {'refreshToken': tokens.refreshToken});
    } catch (_) {}
  }

  Future<User> updateProfile({String? name, String? locale}) async {
    final response = await _call(
      () => _api.dio.patch<Map<String, dynamic>>('/me', data: {'name': ?name, 'locale': ?locale}),
    );
    return User.fromJson(response.data!);
  }

  Future<void> changePassword({String? currentPassword, required String newPassword}) async {
    await _call(
      () =>
          _api.dio.post<void>('/me/password', data: {'currentPassword': ?currentPassword, 'newPassword': newPassword}),
    );
    await _storage.clear();
  }

  Future<void> deleteAccount() async {
    await _call(() => _api.dio.delete<void>('/me'));
    await _storage.clear();
  }

  Future<User> _session(String path, Map<String, dynamic> body) async {
    final response = await _call(() => _api.dio.post<Map<String, dynamic>>(path, data: body));
    final data = response.data!;
    await _storage.save(
      TokenPair(accessToken: data['accessToken'] as String, refreshToken: data['refreshToken'] as String),
    );
    return User.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<T> _call<T>(Future<T> Function() request) async {
    try {
      return await request();
    } catch (error) {
      throw ApiException.from(error);
    }
  }
}
