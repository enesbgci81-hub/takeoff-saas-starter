import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/async_button.dart';
import '../../../core/widgets/feedback.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/presentation/auth_layout.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  late final TextEditingController _name;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController(text: ref.read(authControllerProvider).value?.name ?? '');
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  AuthController get _auth => ref.read(authControllerProvider.notifier);

  Future<void> _save() async {
    try {
      await _auth.updateProfile(name: _name.text.trim());
      if (mounted) context.showMessage(context.l10n.saved);
    } catch (error) {
      if (mounted) context.showError(error);
    }
  }

  Future<void> _changePassword(bool hasPassword) async {
    final changed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _PasswordSheet(hasPassword: hasPassword, onSubmit: _auth.changePassword),
    );
    if (changed == true && mounted) context.showMessage(context.l10n.passwordChanged);
  }

  Future<void> _delete() async {
    final l10n = context.l10n;
    final confirmed = await context.confirm(
      title: l10n.deleteTitle,
      body: l10n.deleteBody,
      action: l10n.delete,
      destructive: true,
    );
    if (!confirmed) return;

    try {
      await _auth.deleteAccount();
    } catch (error) {
      if (mounted) context.showError(error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final user = ref.watch(authControllerProvider).value;
    if (user == null) return const SizedBox.shrink();

    return Scaffold(
      appBar: AppBar(title: Text(l10n.profile)),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Center(
            child: CircleAvatar(
              radius: 40,
              backgroundImage: user.avatarUrl != null ? NetworkImage(user.avatarUrl!) : null,
              child: user.avatarUrl == null
                  ? Text(user.displayName[0].toUpperCase(), style: theme.textTheme.headlineMedium)
                  : null,
            ),
          ),
          const SizedBox(height: 12),
          Center(child: Text(user.email, style: theme.textTheme.bodyLarge)),
          const SizedBox(height: 28),
          TextField(
            controller: _name,
            decoration: InputDecoration(labelText: l10n.name),
          ),
          const SizedBox(height: 12),
          AsyncButton(onPressed: _save, child: Text(l10n.save)),
          const SizedBox(height: 28),
          ListTile(
            leading: const Icon(Icons.key_rounded),
            title: Text(user.hasPassword ? l10n.changePassword : l10n.setPassword),
            onTap: () => _changePassword(user.hasPassword),
          ),
          ListTile(leading: const Icon(Icons.logout_rounded), title: Text(l10n.logout), onTap: _auth.logout),
          ListTile(
            leading: Icon(Icons.delete_outline_rounded, color: theme.colorScheme.error),
            title: Text(l10n.deleteAccount, style: TextStyle(color: theme.colorScheme.error)),
            onTap: _delete,
          ),
        ],
      ),
    );
  }
}

class _PasswordSheet extends StatefulWidget {
  const _PasswordSheet({required this.hasPassword, required this.onSubmit});

  final bool hasPassword;
  final Future<void> Function({String? currentPassword, required String newPassword}) onSubmit;

  @override
  State<_PasswordSheet> createState() => _PasswordSheetState();
}

class _PasswordSheetState extends State<_PasswordSheet> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    try {
      await widget.onSubmit(currentPassword: widget.hasPassword ? _current.text : null, newPassword: _next.text);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) context.showError(error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, MediaQuery.viewInsetsOf(context).bottom + 20),
      child: Form(
        key: _form,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (widget.hasPassword) ...[
              TextFormField(
                controller: _current,
                obscureText: true,
                decoration: InputDecoration(labelText: l10n.currentPassword),
                validator: (value) => (value?.isEmpty ?? true) ? l10n.requiredField : null,
              ),
              const SizedBox(height: 12),
            ],
            TextFormField(
              controller: _next,
              obscureText: true,
              decoration: InputDecoration(labelText: l10n.newPassword),
              validator: (value) => validatePassword(context, value),
            ),
            const SizedBox(height: 20),
            AsyncButton(onPressed: _submit, child: Text(l10n.save)),
          ],
        ),
      ),
    );
  }
}
