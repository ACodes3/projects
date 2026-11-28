import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../buttons/app_button.dart';
import 'app_dialog.dart';

/// Centralized Medora confirmation prompt.
///
/// Returns true only when the user explicitly confirms.
/// Cancellation and dismissal return false.
abstract final class AppConfirmationDialog {
  static Future<bool> show(
    BuildContext context, {
    required String title,
    required String message,
    required String confirmLabel,
    String cancelLabel = 'Cancel',
    bool isDestructive = false,
    bool barrierDismissible = true,
  }) async {
    assert(title.isNotEmpty);
    assert(message.isNotEmpty);
    assert(confirmLabel.isNotEmpty);
    assert(cancelLabel.isNotEmpty);

    final result = await AppDialog.show<bool>(
      context,
      title: title,
      barrierDismissible: barrierDismissible,

      icon: isDestructive
          ? Icon(
              Icons.warning_amber_outlined,
              size: AppSizes.iconXl,
              color: context.appColors.error,
            )
          : null,

      contentBuilder: (dialogContext) {
        return Text(message);
      },

      actionsBuilder: (dialogContext) {
        return [
          AppButton(
            label: cancelLabel,
            variant: AppButtonVariant.text,
            onPressed: () {
              Navigator.of(dialogContext).pop(false);
            },
          ),

          AppButton(
            label: confirmLabel,
            variant: isDestructive
                ? AppButtonVariant.destructive
                : AppButtonVariant.primary,
            onPressed: () {
              Navigator.of(dialogContext).pop(true);
            },
          ),
        ];
      },
    );

    return result == true;
  }
}
