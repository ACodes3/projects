import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/features/schedule/presentation/widgets/calendar/schedule_month_switcher.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';

void main() {
  Future<void> pumpPage(
      WidgetTester tester,
      DateTime initialDate,
      ) async {
    await tester.binding.setSurfaceSize(
      const Size(400, 800),
    );

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeAnimationDuration: Duration.zero,
        home: SchedulePage(
          initialDate: initialDate,
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  AppWeekStrip weekStrip(WidgetTester tester) {
    return tester.widget<AppWeekStrip>(
      find.byType(AppWeekStrip),
    );
  }

  DateTime selectedDate(WidgetTester tester) {
    return tester.widget<ScheduleMonthSwitcher>(
      find.byType(ScheduleMonthSwitcher),
    ).selectedDate;
  }

  Finder day(DateTime date) {
    return find.descendant(
      of: find.byType(AppWeekStrip),
      matching: find.byWidgetPredicate(
            (widget) =>
        widget.key == ValueKey(DateUtils.dateOnly(date)) &&
            widget is! SingleChildScrollView,
      ),
    );
  }

  Future<void> selectDay(
      WidgetTester tester,
      DateTime date,
      ) async {
    final finder = day(date);

    expect(finder, findsOneWidget);

    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> tapAction(
      WidgetTester tester,
      String tooltip,
      ) async {
    final finder = find.byTooltip(tooltip);

    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('SchedulePage day strip integration', () {
    testWidgets(
      'selects dates across year boundaries and updates the month switcher',
          (tester) async {
        final initial = DateTime(2026, 12, 31);
        final target = DateTime(2027, 1, 1);

        await pumpPage(tester, initial);

        expect(selectedDate(tester), initial);
        expect(weekStrip(tester).selectedDate, initial);
        expect(weekStrip(tester).anchorDate, initial);

        await selectDay(tester, target);

        expect(selectedDate(tester), target);
        expect(weekStrip(tester).selectedDate, target);

        // Selecting another visible day must not rebuild
        // the date window around that selection.
        expect(weekStrip(tester).anchorDate, initial);

        final context = tester.element(
          find.byType(ScheduleMonthSwitcher),
        );

        final localizations = MaterialLocalizations.of(context);

        expect(
          find.text(localizations.formatMonthYear(target)),
          findsOneWidget,
        );

        expect(
          find.text(localizations.formatFullDate(target)),
          findsOneWidget,
        );

        await selectDay(tester, initial);

        expect(selectedDate(tester), initial);
        expect(weekStrip(tester).selectedDate, initial);
        expect(weekStrip(tester).anchorDate, initial);

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'month navigation repositions the strip around the new selected date',
          (tester) async {
        final initial = DateTime(2028, 1, 31);
        final expected = DateTime(2028, 2, 29);

        await pumpPage(tester, initial);

        await tapAction(tester, 'Next month');

        expect(selectedDate(tester), expected);
        expect(weekStrip(tester).selectedDate, expected);
        expect(weekStrip(tester).anchorDate, expected);

        expect(
          day(initial),
          findsNothing,
        );

        expect(
          day(expected).hitTestable(),
          findsOneWidget,
        );

        final target = DateTime(2028, 3, 1);

        await selectDay(tester, target);

        expect(selectedDate(tester), target);
        expect(weekStrip(tester).selectedDate, target);

        expect(
          weekStrip(tester).anchorDate,
          expected,
        );

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'today action synchronizes the calendar without inventing occurrences',
          (tester) async {
        await pumpPage(
          tester,
          DateTime(2020, 1, 15),
        );

        expect(
          weekStrip(tester).occurrenceDates,
          isNull,
        );

        expect(
          find.byKey(
            const ValueKey(
              'app-week-strip-occurrence-marker',
            ),
          ),
          findsNothing,
        );

        final before = DateUtils.dateOnly(DateTime.now());

        await tapAction(tester, 'Go to today');

        final after = DateUtils.dateOnly(DateTime.now());

        final selected = selectedDate(tester);
        final strip = weekStrip(tester);

        expect(selected, anyOf(before, after));
        expect(strip.selectedDate, selected);
        expect(strip.anchorDate, selected);

        expect(
          day(selected).hitTestable(),
          findsOneWidget,
        );

        expect(
          find.byKey(
            const ValueKey(
              'app-week-strip-today-marker',
            ),
          ),
          findsOneWidget,
        );

        expect(strip.occurrenceDates, isNull);

        expect(
          find.byKey(
            const ValueKey(
              'app-week-strip-occurrence-marker',
            ),
          ),
          findsNothing,
        );

        expect(tester.takeException(), isNull);
      },
    );
  });
}