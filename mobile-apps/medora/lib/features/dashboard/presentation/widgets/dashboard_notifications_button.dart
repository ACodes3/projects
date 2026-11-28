import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/buttons/app_icon_button.dart';
import 'package:medora/shared/widgets/dialogs/app_dialog.dart';

/// Independent dashboard notification action.
class DashboardNotificationsButton extends StatelessWidget {
  const DashboardNotificationsButton({super.key, this.onPressed});

  final VoidCallback? onPressed;

  Future<void> _showAvailabilityDialog(BuildContext context) async {
    await AppDialog.show<void>(
      context,
      title: 'Notifications',
      contentBuilder: (context) {
        return const Text(
          'Medication reminders will be available '
          'when notifications are implemented.',
        );
      },
      actionsBuilder: (dialogContext) {
        return [
          AppButton(
            label: 'Close',
            onPressed: () {
              Navigator.of(dialogContext).pop();
            },
          ),
        ];
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return Material(
      color: colors.surface,
      shape: CircleBorder(
        side: BorderSide(
          color: colors.outlineVariant,
          width: AppSizes.borderWidth,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: AppIconButton(
        icon: Icons.notifications_none_outlined,
        tooltip: 'Notifications',
        onPressed:
            onPressed ??
            () {
              _showAvailabilityDialog(context);
            },
      ),
    );
  }
}
