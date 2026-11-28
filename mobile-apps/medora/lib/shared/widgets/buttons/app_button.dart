import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Supported visual variants of Medora buttons.
enum AppButtonVariant { primary, secondary, outlined, text, destructive }

/// Centralized Medora action button.
///
/// Inherits component geometry, typography, padding
/// and interactive behavior from the global Material theme.
class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.icon,
    this.isLoading = false,
    this.loadingLabel,
    this.fullWidth = false,
  }) : assert(label != '');

  final String label;

  final VoidCallback? onPressed;

  final AppButtonVariant variant;

  final IconData? icon;

  final bool isLoading;

  final String? loadingLabel;

  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final effectiveOnPressed = isLoading ? null : onPressed;

    final effectiveLabel = isLoading ? loadingLabel ?? 'Loading…' : label;

    final isFilled =
        variant == AppButtonVariant.primary ||
        variant == AppButtonVariant.secondary ||
        variant == AppButtonVariant.destructive;

    ButtonStyle? style = switch (variant) {
      AppButtonVariant.secondary => FilledButton.styleFrom(
        backgroundColor: colors.secondary,
        foregroundColor: colors.onSecondary,
        iconColor: colors.onSecondary,
      ),

      AppButtonVariant.destructive => FilledButton.styleFrom(
        backgroundColor: colors.error,
        foregroundColor: colors.onError,
        iconColor: colors.onError,
      ),

      _ => null,
    };

    // Loading buttons are disabled to prevent repeat actions,
    // but their progress feedback must remain readable.
    if (isLoading) {
      style = (style ?? const ButtonStyle()).copyWith(
        foregroundColor: WidgetStatePropertyAll(colors.onSurfaceVariant),
        iconColor: WidgetStatePropertyAll(colors.onSurfaceVariant),
        backgroundColor: isFilled
            ? WidgetStatePropertyAll(colors.surfaceContainerHighest)
            : null,
      );
    }

    Widget? leading;

    if (isLoading) {
      if (AppMotion.prefersReducedMotion(context)) {
        leading = Icon(
          Icons.hourglass_empty,
          size: AppSizes.iconMd,
          color: colors.onSurfaceVariant,
        );
      } else {
        leading = SizedBox.square(
          dimension: AppSizes.loadingIndicatorSm,
          child: CircularProgressIndicator(
            strokeWidth: AppSizes.focusedBorderWidth,
            color: colors.onSurfaceVariant,
          ),
        );
      }
    } else if (icon != null) {
      leading = Icon(icon, size: AppSizes.iconMd);
    }

    final Widget content;

    if (leading == null) {
      content = Text(effectiveLabel, textAlign: TextAlign.center);
    } else {
      content = Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          leading,

          const SizedBox(width: AppSpacing.componentGap),

          Flexible(child: Text(effectiveLabel, textAlign: TextAlign.center)),
        ],
      );
    }

    final Widget button = switch (variant) {
      AppButtonVariant.primary ||
      AppButtonVariant.secondary ||
      AppButtonVariant.destructive => FilledButton(
        onPressed: effectiveOnPressed,
        style: style,
        child: content,
      ),

      AppButtonVariant.outlined => OutlinedButton(
        onPressed: effectiveOnPressed,
        style: style,
        child: content,
      ),

      AppButtonVariant.text => TextButton(
        onPressed: effectiveOnPressed,
        style: style,
        child: content,
      ),
    };

    return Semantics(
      liveRegion: isLoading,
      child: fullWidth
          ? SizedBox(width: double.infinity, child: button)
          : button,
    );
  }
}
