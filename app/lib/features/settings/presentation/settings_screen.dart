import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/feedback.dart';
import '../../auth/application/auth_controller.dart';
import '../application/settings_controller.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final settings = ref.watch(settingsProvider);
    final controller = ref.read(settingsProvider.notifier);

    Future<void> changeLocale(String? code) async {
      await controller.setLocale(code == null ? null : Locale(code));
      if (code != null) {
        ref.read(authControllerProvider.notifier).updateProfile(locale: code).ignore();
      }
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.settings)),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          _Section(l10n.theme),
          SegmentedButton<ThemeMode>(
            segments: [
              ButtonSegment(value: ThemeMode.system, label: Text(l10n.themeSystem)),
              ButtonSegment(value: ThemeMode.light, label: Text(l10n.themeLight)),
              ButtonSegment(value: ThemeMode.dark, label: Text(l10n.themeDark)),
            ],
            selected: {settings.themeMode},
            onSelectionChanged: (selection) => controller.setThemeMode(selection.first),
          ),
          const SizedBox(height: 28),
          _Section(l10n.language),
          RadioGroup<String?>(
            groupValue: settings.locale?.languageCode,
            onChanged: changeLocale,
            child: Column(
              children: [
                RadioListTile<String?>(value: null, title: Text(l10n.languageSystem)),
                const RadioListTile<String?>(value: 'en', title: Text('English')),
                const RadioListTile<String?>(value: 'tr', title: Text('Türkçe')),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section(this.title);

  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Text(title, style: Theme.of(context).textTheme.titleSmall),
    );
  }
}
