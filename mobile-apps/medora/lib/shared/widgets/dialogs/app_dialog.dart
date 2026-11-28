import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';

/// Centralized Medora modal dialog utility.
///
/// Inherits the global dialog theme and supports
/// typed results, scrolling and accessible transitions.
abstract final class AppDialog {
  static Future<T?> show<T>(
    BuildContext context, {
    required String title,
    required WidgetBuilder contentBuilder,
    required List<Widget> Function(BuildContext) actionsBuilder,
    Widget? icon,
    bool barrierDismissible = true,
  }) {
    assert(title.isNotEmpty);

    return showDialog<T>(
      context: context,
      barrierDismissible: barrierDismissible,
      useRootNavigator: true,
      useSafeArea: true,

      animationStyle: AnimationStyle(
        duration: AppMotion.durationFor(context, AppMotion.dialogEnter),
        reverseDuration: AppMotion.durationFor(context, AppMotion.dialogExit),
      ),

      builder: (dialogContext) {
        return AlertDialog(
          icon: icon,
          title: Text(title),

          content: contentBuilder(dialogContext),
          actions: actionsBuilder(dialogContext),

          scrollable: true,

          constraints: const BoxConstraints(maxWidth: AppSizes.maxDialogWidth),

          titlePadding: const EdgeInsets.fromLTRB(
            AppSpacing.dialogPadding,
            AppSpacing.dialogPadding,
            AppSpacing.dialogPadding,
            AppSpacing.componentGap,
          ),

          contentPadding: const EdgeInsets.fromLTRB(
            AppSpacing.dialogPadding,
            AppSpacing.componentGap,
            AppSpacing.dialogPadding,
            AppSpacing.dialogPadding,
          ),

          actionsPadding: const EdgeInsets.fromLTRB(
            AppSpacing.dialogPadding,
            AppSpacing.none,
            AppSpacing.dialogPadding,
            AppSpacing.dialogPadding,
          ),

          actionsOverflowButtonSpacing: AppSpacing.componentGap,
        );
      },
    );
  }
}
