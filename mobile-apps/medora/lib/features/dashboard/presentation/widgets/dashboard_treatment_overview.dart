import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_icon_button.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

/// Dashboard treatment activity overview.
///
/// Maintains its own presentation independently of
/// the remaining dashboard sections.
class DashboardTreatmentOverview extends StatelessWidget {
  const DashboardTreatmentOverview({super.key, required this.onOpenRecords});

  final VoidCallback onOpenRecords;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    return AppCard(
      variant: AppSurfaceVariant.tinted,
      elevated: false,
      padding: const EdgeInsets.all(AppSpacing.md),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,

        children: [
          Row(
            children: [
              CircleAvatar(
                radius: AppSizes.avatarMd / 2,
                backgroundColor: colors.surface,

                child: ExcludeSemantics(
                  child: IconTheme.merge(
                    data: IconThemeData(
                      color: colors.onSurface,
                      size: AppSizes.iconMd,
                    ),

                    child: const AppPillIcon(),
                  ),
                ),
              ),

              const SizedBox(width: AppSpacing.sm),

              Expanded(
                child: Semantics(
                  header: true,

                  child: Text(
                    'Treatment overview',
                    style: typography.titleSmall,
                  ),
                ),
              ),

              Material(
                color: colors.surface,
                shape: AppShapes.circle,
                clipBehavior: Clip.antiAlias,

                child: AppIconButton(
                  icon: Icons.north_east,
                  tooltip: 'Open treatment records',
                  onPressed: onOpenRecords,
                ),
              ),
            ],
          ),

          const SizedBox(height: AppSpacing.xl),

          const _TreatmentChartPlaceholder(),

          const SizedBox(height: AppSpacing.md),

          Text(
            'No treatment data yet',
            textAlign: TextAlign.center,

            style: typography.bodySmall?.copyWith(
              color: colors.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

/// Neutral chart tracks displayed before treatment data exists.
///
/// Does not represent actual measurements or adherence values.
class _TreatmentChartPlaceholder extends StatelessWidget {
  const _TreatmentChartPlaceholder();

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return SizedBox(
      height: AppSizes.compactChartHeight,

      child: ExcludeSemantics(
        child: Row(
          children: [
            for (var index = 0; index < 5; index++) ...[
              if (index > 0) const SizedBox(width: AppSpacing.sm),

              Expanded(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: colors.primary.withValues(alpha: 0.06),

                    borderRadius: AppShapes.radiusXxxl,

                    border: Border.all(
                      color: colors.primary.withValues(alpha: 0.15),
                      width: AppSizes.borderWidth,
                    ),
                  ),

                  child: const SizedBox.expand(),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
