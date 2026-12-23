import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/router.dart';
import 'core/theme.dart';
import 'features/push/push_service.dart';
import 'features/settings/application/settings_controller.dart';
import 'l10n/app_localizations.dart';

class TakeoffApp extends ConsumerStatefulWidget {
  const TakeoffApp({super.key});

  @override
  ConsumerState<TakeoffApp> createState() => _TakeoffAppState();
}

class _TakeoffAppState extends ConsumerState<TakeoffApp> {
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<PushNotice>? _notices;

  @override
  void initState() {
    super.initState();
    _notices = ref.read(pushServiceProvider).notices.listen((notice) {
      _messenger.currentState?.showSnackBar(
        SnackBar(content: Text([notice.title, notice.body].where((part) => part.isNotEmpty).join('\n'))),
      );
    });
  }

  @override
  void dispose() {
    _notices?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(settingsProvider);

    return MaterialApp.router(
      title: 'Takeoff',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messenger,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: settings.themeMode,
      locale: settings.locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      routerConfig: ref.watch(routerProvider),
    );
  }
}
