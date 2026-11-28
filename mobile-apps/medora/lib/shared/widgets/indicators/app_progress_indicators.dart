import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../../../core/theme/app_typography.dart';

/// Formats normalized progress without displaying 100%
/// before the operation is actually complete.
String _formatPercentage(double value) {
  final percentage = value == 1 ? 100 : (value * 100).round().clamp(0, 99);

  return '$percentage%';
}

/// Centralized Medora determinate linear progress bar.
class AppLinearProgress extends StatelessWidget {
  const AppLinearProgress({
    super.key,
    required this.value,
    required this.label,
    this.showPercentage = true,
    this.announceChanges = false,
  }) : assert(value >= 0 && value <= 1),
       assert(label != '');

  final double value;
  final String label;

  final bool showPercentage;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final percentage = _formatPercentage(value);

    return Semantics(
      container: true,
      label: label,
      value: percentage,
      liveRegion: announceChanges,
      child: ExcludeSemantics(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.componentGap,
              runSpacing: AppSpacing.xs,
              children: [
                Text(label, style: context.appText.titleSmall),

                if (showPercentage)
                  Text(
                    percentage,
                    style: AppTypography.tabular(
                      context.appText.labelLarge!.copyWith(
                        color: colors.primary,
                      ),
                    ),
                  ),
              ],
            ),

            const SizedBox(height: AppSpacing.componentGap),

            ClipRRect(
              borderRadius: AppShapes.radiusSm,
              child: LinearProgressIndicator(
                value: value,
                minHeight: AppSizes.progressBarHeight,
                color: colors.primary,
                backgroundColor: colors.surfaceContainerHighest,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Centralized Medora circular statistical progress gauge.
class AppCircularProgress extends StatelessWidget {
  const AppCircularProgress({
    super.key,
    required this.value,
    required this.label,
    required this.size,
    this.showPercentage = true,
    this.announceChanges = false,
  }) : assert(value >= 0 && value <= 1),
       assert(size >= AppSizes.minTouchTarget),
       assert(label != '');

  final double value;
  final String label;
  final double size;

  final bool showPercentage;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final percentage = _formatPercentage(value);

    return Semantics(
      container: true,
      label: label,
      value: percentage,
      liveRegion: announceChanges,
      child: ExcludeSemantics(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox.square(
              dimension: size,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  CircularProgressIndicator(
                    value: value,
                    strokeWidth: AppSizes.progressBarHeight,
                    color: colors.primary,
                    backgroundColor: colors.surfaceContainerHighest,
                  ),

                  if (showPercentage)
                    Padding(
                      padding: const EdgeInsets.all(AppSpacing.md),
                      child: Center(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            percentage,
                            style: AppTypography.tabular(
                              context.appText.headlineSmall!,
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),

            const SizedBox(height: AppSpacing.componentGap),

            Text(
              label,
              textAlign: TextAlign.center,
              style: context.appText.bodyMedium?.copyWith(
                color: colors.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
