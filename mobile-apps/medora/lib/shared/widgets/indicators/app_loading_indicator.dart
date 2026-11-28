import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora loading indicator sizes.
enum AppLoadingSize { small, medium, large }

/// Indeterminate loading feedback for operations whose
/// completion percentage is not yet known.
class AppLoadingIndicator extends StatelessWidget {
  const AppLoadingIndicator({
    super.key,
    this.label = 'Loading…',
    this.size = AppLoadingSize.medium,
    this.showLabel = true,
    this.announceChanges = true,
  }) : assert(label != '');

  final String label;
  final AppLoadingSize size;
  final bool showLabel;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final dimension = switch (size) {
      AppLoadingSize.small => AppSizes.loadingIndicatorSm,
      AppLoadingSize.medium => AppSizes.loadingIndicatorMd,
      AppLoadingSize.large => AppSizes.loadingIndicatorLg,
    };

    final reducedMotion = AppMotion.prefersReducedMotion(context);

    final Widget indicator = reducedMotion
        ? Icon(Icons.hourglass_empty, size: dimension, color: colors.primary)
        : SizedBox.square(
            dimension: dimension,
            child: CircularProgressIndicator(
              strokeWidth: AppSizes.focusedBorderWidth,
              color: colors.primary,
            ),
          );

    return Semantics(
      container: true,
      label: label,
      liveRegion: announceChanges,
      child: ExcludeSemantics(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            indicator,

            if (showLabel) ...[
              const SizedBox(height: AppSpacing.componentGap),
              Text(
                label,
                textAlign: TextAlign.center,
                style: context.appText.bodyMedium?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
