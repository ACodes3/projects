import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora temporary feedback utility.
///
/// Uses the existing application snackbar theme.
abstract final class AppSnackbar {
  static void show(
    BuildContext context, {
    required String message,
    IconData? icon,
    String? actionLabel,
    VoidCallback? onAction,
    Duration duration = const Duration(seconds: 4),
  }) {
    assert(message.isNotEmpty);
    assert(duration > Duration.zero);
    assert((actionLabel == null) == (onAction == null));

    if (!context.mounted) {
      return;
    }

    final colors = context.appColors;

    final Widget content;

    if (icon == null) {
      content = Text(message);
    } else {
      content = Row(
        children: [
          ExcludeSemantics(
            child: Icon(
              icon,
              size: AppSizes.iconMd,
              color: colors.onInverseSurface,
            ),
          ),

          const SizedBox(width: AppSpacing.componentGap),

          Expanded(child: Text(message)),
        ],
      );
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: content,
        duration: duration,
        showCloseIcon: onAction == null,
        closeIconColor: colors.onInverseSurface,
        action: actionLabel != null && onAction != null
            ? SnackBarAction(label: actionLabel, onPressed: onAction)
            : null,
      ),
      snackBarAnimationStyle: AnimationStyle(
        duration: AppMotion.durationFor(context, AppMotion.snackbarTransition),
        reverseDuration: AppMotion.durationFor(
          context,
          AppMotion.snackbarTransition,
        ),
      ),
    );
  }
}
