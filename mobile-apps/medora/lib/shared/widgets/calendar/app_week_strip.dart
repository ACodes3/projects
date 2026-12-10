import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Horizontally scrolling calendar day capsules.
///
/// Supports the original read-only Dashboard presentation
/// and interactive date selection on the Schedule page.
///
/// Occurrence dates must be supplied by the parent.
/// This component does not generate medication occurrences.
class AppWeekStrip extends StatelessWidget {
  const AppWeekStrip({
    super.key,
    required this.today,
    this.selectedDate,
    this.anchorDate,
    this.occurrenceDates,
    this.onDateSelected,
  }) : assert(
  (selectedDate == null) == (onDateSelected == null),
  );

  final DateTime today;

  /// Currently selected calendar date.
  final DateTime? selectedDate;

  /// Stable date around which the visible strip is constructed.
  ///
  /// Allows selection without repositioning the entire strip.
  final DateTime? anchorDate;

  /// Dates known to contain scheduled occurrences.
  ///
  /// Null indicates that occurrence information is unavailable.
  final Set<DateTime>? occurrenceDates;

  final ValueChanged<DateTime>? onDateSelected;

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(16) / 16;
    final scale = textScale < 1 ? 1.0 : textScale;

    final dayWidth = AppSizes.largeButtonHeight * scale;
    final callback = onDateSelected;

    final anchor = DateUtils.dateOnly(
      anchorDate ?? selectedDate ?? today,
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        final visibleDays = constraints.hasBoundedWidth
            ? ((constraints.maxWidth + AppSpacing.sm) /
            (dayWidth + AppSpacing.sm))
            .floor()
            : 7;

        // Preserve the approved Dashboard arrangement.
        // On narrow interactive layouts, keep the anchor visible.
        final daysBeforeAnchor = callback == null
            ? 2
            : visibleDays >= 3
            ? 2
            : visibleDays >= 2
            ? 1
            : 0;

        final startDate = DateTime(
          anchor.year,
          anchor.month,
          anchor.day - daysBeforeAnchor,
        );

        DateTime dateAt(int index) {
          return DateTime(
            startDate.year,
            startDate.month,
            startDate.day + index,
          );
        }

        return SingleChildScrollView(
          key: callback == null ? null : ValueKey(startDate),
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var index = 0; index < 7; index++) ...[
                if (index > 0)
                  const SizedBox(width: AppSpacing.sm),

                SizedBox(
                  width: dayWidth,
                  child: _AppCalendarDay(
                    key: ValueKey(dateAt(index)),
                    date: dateAt(index),
                    today: today,
                    selectedDate: selectedDate,
                    hasOccurrences:
                    occurrenceDates?.any(
                          (date) => DateUtils.isSameDay(
                        date,
                        dateAt(index),
                      ),
                    ) ??
                        false,
                    scale: scale,
                    onTap: callback == null
                        ? null
                        : () {
                      callback(dateAt(index));
                    },
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _AppCalendarDay extends StatelessWidget {
  const _AppCalendarDay({
    super.key,
    required this.date,
    required this.today,
    required this.selectedDate,
    required this.hasOccurrences,
    required this.scale,
    required this.onTap,
  });

  final DateTime date;
  final DateTime today;
  final DateTime? selectedDate;
  final bool hasOccurrences;
  final double scale;
  final VoidCallback? onTap;

  // Preserve the existing approved Dashboard weekday labels.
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
    final localizations = MaterialLocalizations.of(context);

    final interactive = onTap != null;
    final isToday = DateUtils.isSameDay(date, today);
    final isSelected = DateUtils.isSameDay(date, selectedDate);

    // MaterialLocalizations.narrowWeekdays starts with Sunday.
    final weekday = interactive
        ? localizations.narrowWeekdays[date.weekday % 7]
        : _weekdayLabels[date.weekday - 1];

    final dayNumber = interactive
        ? localizations.formatDecimal(date.day)
        : '${date.day}';

    final fullDate = localizations.formatFullDate(date);

    final semanticLabel = [
      if (isToday) 'Today',
      fullDate,
      if (hasOccurrences) 'Scheduled occurrences',
    ].join(', ');

    final background = isSelected
        ? colors.primaryContainer
        : colors.surfaceContainerLow;

    final shape = AppShapes.stadium.copyWith(
      side: BorderSide(
        color: isSelected
            ? colors.primary
            : colors.outlineVariant,
        width: isSelected
            ? AppSizes.focusedBorderWidth
            : AppSizes.borderWidth,
      ),
    );

    final content = Padding(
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
                color: isToday
                    ? colors.primaryContainer
                    : colors.surface,
                shape: BoxShape.circle,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    key: isToday
                        ? const ValueKey(
                      'app-week-strip-today-marker',
                    )
                        : null,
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
                    dayNumber,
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

          if (interactive) ...[
            const SizedBox(height: AppSpacing.xs),

            // Reserve the same space on every interactive day.
            // Never fabricate an occurrence marker.
            if (hasOccurrences)
              Container(
                key: const ValueKey(
                  'app-week-strip-occurrence-marker',
                ),
                width: AppSizes.statusDotSize,
                height: AppSizes.statusDotSize,
                decoration: BoxDecoration(
                  color: colors.primary,
                  shape: BoxShape.circle,
                ),
              )
            else
              const SizedBox.square(
                dimension: AppSizes.statusDotSize,
              ),
          ],
        ],
      ),
    );

    return Semantics(
      label: semanticLabel,
      button: interactive ? true : null,
      selected: interactive ? isSelected : null,
      onTap: onTap,
      child: ExcludeSemantics(
        child: interactive
            ? Material(
          color: background,
          shape: shape,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            customBorder: shape,
            onTap: onTap,
            excludeFromSemantics: true,
            child: content,
          ),
        )
            : DecoratedBox(
          decoration: ShapeDecoration(
            color: background,
            shape: shape,
          ),
          child: content,
        ),
      ),
    );
  }
}