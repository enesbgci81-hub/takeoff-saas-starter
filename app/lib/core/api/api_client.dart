import 'package:dio/dio.dart';

import '../storage/token_storage.dart';

class ApiClient {
  ApiClient({required String baseUrl, required this.storage})
    : _plain = Dio(BaseOptions(baseUrl: baseUrl)),
      dio = Dio(
        BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 20),
        ),
      ) {
    dio.interceptors.add(QueuedInterceptorsWrapper(onRequest: _attachToken, onError: _refreshOnExpiry));
  }

  final Dio dio;
  final Dio _plain;
  final TokenStorage storage;

  void Function()? onSessionExpired;

  Future<void> _attachToken(RequestOptions options, RequestInterceptorHandler handler) async {
    final tokens = await storage.read();
    if (tokens != null) {
      options.headers['Authorization'] = 'Bearer ${tokens.accessToken}';
    }
    handler.next(options);
  }

  Future<void> _refreshOnExpiry(DioException error, ErrorInterceptorHandler handler) async {
    final response = error.response;
    final data = response?.data;
    final expired = response?.statusCode == 401 && data is Map && data['error'] == 'invalid_token';
    if (!expired) return handler.next(error);

    final tokens = await storage.read();
    if (tokens == null) return handler.next(error);

    final options = error.requestOptions;
    if (_bearerOf(options) != tokens.accessToken) {
      return _retry(options, tokens.accessToken, handler);
    }

    final TokenPair next;
    try {
      final refreshed = await _plain.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': tokens.refreshToken},
      );
      next = TokenPair(
        accessToken: refreshed.data!['accessToken'] as String,
        refreshToken: refreshed.data!['refreshToken'] as String,
      );
    } on DioException {
      await storage.clear();
      onSessionExpired?.call();
      return handler.next(error);
    }

    await storage.save(next);
    await _retry(options, next.accessToken, handler);
  }

  Future<void> _retry(RequestOptions options, String accessToken, ErrorInterceptorHandler handler) async {
    options.headers['Authorization'] = 'Bearer $accessToken';
    try {
      handler.resolve(await _plain.fetch<dynamic>(options));
    } on DioException catch (error) {
      handler.next(error);
    }
  }

  String? _bearerOf(RequestOptions options) {
    final header = options.headers['Authorization'];
    return header is String ? header.replaceFirst('Bearer ', '') : null;
  }
}
