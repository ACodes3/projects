import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

import 'medication_overview_counter.dart';

/// Independent summary of active medication categories.
///
/// Null counts represent unavailable information.
/// Zero counts represent a known empty medication category.
class MedicationsOverview extends StatelessWidget {
  const MedicationsOverview({
    super.key,
    this.scheduledCount,
    this.asNeededCount,
  }) : assert(scheduledCount == null || scheduledCount >= 0),
       assert(asNeededCount == null || asNeededCount >= 0);

  final int? scheduledCount;
  final int? asNeededCount;

  bool get _hasUnavailableData =>
      scheduledCount == null || asNeededCount == null;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    return AppSurface(
      variant: AppSurfaceVariant.tinted,
      elevated: false,

      child: Padding(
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
                      'Medication overview',
                      style: typography.titleSmall,
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: AppSpacing.md),

            _buildCounters(context),

            if (_hasUnavailableData) ...[
              const SizedBox(height: AppSpacing.sm),

              Text(
                'Medication data not available yet',
                textAlign: TextAlign.center,

                style: typography.bodySmall?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildCounters(BuildContext context) {
    final scheduledCounter = MedicationOverviewCounter(
      label: 'Scheduled',
      count: scheduledCount,
      icon: const Icon(Icons.schedule_outlined),
    );

    final asNeededCounter = MedicationOverviewCounter(
      label: 'As-needed',
      count: asNeededCount,
      icon: const AppPillIcon(),
    );

    final fontSize = context.appText.bodyMedium!.fontSize!;

    final enlargedText =
        MediaQuery.textScalerOf(context).scale(fontSize) > fontSize * 1.5;

    return LayoutBuilder(
      builder: (context, constraints) {
        final narrow =
            constraints.maxWidth <
            AppSizes.compactBreakpoint - AppSpacing.pageHorizontal * 2;

        if (narrow || enlargedText) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              scheduledCounter,

              const SizedBox(height: AppSpacing.sm),

              asNeededCounter,
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: scheduledCounter),

              const SizedBox(width: AppSpacing.sm),

              Expanded(child: asNeededCounter),
            ],
          ),
        );
      },
    );
  }
}
