import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/features/schedule/presentation/widgets/calendar/schedule_month_switcher.dart';
import 'package:medora/features/schedule/presentation/widgets/header/schedule_header.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

void main() {
  Future<void> pumpWidget(
    WidgetTester tester,
    Widget home, {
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

        home: home,
      ),
    );

    await tester.pumpAndSettle();
  }

  Future<void> tapAction(WidgetTester tester, String tooltip) async {
    final finder = find.byTooltip(tooltip);

    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  DateTime selectedDate(WidgetTester tester) {
    return tester
        .widget<ScheduleMonthSwitcher>(find.byType(ScheduleMonthSwitcher))
        .selectedDate;
  }

  group('ScheduleHeader', () {
    testWidgets('renders centered header and independent actions', (
      tester,
    ) async {
      var todayCalls = 0;
      var monthViewCalls = 0;

      await pumpWidget(
        tester,
        AppPage(
          body: AppContent(
            child: ScheduleHeader(
              onTodayTap: () {
                todayCalls++;
              },
              onMonthViewTap: () {
                monthViewCalls++;
              },
            ),
          ),
        ),
      );

      final header = tester.widget<AppPageHeader>(find.byType(AppPageHeader));

      expect(header.title, 'Schedule');
      expect(header.subtitle, isNull);
      expect(header.centered, isTrue);
      expect(header.compact, isFalse);

      expect(find.byType(AppCircularIconButton), findsNWidgets(2));

      await tapAction(tester, 'Go to today');

      expect(todayCalls, 1);
      expect(monthViewCalls, 0);

      await tapAction(tester, 'Open month view');

      expect(todayCalls, 1);
      expect(monthViewCalls, 1);

      expect(tester.takeException(), isNull);
    });

    testWidgets('keeps month view disabled until connected', (tester) async {
      await pumpWidget(
        tester,
        SchedulePage(initialDate: DateTime(2026, 12, 11)),
      );

      final monthButtonFinder = find.byWidgetPredicate(
        (widget) =>
            widget is AppCircularIconButton &&
            widget.tooltip == 'Open month view',
      );

      expect(monthButtonFinder, findsOneWidget);

      final monthButton = tester.widget<AppCircularIconButton>(
        monthButtonFinder,
      );

      expect(monthButton.onPressed, isNull);

      final todayButtonFinder = find.byWidgetPredicate(
        (widget) =>
            widget is AppCircularIconButton && widget.tooltip == 'Go to today',
      );

      final todayButton = tester.widget<AppCircularIconButton>(
        todayButtonFinder,
      );

      expect(todayButton.onPressed, isNotNull);
      expect(tester.takeException(), isNull);
    });
  });

  group('ScheduleMonthSwitcher', () {
    testWidgets('renders localized dates and independent month actions', (
      tester,
    ) async {
      var previousCalls = 0;
      var nextCalls = 0;

      final date = DateTime(2026, 12, 11);

      await pumpWidget(
        tester,
        AppPage(
          body: AppContent(
            child: ScheduleMonthSwitcher(
              selectedDate: date,
              onPreviousMonth: () {
                previousCalls++;
              },
              onNextMonth: () {
                nextCalls++;
              },
            ),
          ),
        ),
      );

      final context = tester.element(find.byType(ScheduleMonthSwitcher));

      final localizations = MaterialLocalizations.of(context);

      expect(find.text(localizations.formatMonthYear(date)), findsOneWidget);

      expect(find.text(localizations.formatFullDate(date)), findsOneWidget);

      await tapAction(tester, 'Previous month');

      expect(previousCalls, 1);
      expect(nextCalls, 0);

      await tapAction(tester, 'Next month');

      expect(previousCalls, 1);
      expect(nextCalls, 1);

      expect(tester.takeException(), isNull);
    });
  });

  group('SchedulePage calendar navigation', () {
    testWidgets(
      'normalizes dates and handles short months, leap years and year boundaries',
      (tester) async {
        final cases = [
          (
            start: DateTime(2026, 1, 31, 14, 30),
            action: 'Next month',
            expected: DateTime(2026, 2, 28),
          ),
          (
            start: DateTime(2028, 1, 31),
            action: 'Next month',
            expected: DateTime(2028, 2, 29),
          ),
          (
            start: DateTime(2026, 3, 31),
            action: 'Previous month',
            expected: DateTime(2026, 2, 28),
          ),
          (
            start: DateTime(2026, 12, 15),
            action: 'Next month',
            expected: DateTime(2027, 1, 15),
          ),
          (
            start: DateTime(2026, 1, 15),
            action: 'Previous month',
            expected: DateTime(2025, 12, 15),
          ),
        ];

        for (final item in cases) {
          await pumpWidget(
            tester,
            SchedulePage(key: ValueKey(item.start), initialDate: item.start),
          );

          expect(selectedDate(tester), DateUtils.dateOnly(item.start));

          await tapAction(tester, item.action);

          expect(selectedDate(tester), item.expected);

          final context = tester.element(find.byType(ScheduleMonthSwitcher));

          final localizations = MaterialLocalizations.of(context);

          expect(
            find.text(localizations.formatMonthYear(item.expected)),
            findsOneWidget,
          );

          expect(
            find.text(localizations.formatFullDate(item.expected)),
            findsOneWidget,
          );

          expect(tester.takeException(), isNull);
        }
      },
    );

    testWidgets('today action returns to the current local date', (
      tester,
    ) async {
      await pumpWidget(
        tester,
        SchedulePage(initialDate: DateTime(2020, 1, 15)),
      );

      final before = DateUtils.dateOnly(DateTime.now());

      await tapAction(tester, 'Go to today');

      final after = DateUtils.dateOnly(DateTime.now());

      expect(selectedDate(tester), anyOf(before, after));

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpWidget(
          tester,
          SchedulePage(initialDate: DateTime(2026, 12, 11)),
          mode: mode,
          size: const Size(320, 640),
          textScale: 2,
        );

        expect(find.byType(ScheduleHeader), findsOneWidget);

        expect(find.byType(ScheduleMonthSwitcher), findsOneWidget);

        for (final tooltip in ['Previous month', 'Next month', 'Go to today']) {
          final finder = find.byTooltip(tooltip);

          await tester.ensureVisible(finder);
          await tester.pumpAndSettle();

          expect(finder.hitTestable(), findsOneWidget);
        }

        final context = tester.element(find.byType(ScheduleMonthSwitcher));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
