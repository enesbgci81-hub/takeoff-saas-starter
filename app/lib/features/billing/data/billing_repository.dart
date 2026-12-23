import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/providers.dart';
import '../domain/plan.dart';
import '../domain/subscription.dart';

final billingRepositoryProvider = Provider((ref) => BillingRepository(ref.watch(apiClientProvider)));

class BillingRepository {
  BillingRepository(this._api);

  final ApiClient _api;

  Future<List<Plan>> plans() => _guard(() async {
    final response = await _api.dio.get<List<dynamic>>('/billing/plans');
    return response.data!.map((item) => Plan.fromJson(item as Map<String, dynamic>)).toList();
  });

  Future<Subscription?> subscription() => _guard(() async {
    final response = await _api.dio.get<Map<String, dynamic>>('/billing/subscription');
    final data = response.data!['subscription'];
    return data == null ? null : Subscription.fromJson(data as Map<String, dynamic>);
  });

  Future<Uri> checkout(String planCode) => _url('/billing/checkout', {'planCode': planCode});

  Future<Uri> portal() => _url('/billing/portal');

  Future<Subscription> cancel() => _guard(() async {
    final response = await _api.dio.post<Map<String, dynamic>>('/billing/cancel');
    return Subscription.fromJson(response.data!);
  });

  Future<Uri> _url(String path, [Map<String, dynamic>? body]) => _guard(() async {
    final response = await _api.dio.post<Map<String, dynamic>>(path, data: body);
    return Uri.parse(response.data!['url'] as String);
  });

  Future<T> _guard<T>(Future<T> Function() request) async {
    try {
      return await request();
    } catch (error) {
      throw ApiException.from(error);
    }
  }
}
