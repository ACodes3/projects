import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

/// Compact medication category counter.
class MedicationOverviewCounter extends StatelessWidget {
  const MedicationOverviewCounter({
    super.key,
    required this.label,
    required this.count,
    required this.icon,
  }) : assert(label != ''),
       assert(count == null || count >= 0);

  final String label;
  final int? count;
  final Widget icon;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;
    final medicationCount = count;

    final countText = medicationCount == null
        ? '—'
        : MaterialLocalizations.of(context).formatDecimal(medicationCount);

    return Semantics(
      label: medicationCount == null
          ? '$label: data unavailable'
          : '$label: $countText medications',

      child: ExcludeSemantics(
        child: DecoratedBox(
          decoration: ShapeDecoration(
            shape: AppShapes.stadium.copyWith(
              side: BorderSide(
                color: colors.surface,
                width: AppSizes.borderWidth,
              ),
            ),
          ),

          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.sm,
              vertical: AppSpacing.xs,
            ),

            child: Row(
              children: [
                SizedBox.square(
                  dimension: AppSizes.iconLg,

                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: colors.surface,
                      shape: BoxShape.circle,
                    ),

                    child: Center(
                      child: IconTheme.merge(
                        data: IconThemeData(
                          color: colors.onSurface,
                          size: AppSizes.iconSm,
                        ),

                        child: icon,
                      ),
                    ),
                  ),
                ),

                const SizedBox(width: AppSpacing.xs),

                Expanded(child: Text(label, style: typography.labelSmall)),

                const SizedBox(width: AppSpacing.xs),

                Flexible(
                  child: Text(
                    countText,
                    textAlign: TextAlign.end,

                    style: typography.labelLarge?.copyWith(
                      color: colors.onSurface,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
