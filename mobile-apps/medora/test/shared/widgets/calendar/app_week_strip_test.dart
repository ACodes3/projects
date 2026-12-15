import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  const todayMarkerKey = ValueKey('app-week-strip-today-marker');

  const occurrenceMarkerKey = ValueKey('app-week-strip-occurrence-marker');

  Future<void> pumpStrip(
    WidgetTester tester,
    Widget strip, {
    ThemeMode mode = ThemeMode.light,
    Size size = const Size(400, 800),
    double textScale = 1,
  }) async {
    await tester.binding.setSurfaceSize(size);

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: mode,
        themeAnimationDuration: Duration.zero,
        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          );
        },
        home: AppPage(body: AppContent(child: strip)),
      ),
    );

    await tester.pumpAndSettle();
  }

  Finder day(DateTime date) {
    return find.byKey(ValueKey(DateUtils.dateOnly(date)));
  }

  Finder marker(DateTime date, Key key) {
    return find.descendant(of: day(date), matching: find.byKey(key));
  }

  Finder calendarScrollable() {
    return find.descendant(
      of: find.byType(AppWeekStrip),
      matching: find.byType(Scrollable),
    );
  }

  Semantics daySemantics(WidgetTester tester, DateTime date) {
    final context = tester.element(day(date));

    final fullDate = MaterialLocalizations.of(context).formatFullDate(date);

    final finder = find.descendant(
      of: day(date),
      matching: find.byWidgetPredicate(
        (widget) =>
            widget is Semantics &&
            (widget.properties.label?.contains(fullDate) ?? false),
      ),
    );

    expect(finder, findsOneWidget);

    return tester.widget<Semantics>(finder);
  }

  Future<void> scrollToDate(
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

  group('AppWeekStrip read-only presentation', () {
    testWidgets('preserves the approved Dashboard dates and labels', (
      tester,
    ) async {
      final today = DateTime(2026, 12, 31);

      await pumpStrip(tester, AppWeekStrip(today: today));

      final calendar = find.byType(AppWeekStrip);

      final calendarText = tester.widgetList<Text>(
        find.descendant(of: calendar, matching: find.byType(Text)),
      );

      expect(calendarText.map((widget) => widget.data).toList(), [
        '29',
        'Tue',
        '30',
        'Wed',
        '31',
        'Thu',
        '1',
        'Fri',
        '2',
        'Sat',
        '3',
        'Sun',
        '4',
        'Mon',
      ]);

      expect(find.byKey(todayMarkerKey), findsOneWidget);

      expect(find.byKey(occurrenceMarkerKey), findsNothing);

      expect(
        find.descendant(of: calendar, matching: find.byType(CustomScrollView)),
        findsNothing,
      );

      final todaySemantics = tester.widget<Semantics>(
        find.descendant(
          of: calendar,
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Semantics &&
                (widget.properties.label?.startsWith('Today, ') ?? false),
          ),
        ),
      );

      expect(todaySemantics.properties.onTap, isNull);
      expect(tester.takeException(), isNull);
    });
  });

  group('AppWeekStrip continuous calendar', () {
    testWidgets('distinguishes today, selection and scheduled occurrences', (
      tester,
    ) async {
      final today = DateTime(2026, 12, 30);
      final selected = DateTime(2026, 12, 31);
      final occurrenceDate = DateTime(2027, 1, 1);

      await pumpStrip(
        tester,
        AppWeekStrip(
          today: today,
          selectedDate: selected,
          occurrenceDates: {DateTime(2027, 1, 1, 8, 30)},
          onDateSelected: (_) {},
        ),
      );

      expect(marker(today, todayMarkerKey), findsOneWidget);

      expect(marker(selected, todayMarkerKey), findsNothing);

      expect(marker(occurrenceDate, occurrenceMarkerKey), findsOneWidget);

      expect(marker(selected, occurrenceMarkerKey), findsNothing);

      expect(find.byKey(occurrenceMarkerKey), findsOneWidget);

      final todaySemantics = daySemantics(tester, today);

      final selectedSemantics = daySemantics(tester, selected);

      final occurrenceSemantics = daySemantics(tester, occurrenceDate);

      expect(todaySemantics.properties.label, startsWith('Today, '));

      expect(todaySemantics.properties.selected, isFalse);

      expect(selectedSemantics.properties.selected, isTrue);

      expect(selectedSemantics.properties.button, isTrue);

      expect(
        occurrenceSemantics.properties.label,
        contains('Scheduled occurrences'),
      );

      final selectedSurface = tester.widget<Material>(
        find.descendant(
          of: day(selected),
          matching: find.byWidgetPredicate(
            (widget) => widget is Material && widget.shape is StadiumBorder,
          ),
        ),
      );

      final colors = Theme.of(tester.element(day(selected))).colorScheme;

      expect(selectedSurface.color, colors.primaryContainer);

      final shape = selectedSurface.shape! as StadiumBorder;

      expect(shape.side.color, colors.primary);

      expect(shape.side.width, AppSizes.focusedBorderWidth);

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'does not invent occurrence markers for unavailable or empty data',
      (tester) async {
        final date = DateTime(2026, 12, 31);

        for (final dates in <Set<DateTime>?>[null, <DateTime>{}]) {
          await pumpStrip(
            tester,
            AppWeekStrip(
              today: date,
              selectedDate: date,
              occurrenceDates: dates,
              onDateSelected: (_) {},
            ),
          );

          expect(find.byKey(occurrenceMarkerKey), findsNothing);

          expect(
            daySemantics(tester, date).properties.label,
            isNot(contains('Scheduled occurrences')),
          );

          expect(marker(date, todayMarkerKey), findsOneWidget);

          expect(tester.takeException(), isNull);
        }
      },
    );

    testWidgets('selects a date without resetting the scrolling position', (
      tester,
    ) async {
      final anchor = DateTime(2026, 12, 31);
      var selected = anchor;

      final receivedDates = <DateTime>[];

      await pumpStrip(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppWeekStrip(
              today: anchor,
              selectedDate: selected,
              anchorDate: anchor,
              onDateSelected: (date) {
                receivedDates.add(date);

                setState(() {
                  selected = date;
                });
              },
            );
          },
        ),
      );

      final target = DateTime(2027, 1, 1);

      expect(day(target).hitTestable(), findsOneWidget);

      final before = tester.getRect(day(target));

      await tester.tap(day(target));
      await tester.pumpAndSettle();

      expect(receivedDates, [target]);
      expect(selected, target);

      expect(daySemantics(tester, target).properties.selected, isTrue);

      expect(daySemantics(tester, anchor).properties.selected, isFalse);

      expect(tester.getRect(day(target)), before);

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'scrolls continuously backward and forward across months and years',
      (tester) async {
        final anchor = DateTime(2026, 12, 31);

        final receivedDates = <DateTime>[];

        await pumpStrip(
          tester,
          AppWeekStrip(
            today: anchor,
            selectedDate: anchor,
            anchorDate: anchor,
            onDateSelected: receivedDates.add,
          ),
        );

        expect(find.byType(CustomScrollView), findsOneWidget);

        final futureDate = DateTime(2027, 2, 15);

        await scrollToDate(tester, futureDate, delta: 280);

        await tester.tap(day(futureDate));
        await tester.pumpAndSettle();

        expect(receivedDates, [futureDate]);

        final earlierDate = DateTime(2026, 11, 15);

        await scrollToDate(tester, earlierDate, delta: -280);

        await tester.tap(day(earlierDate));
        await tester.pumpAndSettle();

        expect(receivedDates, [futureDate, earlierDate]);

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('uses localized weekday and date labels', (tester) async {
      final date = DateTime(2026, 12, 31);

      await pumpStrip(
        tester,
        AppWeekStrip(today: date, selectedDate: date, onDateSelected: (_) {}),
      );

      final context = tester.element(day(date));

      final localizations = MaterialLocalizations.of(context);

      final weekday = localizations.narrowWeekdays[date.weekday % 7];

      expect(
        find.descendant(of: day(date), matching: find.text(weekday)),
        findsOneWidget,
      );

      expect(
        find.descendant(
          of: day(date),
          matching: find.text(localizations.formatDecimal(date.day)),
        ),
        findsOneWidget,
      );

      expect(
        daySemantics(tester, date).properties.label,
        contains(localizations.formatFullDate(date)),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'supports continuous scrolling with enlarged text in both themes',
      (tester) async {
        final anchor = DateTime(2026, 12, 31);

        for (final mode in [ThemeMode.light, ThemeMode.dark]) {
          final receivedDates = <DateTime>[];

          await pumpStrip(
            tester,
            AppWeekStrip(
              key: ValueKey(mode),
              today: anchor,
              selectedDate: anchor,
              anchorDate: anchor,
              onDateSelected: receivedDates.add,
            ),
            mode: mode,
            size: const Size(320, 640),
            textScale: 2,
          );

          expect(day(anchor).hitTestable(), findsOneWidget);

          final anchorRect = tester.getRect(day(anchor));

          expect(
            anchorRect.width,
            greaterThanOrEqualTo(AppSizes.minTouchTarget),
          );

          expect(
            anchorRect.height,
            greaterThanOrEqualTo(AppSizes.minTouchTarget),
          );

          final laterDate = DateTime(2027, 1, 20);

          await scrollToDate(tester, laterDate, delta: 220);

          await tester.tap(day(laterDate));
          await tester.pumpAndSettle();

          expect(receivedDates, [laterDate]);

          final context = tester.element(find.byType(AppWeekStrip));

          expect(
            Theme.of(context).brightness,
            mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
          );

          expect(tester.takeException(), isNull);
        }
      },
    );
  });
}
