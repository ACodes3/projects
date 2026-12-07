import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';

import '../../models/medication_card_data.dart';
import 'medication_card_identity.dart';
import 'medication_card_schedule_status.dart';
import 'medication_card_stock_status.dart';

/// Complete medication collection card.
///
/// Composes independent presentation components without
/// performing database operations or treatment calculations.
class MedicationCard extends StatelessWidget {
  const MedicationCard({
    super.key,
    required this.data,
    required this.onDetailsTap,
    required this.onOptionsTap,
  });

  final MedicationCardData data;
  final VoidCallback onDetailsTap;
  final VoidCallback onOptionsTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return AppCard(
      variant: AppSurfaceVariant.tinted,
      elevated: false,

      padding: const EdgeInsets.all(AppSpacing.md),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MedicationCardIdentity(data: data, onOptionsTap: onOptionsTap),

          const SizedBox(height: AppSpacing.md),

          _buildStatusSection(context),

          const SizedBox(height: AppSpacing.md),

          Row(
            children: [
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerStart,

                  child: DecoratedBox(
                    decoration: ShapeDecoration(
                      color: colors.surface,
                      shape: AppShapes.stadium,
                    ),

                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: AppSpacing.sm,
                      ),

                      child: Text(
                        data.treatmentType.label,
                        style: context.appText.labelSmall,
                      ),
                    ),
                  ),
                ),
              ),

              const SizedBox(width: AppSpacing.sm),

              AppCircularIconButton(
                icon: Icons.north_east,
                tooltip: 'View ${data.name} details',
                onPressed: onDetailsTap,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatusSection(BuildContext context) {
    final scheduleStatus = MedicationCardScheduleStatus(data: data);

    final stockStatus = MedicationCardStockStatusView(data: data);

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
              scheduleStatus,

              const SizedBox(height: AppSpacing.sm),

              stockStatus,
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: scheduleStatus),

              const SizedBox(width: AppSpacing.sm),

              Expanded(child: stockStatus),
            ],
          ),
        );
      },
    );
  }
}
