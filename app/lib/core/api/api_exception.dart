import 'package:dio/dio.dart';

class ApiException implements Exception {
  const ApiException(this.message, {this.code, this.statusCode});

  final String message;
  final String? code;
  final int? statusCode;

  factory ApiException.from(Object error) {
    if (error is ApiException) return error;
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map && data['message'] is String) {
        return ApiException(
          data['message'] as String,
          code: data['error'] as String?,
          statusCode: error.response?.statusCode,
        );
      }
      if (error.type == DioExceptionType.connectionError || error.type == DioExceptionType.connectionTimeout) {
        return const ApiException('Could not reach the server', code: 'network');
      }
    }
    return const ApiException('Something went wrong');
  }

  @override
  String toString() => message;
}
