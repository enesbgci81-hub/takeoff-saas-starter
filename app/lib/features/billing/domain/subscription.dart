import 'plan.dart';

enum SubscriptionStatus { trialing, active, pastDue, canceled, incomplete }

class Subscription {
  const Subscription({
    required this.status,
    required this.provider,
    required this.plan,
    required this.cancelAtPeriodEnd,
    this.currentPeriodEnd,
  });

  final SubscriptionStatus status;
  final String provider;
  final Plan plan;
  final DateTime? currentPeriodEnd;
  final bool cancelAtPeriodEnd;

  bool get isActive => status == SubscriptionStatus.active || status == SubscriptionStatus.trialing;

  static SubscriptionStatus _status(String value) => switch (value) {
    'TRIALING' => SubscriptionStatus.trialing,
    'ACTIVE' => SubscriptionStatus.active,
    'PAST_DUE' => SubscriptionStatus.pastDue,
    'CANCELED' => SubscriptionStatus.canceled,
    _ => SubscriptionStatus.incomplete,
  };

  factory Subscription.fromJson(Map<String, dynamic> json) => Subscription(
    status: _status(json['status'] as String),
    provider: json['provider'] as String,
    plan: Plan.fromJson(json['plan'] as Map<String, dynamic>),
    cancelAtPeriodEnd: json['cancelAtPeriodEnd'] as bool,
    currentPeriodEnd: switch (json['currentPeriodEnd']) {
      final String value => DateTime.parse(value),
      _ => null,
    },
  );
}
