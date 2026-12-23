import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/widgets/async_button.dart';
import '../../../core/widgets/feedback.dart';
import '../application/billing_providers.dart';
import '../domain/plan.dart';
import '../domain/subscription.dart';

class SubscriptionScreen extends ConsumerStatefulWidget {
  const SubscriptionScreen({super.key});

  @override
  ConsumerState<SubscriptionScreen> createState() => _SubscriptionScreenState();
}

class _SubscriptionScreenState extends ConsumerState<SubscriptionScreen> {
  late final AppLifecycleListener _lifecycle;
  var _waitingForPayment = false;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _onResume);
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  void _onResume() {
    if (!_waitingForPayment) return;
    _waitingForPayment = false;
    ref.read(subscriptionProvider.notifier).refresh();
  }

  Future<void> _open(Future<Uri> Function() url) async {
    try {
      final uri = await url();
      _waitingForPayment = true;
      await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (mounted) context.showMessage(context.l10n.finishPayment);
    } catch (error) {
      if (mounted) context.showError(error);
    }
  }

  Future<void> _cancel() async {
    final l10n = context.l10n;
    final confirmed = await context.confirm(
      title: l10n.cancelTitle,
      body: l10n.cancelBody,
      action: l10n.cancelSubscription,
      destructive: true,
    );
    if (!confirmed) return;

    try {
      await ref.read(subscriptionProvider.notifier).cancel();
    } catch (error) {
      if (mounted) context.showError(error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final plans = ref.watch(plansProvider);
    final subscription = ref.watch(subscriptionProvider);
    final controller = ref.read(subscriptionProvider.notifier);

    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.subscription)),
      body: switch ((plans, subscription)) {
        (AsyncError(:final error), _) || (_, AsyncError(:final error)) => ErrorView(
          error: error,
          onRetry: () {
            ref.invalidate(plansProvider);
            controller.refresh();
          },
        ),
        (AsyncData(value: final plans), AsyncData(value: final current)) => RefreshIndicator(
          onRefresh: controller.refresh,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              if (current != null && current.isActive) ...[
                _CurrentPlan(
                  subscription: current,
                  onCancel: current.cancelAtPeriodEnd ? null : _cancel,
                  onManage: current.provider == 'stripe' ? () => _open(controller.portal) : null,
                ),
                const SizedBox(height: 20),
              ],
              for (final plan in plans.where((plan) => !plan.isFree))
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _PlanCard(
                    plan: plan,
                    selected: current?.isActive == true && current?.plan.code == plan.code,
                    onChoose: () => _open(() => controller.checkout(plan.code)),
                  ),
                ),
            ],
          ),
        ),
        _ => const Center(child: CircularProgressIndicator()),
      },
    );
  }
}

class _CurrentPlan extends StatelessWidget {
  const _CurrentPlan({required this.subscription, this.onCancel, this.onManage});

  final Subscription subscription;
  final Future<void> Function()? onCancel;
  final Future<void> Function()? onManage;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final end = subscription.currentPeriodEnd;
    final date = end == null ? null : DateFormat.yMMMd(Localizations.localeOf(context).toString()).format(end);

    return Card(
      color: theme.colorScheme.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.yourPlan, style: theme.textTheme.labelLarge),
            const SizedBox(height: 4),
            Text(subscription.plan.name, style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
            if (date != null) ...[
              const SizedBox(height: 4),
              Text(subscription.cancelAtPeriodEnd ? l10n.endsOn(date) : l10n.renewsOn(date)),
            ],
            if (onManage != null) ...[
              const SizedBox(height: 16),
              AsyncButton(onPressed: onManage, outlined: true, child: Text(l10n.manageBilling)),
            ],
            if (onCancel != null) ...[
              const SizedBox(height: 8),
              Center(
                child: TextButton(onPressed: onCancel, child: Text(l10n.cancelSubscription)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  const _PlanCard({required this.plan, required this.selected, required this.onChoose});

  final Plan plan;
  final bool selected;
  final Future<void> Function() onChoose;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final locale = Localizations.localeOf(context).toString();

    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: selected ? BorderSide(color: theme.colorScheme.primary, width: 2) : BorderSide.none,
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(plan.name, style: theme.textTheme.titleLarge),
            if (plan.description != null) ...[
              const SizedBox(height: 4),
              Text(plan.description!, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.outline)),
            ],
            const SizedBox(height: 16),
            Text.rich(
              TextSpan(
                text: plan.price(locale),
                style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700),
                children: [
                  TextSpan(
                    text: ' ${plan.interval == 'year' ? l10n.perYear : l10n.perMonth}',
                    style: theme.textTheme.bodyMedium,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            for (final feature in plan.features)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    Icon(Icons.check_rounded, size: 18, color: theme.colorScheme.primary),
                    const SizedBox(width: 8),
                    Expanded(child: Text(feature)),
                  ],
                ),
              ),
            if (!selected) ...[const SizedBox(height: 16), AsyncButton(onPressed: onChoose, child: Text(l10n.choose))],
          ],
        ),
      ),
    );
  }
}
