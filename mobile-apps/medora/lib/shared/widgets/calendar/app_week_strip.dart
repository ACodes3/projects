import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Read-only Dashboard calendar or continuous interactive date strip.
class AppWeekStrip extends StatelessWidget {
  const AppWeekStrip({
    super.key,
    required this.today,
    this.selectedDate,
    this.anchorDate,
    this.occurrenceDates,
    this.onDateSelected,
  }) : assert((selectedDate == null) == (onDateSelected == null));

  final DateTime today;
  final DateTime? selectedDate;
  final DateTime? anchorDate;
  final Set<DateTime>? occurrenceDates;
  final ValueChanged<DateTime>? onDateSelected;

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(16) / 16;
    final scale = textScale < 1 ? 1.0 : textScale;

    final dayWidth = AppSizes.largeButtonHeight * scale;
    final callback = onDateSelected;

    if (callback != null) {
      final anchor = DateUtils.dateOnly(anchorDate ?? selectedDate ?? today);

      return LayoutBuilder(
        builder: (context, constraints) {
          final itemExtent = dayWidth + AppSpacing.sm;

          final visibleDays = (constraints.maxWidth / itemExtent).floor();

          final daysBeforeAnchor = visibleDays >= 3
              ? 2
              : visibleDays >= 2
              ? 1
              : 0;

          return _ContinuousCalendarStrip(
            key: ValueKey((anchor, itemExtent, daysBeforeAnchor)),
            anchorDate: anchor,
            today: today,
            selectedDate: selectedDate!,
            occurrenceDates: occurrenceDates,
            onDateSelected: callback,
            scale: scale,
            daysBeforeAnchor: daysBeforeAnchor,
          );
        },
      );
    }

    // Preserve the approved seven-day Dashboard presentation.
    final startDate = DateTime(today.year, today.month, today.day - 2);

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (var index = 0; index < 7; index++) ...[
            if (index > 0) const SizedBox(width: AppSpacing.sm),

            SizedBox(
              width: dayWidth,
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

/// Continuous, bidirectional calendar navigation.
///
/// The center sliver represents the anchor date. Earlier dates
/// grow backward and later dates grow forward.
class _ContinuousCalendarStrip extends StatefulWidget {
  const _ContinuousCalendarStrip({
    super.key,
    required this.anchorDate,
    required this.today,
    required this.selectedDate,
    required this.occurrenceDates,
    required this.onDateSelected,
    required this.scale,
    required this.daysBeforeAnchor,
  });

  final DateTime anchorDate;
  final DateTime today;
  final DateTime selectedDate;
  final Set<DateTime>? occurrenceDates;
  final ValueChanged<DateTime> onDateSelected;
  final double scale;
  final int daysBeforeAnchor;

  @override
  State<_ContinuousCalendarStrip> createState() =>
      _ContinuousCalendarStripState();
}

class _ContinuousCalendarStripState extends State<_ContinuousCalendarStrip> {
  static const _centerKey = ValueKey('continuous-calendar-center');

  late final ScrollController _scrollController;

  double get _dayWidth => AppSizes.largeButtonHeight * widget.scale;

  double get _itemExtent => _dayWidth + AppSpacing.sm;

  DateTime get _utcAnchor => DateTime.utc(
    widget.anchorDate.year,
    widget.anchorDate.month,
    widget.anchorDate.day,
  );

  // Calendar bounds rather than an arbitrary seven-day window.
  int get _previousDayCount => _utcAnchor.difference(DateTime.utc(1)).inDays;

  int get _followingDayCount =>
      DateTime.utc(9999, 12, 31).difference(_utcAnchor).inDays + 1;

  @override
  void initState() {
    super.initState();

    final previousDays = _previousDayCount;

    final initialDays = widget.daysBeforeAnchor > previousDays
        ? previousDays
        : widget.daysBeforeAnchor;

    _scrollController = ScrollController(
      initialScrollOffset: -initialDays * _itemExtent,
      keepScrollOffset: false,
    );
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  DateTime _dateAtOffset(int offset) {
    final date = DateTime.utc(
      widget.anchorDate.year,
      widget.anchorDate.month,
      widget.anchorDate.day + offset,
    );

    return DateTime(date.year, date.month, date.day);
  }

  double _calendarHeight(BuildContext context) {
    final localizations = MaterialLocalizations.of(context);

    final style = DefaultTextStyle.of(context).style
        .merge(context.appText.bodySmall);

    var weekdayHeight = 0.0;

    final painter = TextPainter(
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      textAlign: TextAlign.center,
    );

    for (final weekday in localizations.narrowWeekdays) {
      painter.text = TextSpan(text: weekday, style: style);

      painter.layout(maxWidth: _dayWidth - AppSpacing.xs * 2);

      if (painter.height > weekdayHeight) {
        weekdayHeight = painter.height;
      }
    }

    painter.dispose();

    return AppSpacing.xs +
        AppSizes.avatarMd * widget.scale +
        AppSpacing.sm +
        weekdayHeight.ceilToDouble() +
        AppSpacing.xs +
        AppSizes.statusDotSize +
        AppSpacing.md;
  }

  Widget _buildDay(int offset) {
    final date = _dateAtOffset(offset);

    final hasOccurrences =
        widget.occurrenceDates?.any(
          (occurrenceDate) => DateUtils.isSameDay(occurrenceDate, date),
        ) ??
        false;

    return Padding(
      padding: const EdgeInsetsDirectional.only(end: AppSpacing.sm),
      child: _AppCalendarDay(
        key: ValueKey(date),
        date: date,
        today: widget.today,
        selectedDate: widget.selectedDate,
        hasOccurrences: hasOccurrences,
        scale: widget.scale,
        onTap: () {
          widget.onDateSelected(date);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: _calendarHeight(context),
      child: CustomScrollView(
        controller: _scrollController,
        scrollDirection: Axis.horizontal,
        center: _centerKey,
        slivers: [
          SliverFixedExtentList(
            itemExtent: _itemExtent,
            delegate: SliverChildBuilderDelegate((context, index) {
              return _buildDay(-index - 1);
            }, childCount: _previousDayCount),
          ),

          SliverFixedExtentList(
            key: _centerKey,
            itemExtent: _itemExtent,
            delegate: SliverChildBuilderDelegate((context, index) {
              return _buildDay(index);
            }, childCount: _followingDayCount),
          ),
        ],
      ),
    );
  }
}

class _AppCalendarDay extends StatelessWidget {
  const _AppCalendarDay({
    super.key,
    required this.date,
    required this.today,
    required this.scale,
    this.selectedDate,
    this.hasOccurrences = false,
    this.onTap,
  });

  final DateTime date;
  final DateTime today;
  final double scale;
  final DateTime? selectedDate;
  final bool hasOccurrences;
  final VoidCallback? onTap;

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
        color: isSelected ? colors.primary : colors.outlineVariant,
        width: isSelected ? AppSizes.focusedBorderWidth : AppSizes.borderWidth,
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
                color: isToday ? colors.primaryContainer : colors.surface,
                shape: BoxShape.circle,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    key: isToday
                        ? const ValueKey('app-week-strip-today-marker')
                        : null,
                    width: AppSpacing.xs,
                    height: AppSpacing.xs,
                    decoration: BoxDecoration(
                      color: isToday ? colors.primary : Colors.transparent,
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
            style: typography.bodySmall?.copyWith(color: colors.onSurface),
          ),

          if (interactive) ...[
            const SizedBox(height: AppSpacing.xs),

            if (hasOccurrences)
              Container(
                key: const ValueKey('app-week-strip-occurrence-marker'),
                width: AppSizes.statusDotSize,
                height: AppSizes.statusDotSize,
                decoration: BoxDecoration(
                  color: colors.primary,
                  shape: BoxShape.circle,
                ),
              )
            else
              const SizedBox.square(dimension: AppSizes.statusDotSize),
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
                decoration: ShapeDecoration(color: background, shape: shape),
                child: content,
              ),
      ),
    );
  }
}
