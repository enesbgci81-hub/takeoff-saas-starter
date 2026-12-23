import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/providers.dart';

final pushServiceProvider = Provider((ref) {
  final service = PushService(ref.watch(apiClientProvider));
  ref.onDispose(service.dispose);
  return service;
});

class PushNotice {
  const PushNotice(this.title, this.body);

  final String title;
  final String body;
}

class PushService {
  PushService(this._api);

  final ApiClient _api;
  final _notices = StreamController<PushNotice>.broadcast();
  final _subscriptions = <StreamSubscription<Object?>>[];

  bool? _available;
  String? _token;

  Stream<PushNotice> get notices => _notices.stream;

  Future<bool> _ensureFirebase() async {
    if (_available != null) return _available!;
    try {
      if (Firebase.apps.isEmpty) await Firebase.initializeApp();
      _available = true;
    } catch (error) {
      debugPrint('Push disabled, Firebase is not configured: $error');
      _available = false;
    }
    return _available!;
  }

  Future<void> register() async {
    if (!await _ensureFirebase()) return;

    final messaging = FirebaseMessaging.instance;
    final settings = await messaging.requestPermission();
    if (settings.authorizationStatus == AuthorizationStatus.denied) return;

    final token = await messaging.getToken();
    if (token != null) await _send(token);

    if (_subscriptions.isEmpty) {
      _subscriptions
        ..add(messaging.onTokenRefresh.listen(_send))
        ..add(FirebaseMessaging.onMessage.listen(_onForegroundMessage));
    }
  }

  Future<void> unregister() async {
    final token = _token;
    if (token == null) return;
    _token = null;
    try {
      await _api.dio.delete<void>('/me/devices/${Uri.encodeComponent(token)}');
    } catch (_) {}
  }

  Future<void> _send(String token) async {
    _token = token;
    try {
      await _api.dio.post<void>('/me/devices', data: {'token': token, 'platform': _platform});
    } catch (error) {
      debugPrint('Could not register device: $error');
    }
  }

  void _onForegroundMessage(RemoteMessage message) {
    final notification = message.notification;
    if (notification == null) return;
    _notices.add(PushNotice(notification.title ?? '', notification.body ?? ''));
  }

  String get _platform {
    if (kIsWeb) return 'WEB';
    return defaultTargetPlatform == TargetPlatform.iOS ? 'IOS' : 'ANDROID';
  }

  void dispose() {
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    _notices.close();
  }
}
