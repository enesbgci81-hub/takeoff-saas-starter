import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/feedback.dart';
import '../../auth/application/auth_controller.dart';
import '../../billing/application/billing_providers.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final user = ref.watch(authControllerProvider).value;
    final subscription = ref.watch(subscriptionProvider);
    final isPro = ref.watch(isProProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.appName),
        actions: [
          IconButton(onPressed: () => context.go('/settings'), icon: const Icon(Icons.tune_rounded)),
          IconButton(onPressed: () => context.go('/profile'), icon: const Icon(Icons.person_outline_rounded)),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(subscriptionProvider.notifier).refresh(),
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text(
              l10n.hello(user?.displayName ?? ''),
              style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(l10n.homeSubtitle, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.outline)),
            const SizedBox(height: 24),
            Card(
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                leading: Icon(
                  isPro ? Icons.workspace_premium_rounded : Icons.star_outline_rounded,
                  color: theme.colorScheme.primary,
                ),
                title: Text(l10n.currentPlan),
                subtitle: Text(subscription.value?.plan.name ?? l10n.free),
                trailing: isPro
                    ? const Icon(Icons.chevron_right_rounded)
                    : FilledButton.tonal(onPressed: () => context.go('/subscription'), child: Text(l10n.upgrade)),
                onTap: () => context.go('/subscription'),
              ),
            ),
            const SizedBox(height: 12),
            _ProCard(unlocked: isPro),
          ],
        ),
      ),
    );
  }
}

class _ProCard extends StatelessWidget {
  const _ProCard({required this.unlocked});

  final bool unlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Card(
      color: unlocked ? scheme.primaryContainer : null,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            Icon(
              unlocked ? Icons.lock_open_rounded : Icons.lock_outline_rounded,
              color: unlocked ? scheme.onPrimaryContainer : scheme.outline,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(context.l10n.proFeature, style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(unlocked ? context.l10n.proFeatureUnlocked : context.l10n.proFeatureLocked),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
