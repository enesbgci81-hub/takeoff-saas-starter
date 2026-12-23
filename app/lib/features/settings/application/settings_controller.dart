import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart' show ThemeMode;

import '../../../core/providers.dart';

class Settings {
  const Settings({this.themeMode = ThemeMode.system, this.locale});

  final ThemeMode themeMode;
  final Locale? locale;

  Settings copyWith({ThemeMode? themeMode, Locale? Function()? locale}) =>
      Settings(themeMode: themeMode ?? this.themeMode, locale: locale != null ? locale() : this.locale);
}

final settingsProvider = NotifierProvider<SettingsController, Settings>(SettingsController.new);

class SettingsController extends Notifier<Settings> {
  static const _themeKey = 'theme_mode';
  static const _localeKey = 'locale';

  @override
  Settings build() {
    final prefs = ref.watch(sharedPreferencesProvider);
    final theme = ThemeMode.values.asNameMap()[prefs.getString(_themeKey)] ?? ThemeMode.system;
    final locale = prefs.getString(_localeKey);
    return Settings(themeMode: theme, locale: locale == null ? null : Locale(locale));
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    state = state.copyWith(themeMode: mode);
    await ref.read(sharedPreferencesProvider).setString(_themeKey, mode.name);
  }

  Future<void> setLocale(Locale? locale) async {
    state = state.copyWith(locale: () => locale);
    final prefs = ref.read(sharedPreferencesProvider);
    if (locale == null) {
      await prefs.remove(_localeKey);
    } else {
      await prefs.setString(_localeKey, locale.languageCode);
    }
  }
}
