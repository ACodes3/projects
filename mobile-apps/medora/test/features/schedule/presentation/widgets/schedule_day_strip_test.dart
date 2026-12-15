import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/features/schedule/presentation/widgets/calendar/schedule_month_switcher.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';

void main() {
  Future<void> pumpPage(WidgetTester tester, DateTime initialDate) async {
    await tester.binding.setSurfaceSize(const Size(400, 800));

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeAnimationDuration: Duration.zero,
        home: SchedulePage(initialDate: initialDate),
      ),
    );

    await tester.pumpAndSettle();
  }

  AppWeekStrip weekStrip(WidgetTester tester) {
    return tester.widget<AppWeekStrip>(find.byType(AppWeekStrip));
  }

  DateTime selectedDate(WidgetTester tester) {
    return tester
        .widget<ScheduleMonthSwitcher>(find.byType(ScheduleMonthSwitcher))
        .selectedDate;
  }

  Finder day(DateTime date) {
    return find.descendant(
      of: find.byType(AppWeekStrip),
      matching: find.byKey(ValueKey(DateUtils.dateOnly(date))),
    );
  }

  Finder calendarScrollable() {
    return find.descendant(
      of: find.byType(AppWeekStrip),
      matching: find.byType(Scrollable),
    );
  }

  Future<void> scrollToDay(
    WidgetTester tester,
    DateTime date, {
    required double delta,
  }) async {
    await tester.scrollUntilVisible(
      day(date),
      delta,
      scrollable: calendarScrollable(),
      maxScrolls: 60,
    );

    await tester.pumpAndSettle();

    expect(day(date).hitTestable(), findsOneWidget);
  }

  Future<void> selectDay(WidgetTester tester, DateTime date) async {
    final finder = day(date);

    expect(finder, findsOneWidget);

    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> tapAction(WidgetTester tester, String tooltip) async {
    final finder = find.byTooltip(tooltip);

    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('SchedulePage continuous calendar integration', () {
    testWidgets('selects distant dates and synchronizes the month switcher', (
      tester,
    ) async {
      final initial = DateTime(2026, 12, 31);
      final target = DateTime(2027, 2, 15);

      await pumpPage(tester, initial);

      expect(selectedDate(tester), initial);
      expect(weekStrip(tester).selectedDate, initial);
      expect(weekStrip(tester).anchorDate, initial);

      await scrollToDay(tester, target, delta: 280);

      // Browsing does not silently change the selected date.
      expect(selectedDate(tester), initial);

      await selectDay(tester, target);

      expect(selectedDate(tester), target);
      expect(weekStrip(tester).selectedDate, target);

      expect(weekStrip(tester).anchorDate, initial);

      final context = tester.element(find.byType(ScheduleMonthSwitcher));

      final localizations = MaterialLocalizations.of(context);

      expect(find.text(localizations.formatMonthYear(target)), findsOneWidget);

      expect(find.text(localizations.formatFullDate(target)), findsOneWidget);

      await scrollToDay(tester, initial, delta: -280);

      await selectDay(tester, initial);

      expect(selectedDate(tester), initial);

      expect(tester.takeException(), isNull);
    });

    testWidgets('month navigation repositions the continuous calendar', (
      tester,
    ) async {
      final initial = DateTime(2028, 1, 31);
      final expected = DateTime(2028, 2, 29);

      await pumpPage(tester, initial);

      await tapAction(tester, 'Next month');

      expect(selectedDate(tester), expected);
      expect(weekStrip(tester).selectedDate, expected);
      expect(weekStrip(tester).anchorDate, expected);

      expect(day(expected).hitTestable(), findsOneWidget);

      final target = DateTime(2028, 3, 1);

      await selectDay(tester, target);

      expect(selectedDate(tester), target);
      expect(weekStrip(tester).selectedDate, target);

      expect(weekStrip(tester).anchorDate, expected);

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'today action synchronizes the calendar without inventing occurrences',
      (tester) async {
        await pumpPage(tester, DateTime(2020, 1, 15));

        expect(weekStrip(tester).occurrenceDates, isNull);

        final before = DateUtils.dateOnly(DateTime.now());

        await tapAction(tester, 'Go to today');

        final after = DateUtils.dateOnly(DateTime.now());

        final selected = selectedDate(tester);
        final strip = weekStrip(tester);

        expect(selected, anyOf(before, after));
        expect(strip.selectedDate, selected);
        expect(strip.anchorDate, selected);

        expect(day(selected).hitTestable(), findsOneWidget);

        expect(
          find.byKey(const ValueKey('app-week-strip-today-marker')),
          findsOneWidget,
        );

        expect(strip.occurrenceDates, isNull);

        expect(
          find.byKey(const ValueKey('app-week-strip-occurrence-marker')),
          findsNothing,
        );

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('today action recenters even when today is already selected', (
      tester,
    ) async {
      final today = DateUtils.dateOnly(DateTime.now());

      await pumpPage(tester, today);

      final futureDate = DateTime(today.year, today.month, today.day + 35);

      await scrollToDay(tester, futureDate, delta: 280);

      expect(selectedDate(tester), today);

      expect(day(today).hitTestable(), findsNothing);

      await tapAction(tester, 'Go to today');

      final selected = selectedDate(tester);

      expect(selected, DateUtils.dateOnly(DateTime.now()));

      expect(day(selected).hitTestable(), findsOneWidget);

      expect(weekStrip(tester).anchorDate, selected);

      expect(day(futureDate).hitTestable(), findsNothing);

      expect(tester.takeException(), isNull);
    });
  });
}
