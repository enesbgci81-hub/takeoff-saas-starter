import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_controller.dart';
import '../data/billing_repository.dart';
import '../domain/plan.dart';
import '../domain/subscription.dart';

final plansProvider = FutureProvider<List<Plan>>((ref) => ref.watch(billingRepositoryProvider).plans());

final subscriptionProvider = AsyncNotifierProvider<SubscriptionController, Subscription?>(SubscriptionController.new);

final isProProvider = Provider<bool>((ref) => ref.watch(subscriptionProvider).value?.isActive ?? false);

class SubscriptionController extends AsyncNotifier<Subscription?> {
  BillingRepository get _repository => ref.read(billingRepositoryProvider);

  @override
  Future<Subscription?> build() async {
    final user = await ref.watch(authControllerProvider.future);
    if (user == null) return null;
    return _repository.subscription();
  }

  Future<void> refresh() async {
    state = await AsyncValue.guard(_repository.subscription);
  }

  Future<Uri> checkout(String planCode) => _repository.checkout(planCode);

  Future<Uri> portal() => _repository.portal();

  Future<void> cancel() async {
    final subscription = await _repository.cancel();
    state = AsyncData(subscription);
  }
}
