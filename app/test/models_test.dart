import 'package:flutter_test/flutter_test.dart';
import 'package:takeoff/features/auth/domain/user.dart';
import 'package:takeoff/features/billing/domain/subscription.dart';

void main() {
  group('User', () {
    test('parses the api payload', () {
      final user = User.fromJson({
        'id': 'u1',
        'email': 'jane@example.com',
        'name': null,
        'avatarUrl': null,
        'locale': 'tr',
        'role': 'ADMIN',
        'hasPassword': true,
      });

      expect(user.isAdmin, isTrue);
      expect(user.displayName, 'jane');
      expect(user.locale, 'tr');
    });
  });

  group('Subscription', () {
    Map<String, dynamic> payload(String status) => {
      'status': status,
      'provider': 'mock',
      'cancelAtPeriodEnd': false,
      'currentPeriodEnd': '2030-01-01T00:00:00.000Z',
      'plan': {
        'code': 'pro_monthly',
        'name': 'Pro',
        'description': null,
        'priceCents': 900,
        'currency': 'usd',
        'interval': 'month',
        'features': ['Everything'],
      },
    };

    test('active and trialing count as active', () {
      expect(Subscription.fromJson(payload('ACTIVE')).isActive, isTrue);
      expect(Subscription.fromJson(payload('TRIALING')).isActive, isTrue);
      expect(Subscription.fromJson(payload('PAST_DUE')).isActive, isFalse);
    });

    test('formats the price', () {
      final plan = Subscription.fromJson(payload('ACTIVE')).plan;
      expect(plan.price('en_US'), r'$9.00');
      expect(plan.isFree, isFalse);
    });
  });
}
