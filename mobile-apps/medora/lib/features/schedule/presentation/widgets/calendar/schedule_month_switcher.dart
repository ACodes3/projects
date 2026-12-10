import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';

/// Independent month navigation and selected-date presentation.
///
/// The parent owns the selected date and handles navigation.
class ScheduleMonthSwitcher extends StatelessWidget {
  const ScheduleMonthSwitcher({
    super.key,
    required this.selectedDate,
    required this.onPreviousMonth,
    required this.onNextMonth,
  });

  final DateTime selectedDate;
  final VoidCallback onPreviousMonth;
  final VoidCallback onNextMonth;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;
    final localizations = MaterialLocalizations.of(context);

    final monthLabel = localizations.formatMonthYear(selectedDate);
    final dateLabel = localizations.formatFullDate(selectedDate);

    return AppCard(
      variant: AppSurfaceVariant.tinted,
      elevated: false,
      padding: const EdgeInsets.all(AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppCircularIconButton(
                icon: Icons.chevron_left,
                tooltip: 'Previous month',
                onPressed: onPreviousMonth,
              ),

              const SizedBox(width: AppSpacing.sm),

              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    monthLabel,
                    textAlign: TextAlign.center,
                    style: typography.titleSmall,
                  ),
                ),
              ),

              const SizedBox(width: AppSpacing.sm),

              AppCircularIconButton(
                icon: Icons.chevron_right,
                tooltip: 'Next month',
                onPressed: onNextMonth,
              ),
            ],
          ),

          const SizedBox(height: AppSpacing.xs),

          Text(
            dateLabel,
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
