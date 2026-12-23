import 'package:intl/intl.dart';

class Plan {
  const Plan({
    required this.code,
    required this.name,
    required this.priceCents,
    required this.currency,
    required this.interval,
    required this.features,
    this.description,
  });

  final String code;
  final String name;
  final String? description;
  final int priceCents;
  final String currency;
  final String interval;
  final List<String> features;

  bool get isFree => priceCents == 0;

  String price(String locale) =>
      NumberFormat.simpleCurrency(locale: locale, name: currency.toUpperCase()).format(priceCents / 100);

  factory Plan.fromJson(Map<String, dynamic> json) => Plan(
    code: json['code'] as String,
    name: json['name'] as String,
    description: json['description'] as String?,
    priceCents: json['priceCents'] as int,
    currency: json['currency'] as String,
    interval: json['interval'] as String,
    features: (json['features'] as List).cast<String>(),
  );
}
