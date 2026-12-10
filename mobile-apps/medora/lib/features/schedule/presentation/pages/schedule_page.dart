import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';

import '../widgets/calendar/schedule_month_switcher.dart';
import '../widgets/header/schedule_header.dart';

/// Main medication scheduling destination.
///
/// Coordinates calendar selection and independent
/// schedule presentation components.
class SchedulePage extends StatefulWidget {
  const SchedulePage({super.key, this.initialDate});

  final DateTime? initialDate;

  @override
  State<SchedulePage> createState() => _SchedulePageState();
}

class _SchedulePageState extends State<SchedulePage> {
  late DateTime _selectedDate;
  late DateTime _stripAnchorDate;

  @override
  void initState() {
    super.initState();

    _selectedDate = DateUtils.dateOnly(
      widget.initialDate ?? DateTime.now(),
    );

    _stripAnchorDate = _selectedDate;
  }

  /// Updates the selected date without repositioning the day strip.
  void _selectDate(DateTime date) {
    final normalizedDate = DateUtils.dateOnly(date);

    if (DateUtils.isSameDay(_selectedDate, normalizedDate)) {
      return;
    }

    setState(() {
      _selectedDate = normalizedDate;
    });
  }

  /// Navigates to another calendar period and repositions the strip.
  void _navigateToDate(DateTime date) {
    final normalizedDate = DateUtils.dateOnly(date);

    if (DateUtils.isSameDay(_selectedDate, normalizedDate) &&
        DateUtils.isSameDay(_stripAnchorDate, normalizedDate)) {
      return;
    }

    setState(() {
      _selectedDate = normalizedDate;
      _stripAnchorDate = normalizedDate;
    });
  }

  void _changeMonth(int offset) {
    final targetMonth = DateTime(
      _selectedDate.year,
      _selectedDate.month + offset,
    );

    final daysInTargetMonth = DateUtils.getDaysInMonth(
      targetMonth.year,
      targetMonth.month,
    );

    final targetDay = _selectedDate.day > daysInTargetMonth
        ? daysInTargetMonth
        : _selectedDate.day;

    _navigateToDate(
      DateTime(
        targetMonth.year,
        targetMonth.month,
        targetDay,
      ),
    );
  }

  void _goToToday() {
    _navigateToDate(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    final today = DateUtils.dateOnly(DateTime.now());

    return AppDestinationPage(
      headerGap: AppSpacing.lg,

      header: ScheduleHeader(
        onTodayTap: _goToToday,
      ),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ScheduleMonthSwitcher(
            selectedDate: _selectedDate,
            onPreviousMonth: () {
              _changeMonth(-1);
            },
            onNextMonth: () {
              _changeMonth(1);
            },
          ),

          const SizedBox(height: AppSpacing.md),

          AppWeekStrip(
            today: today,
            selectedDate: _selectedDate,
            anchorDate: _stripAnchorDate,
            onDateSelected: _selectDate,
          ),

          const SizedBox(height: AppSpacing.md),

          const AppCard(
            variant: AppSurfaceVariant.tinted,
            child: AppEmptyState(
              icon: Icons.calendar_month_outlined,
              title: 'Your treatment schedule',
              description:
              'Upcoming doses and medication reminders '
                  'will appear here.',
            ),
          ),
        ],
      ),
    );
  }
}