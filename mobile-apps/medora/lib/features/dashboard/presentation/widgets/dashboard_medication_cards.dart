import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

import 'dashboard_as_needed_card.dart';
import 'dashboard_scheduled_card.dart';

/// Responsive layout for the two medication overview cards.
///
/// Maintains equal card dimensions without coupling
/// their individual functionality.
class DashboardMedicationCards extends StatelessWidget {
  const DashboardMedicationCards({
    super.key,
    required this.onScheduledTap,
    required this.onAsNeededTap,
  });

  final VoidCallback onScheduledTap;
  final VoidCallback onAsNeededTap;

  @override
  Widget build(BuildContext context) {
    final scheduledCard = DashboardScheduledCard(onTap: onScheduledTap);

    final asNeededCard = DashboardAsNeededCard(onTap: onAsNeededTap);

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
              scheduledCard,

              const SizedBox(height: AppSpacing.sm),

              asNeededCard,
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: scheduledCard),

              const SizedBox(width: AppSpacing.sm),

              Expanded(child: asNeededCard),
            ],
          ),
        );
      },
    );
  }
}
