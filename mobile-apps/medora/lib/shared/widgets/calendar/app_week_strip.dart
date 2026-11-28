import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Horizontally scrolling calendar day capsules.
class AppWeekStrip extends StatelessWidget {
  const AppWeekStrip({super.key, required this.today});

  final DateTime today;

  @override
  Widget build(BuildContext context) {
    final startDate = DateTime(today.year, today.month, today.day - 2);

    final textScale = MediaQuery.textScalerOf(context).scale(16) / 16;

    final scale = textScale < 1 ? 1.0 : textScale;

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (var index = 0; index < 7; index++) ...[
            if (index > 0) const SizedBox(width: AppSpacing.sm),

            SizedBox(
              width: AppSizes.largeButtonHeight * scale,
              child: _AppCalendarDay(
                date: DateTime(
                  startDate.year,
                  startDate.month,
                  startDate.day + index,
                ),
                today: today,
                scale: scale,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _AppCalendarDay extends StatelessWidget {
  const _AppCalendarDay({
    required this.date,
    required this.today,
    required this.scale,
  });

  final DateTime date;
  final DateTime today;
  final double scale;

  static const _weekdayLabels = [
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun',
  ];

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    final isToday = DateUtils.isSameDay(date, today);

    final weekday = _weekdayLabels[date.weekday - 1];

    final fullDate = MaterialLocalizations.of(context).formatFullDate(date);

    return Semantics(
      label: isToday ? 'Today, $fullDate' : fullDate,
      child: ExcludeSemantics(
        child: DecoratedBox(
          decoration: ShapeDecoration(
            color: colors.surfaceContainerLow,
            shape: AppShapes.stadium.copyWith(
              side: BorderSide(
                color: colors.outlineVariant,
                width: AppSizes.borderWidth,
              ),
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.xs,
              AppSpacing.xs,
              AppSpacing.xs,
              AppSpacing.md,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox.square(
                  dimension: AppSizes.avatarMd * scale,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: isToday ? colors.primaryContainer : colors.surface,
                      shape: BoxShape.circle,
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: AppSpacing.xs,
                          height: AppSpacing.xs,
                          decoration: BoxDecoration(
                            color: isToday
                                ? colors.primary
                                : Colors.transparent,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.xxs),
                        Text(
                          '${date.day}',
                          style: typography.bodyMedium?.copyWith(
                            color: colors.onSurface,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  weekday,
                  textAlign: TextAlign.center,
                  style: typography.bodySmall?.copyWith(
                    color: colors.onSurface,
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
