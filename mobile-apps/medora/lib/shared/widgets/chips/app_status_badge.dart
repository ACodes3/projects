import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Supported semantic presentation states.
enum AppStatusType { success, warning, error, information, neutral }

/// Centralized Medora status badge.
///
/// Communicates application states using descriptive text,
/// semantic colors and recognizable icons.
class AppStatusBadge extends StatelessWidget {
  const AppStatusBadge({
    super.key,
    required this.label,
    required this.type,
    this.icon,
    this.showIcon = true,
    this.announceChanges = false,
  }) : assert(label != '');

  final String label;
  final AppStatusType type;

  final IconData? icon;
  final bool showIcon;

  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final semanticColors = context.appSemanticColors;

    final foregroundColor = switch (type) {
      AppStatusType.success => semanticColors.success,
      AppStatusType.warning => semanticColors.warning,
      AppStatusType.error => colors.error,
      AppStatusType.information => semanticColors.information,
      AppStatusType.neutral => semanticColors.neutral,
    };

    final defaultIcon = switch (type) {
      AppStatusType.success => Icons.check_circle_outline,
      AppStatusType.warning => Icons.warning_amber_outlined,
      AppStatusType.error => Icons.error_outline,
      AppStatusType.information => Icons.info_outline,
      AppStatusType.neutral => Icons.remove_circle_outline,
    };

    return Semantics(
      liveRegion: announceChanges,
      child: DecoratedBox(
        decoration: ShapeDecoration(
          color: colors.surface,
          shape: AppShapes.statusBadge.copyWith(
            side: BorderSide(
              color: colors.outlineVariant,
              width: AppSizes.borderWidth,
            ),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.xs,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (showIcon) ...[
                ExcludeSemantics(
                  child: Icon(
                    icon ?? defaultIcon,
                    size: AppSizes.iconSm,
                    color: foregroundColor,
                  ),
                ),
                const SizedBox(width: AppSpacing.xs),
              ],
              Flexible(
                child: Text(
                  label,
                  style: context.appText.labelMedium?.copyWith(
                    color: foregroundColor,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
