import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/config.dart';

final googleAuthProvider = Provider((ref) => GoogleAuth());

class GoogleAuth {
  final _signIn = GoogleSignIn.instance;
  Future<void>? _ready;

  bool get isSupported => _signIn.supportsAuthenticate();

  Future<String?> idToken() async {
    _ready ??= _signIn.initialize(
      serverClientId: AppConfig.googleServerClientId.isEmpty ? null : AppConfig.googleServerClientId,
    );
    await _ready;

    try {
      final account = await _signIn.authenticate();
      return account.authentication.idToken;
    } on GoogleSignInException catch (error) {
      if (error.code == GoogleSignInExceptionCode.canceled) return null;
      rethrow;
    }
  }

  Future<void> signOut() async {
    if (_ready == null) return;
    await _signIn.signOut();
  }
}
