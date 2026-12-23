class User {
  const User({
    required this.id,
    required this.email,
    required this.role,
    required this.locale,
    required this.hasPassword,
    this.name,
    this.avatarUrl,
  });

  final String id;
  final String email;
  final String? name;
  final String? avatarUrl;
  final String role;
  final String locale;
  final bool hasPassword;

  bool get isAdmin => role == 'ADMIN';

  String get displayName => name?.isNotEmpty == true ? name! : email.split('@').first;

  factory User.fromJson(Map<String, dynamic> json) => User(
    id: json['id'] as String,
    email: json['email'] as String,
    name: json['name'] as String?,
    avatarUrl: json['avatarUrl'] as String?,
    role: json['role'] as String,
    locale: json['locale'] as String? ?? 'en',
    hasPassword: json['hasPassword'] as bool? ?? false,
  );
}
