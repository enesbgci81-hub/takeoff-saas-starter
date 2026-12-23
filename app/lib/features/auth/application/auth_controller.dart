import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';
import '../../push/push_service.dart';
import '../data/auth_repository.dart';
import '../data/google_auth.dart';
import '../domain/user.dart';

final authControllerProvider = AsyncNotifierProvider<AuthController, User?>(AuthController.new);

class AuthController extends AsyncNotifier<User?> {
  AuthRepository get _repository => ref.read(authRepositoryProvider);

  @override
  Future<User?> build() async {
    ref.read(apiClientProvider).onSessionExpired = () => state = const AsyncData(null);
    final user = await _repository.restore();
    if (user != null) _afterSignIn();
    return user;
  }

  Future<void> login(String email, String password) => _signIn(() => _repository.login(email.trim(), password));

  Future<void> register(String email, String password, String? name) =>
      _signIn(() => _repository.register(email.trim(), password, name?.trim()));

  Future<bool> signInWithGoogle() async {
    final idToken = await ref.read(googleAuthProvider).idToken();
    if (idToken == null) return false;
    await _signIn(() => _repository.signInWithGoogle(idToken));
    return true;
  }

  Future<void> logout() async {
    await ref.read(pushServiceProvider).unregister();
    await ref.read(googleAuthProvider).signOut();
    await _repository.logout();
    state = const AsyncData(null);
  }

  Future<void> updateProfile({String? name, String? locale}) async {
    final user = await _repository.updateProfile(name: name, locale: locale);
    state = AsyncData(user);
  }

  Future<void> changePassword({String? currentPassword, required String newPassword}) async {
    await _repository.changePassword(currentPassword: currentPassword, newPassword: newPassword);
    final user = state.value;
    if (user != null) await login(user.email, newPassword);
  }

  Future<void> deleteAccount() async {
    await ref.read(pushServiceProvider).unregister();
    await _repository.deleteAccount();
    state = const AsyncData(null);
  }

  Future<void> _signIn(Future<User> Function() action) async {
    final user = await action();
    state = AsyncData(user);
    _afterSignIn();
  }

  void _afterSignIn() {
    ref.read(pushServiceProvider).register();
  }
}
