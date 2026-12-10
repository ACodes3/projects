import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_destination.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_as_needed_card.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_medication_cards.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_quick_action.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_quick_actions.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_scheduled_card.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_treatment_overview.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/medications/presentation/widgets/filters/medications_filters.dart';
import 'package:medora/features/medications/presentation/widgets/header/medications_header.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card.dart';
import 'package:medora/features/medications/presentation/widgets/medication_list/medication_list_empty_state.dart';
import 'package:medora/features/medications/presentation/widgets/medication_list/medications_list.dart';
import 'package:medora/features/medications/presentation/widgets/overview/medications_overview.dart';
import 'package:medora/features/medications/presentation/widgets/search/medications_search.dart';
import 'package:medora/features/profile/presentation/pages/profile_page.dart';
import 'package:medora/features/records/presentation/pages/records_page.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/features/schedule/presentation/widgets/calendar/schedule_month_switcher.dart';
import 'package:medora/features/schedule/presentation/widgets/header/schedule_header.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_overview_card.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';
import 'package:medora/shared/widgets/navigation/app_bottom_navigation.dart';

void main() {
  const destinations = [
    (
      destination: AppDestination.home,
      page: DashboardPage(),
      title: 'Medora',
      subtitle: null,
      contentTitle: 'Treatment overview',
    ),
    (
      destination: AppDestination.medications,
      page: MedicationsPage(),
      title: 'Medications',
      subtitle: null,
      contentTitle: 'Your medications',
    ),
    (
      destination: AppDestination.schedule,
      page: SchedulePage(),
      title: 'Schedule',
      subtitle: null,
      contentTitle: 'Your treatment schedule',
    ),
    (
      destination: AppDestination.records,
      page: RecordsPage(),
      title: 'Records',
      subtitle: 'Your health information in one place',
      contentTitle: 'Your health records',
    ),
    (
      destination: AppDestination.profile,
      page: ProfilePage(),
      title: 'Profile',
      subtitle: 'Manage your profiles and preferences',
      contentTitle: 'Your personal space',
    ),
  ];

  Future<ProviderContainer> pumpApp(WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

    await tester.pumpAndSettle();

    return ProviderScope.containerOf(
      tester.element(find.byType(MedoraApp)),
      listen: false,
    );
  }

  Future<void> setScreenSize(WidgetTester tester, Size size) async {
    await tester.binding.setSurfaceSize(size);

    addTearDown(() => tester.binding.setSurfaceSize(null));
  }

  Finder dashboardContent(Finder matching) {
    return find.descendant(of: find.byType(DashboardPage), matching: matching);
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('Primary destination page foundations', () {
    for (final item in destinations) {
      testWidgets('${item.destination.name} uses the shared page layout', (
        tester,
      ) async {
        final container = await pumpApp(tester);
        final router = container.read(appRouterProvider);

        router.goNamed(item.destination.routeName);
        await tester.pumpAndSettle();

        final pageFinder = find.byType(item.page.runtimeType);

        expect(pageFinder, findsOneWidget);

        Finder withinPage(Finder matching) {
          return find.descendant(of: pageFinder, matching: matching);
        }

        expect(withinPage(find.byType(AppDestinationPage)), findsOneWidget);

        expect(withinPage(find.byType(AppPage)), findsOneWidget);

        expect(withinPage(find.byType(AppContent)), findsOneWidget);

        final headerFinder = withinPage(find.byType(AppPageHeader));

        expect(headerFinder, findsOneWidget);

        final header = tester.widget<AppPageHeader>(headerFinder);

        expect(header.title, item.title);
        expect(header.subtitle, item.subtitle);

        expect(withinPage(find.text(item.title)), findsOneWidget);

        final subtitle = item.subtitle;

        if (subtitle != null) {
          expect(withinPage(find.text(subtitle)), findsOneWidget);
        }

        expect(withinPage(find.text(item.contentTitle)), findsOneWidget);

        final pageTheme = Theme.of(tester.element(headerFinder));

        final navigationTheme = Theme.of(
          tester.element(find.byType(AppBottomNavigation)),
        );

        expect(pageTheme.textTheme, navigationTheme.textTheme);

        expect(header.compact, item.destination == AppDestination.home);

        expect(
          header.centered,
          item.destination == AppDestination.medications ||
              item.destination == AppDestination.schedule,
        );

        if (item.destination == AppDestination.home) {
          expect(
            withinPage(find.text('Your personal health companion')),
            findsNothing,
          );

          expect(withinPage(find.text('Your schedule')), findsOneWidget);

          expect(withinPage(find.byType(AppWeekStrip)), findsOneWidget);

          expect(
            withinPage(find.byType(DashboardMedicationCards)),
            findsOneWidget,
          );

          expect(
            withinPage(find.byType(DashboardScheduledCard)),
            findsOneWidget,
          );

          expect(
            withinPage(find.byType(DashboardAsNeededCard)),
            findsOneWidget,
          );

          expect(withinPage(find.byType(AppOverviewCard)), findsNWidgets(2));

          expect(
            withinPage(find.byType(DashboardQuickActions)),
            findsOneWidget,
          );

          expect(
            withinPage(find.byType(DashboardQuickAction)),
            findsNWidgets(3),
          );

          expect(
            withinPage(find.byType(DashboardTreatmentOverview)),
            findsOneWidget,
          );

          expect(withinPage(find.byType(AppEmptyState)), findsNothing);

          expect(
            withinPage(find.text('No treatment data yet')),
            findsOneWidget,
          );

          expect(withinPage(find.byTooltip('Notifications')), findsOneWidget);
        } else if (item.destination == AppDestination.medications) {
          expect(withinPage(find.byType(MedicationsHeader)), findsOneWidget);

          expect(withinPage(find.byType(MedicationsSearch)), findsOneWidget);

          expect(withinPage(find.byType(MedicationsFilters)), findsOneWidget);

          expect(withinPage(find.byType(MedicationsOverview)), findsOneWidget);

          final listFinder = withinPage(find.byType(MedicationsList));

          expect(listFinder, findsOneWidget);

          final list = tester.widget<MedicationsList>(listFinder);

          expect(list.items, isNull);
          expect(list.filter, MedicationListFilter.all);
          expect(list.searchQuery, isEmpty);

          expect(
            withinPage(find.byType(MedicationListEmptyState)),
            findsOneWidget,
          );

          expect(withinPage(find.byType(MedicationCard)), findsNothing);

          expect(withinPage(find.byType(AppEmptyState)), findsNothing);

          expect(withinPage(find.byType(AppCard)), findsOneWidget);

          expect(
            withinPage(find.text('Medication data unavailable')),
            findsOneWidget,
          );

          expect(
            withinPage(find.text('Manage your medications and treatments')),
            findsNothing,
          );

          expect(
            withinPage(find.byTooltip('Filter medications')),
            findsOneWidget,
          );

          expect(withinPage(find.byTooltip('Add medication')), findsOneWidget);
        } else if (item.destination == AppDestination.schedule) {
          final scheduleHeaderFinder = withinPage(find.byType(ScheduleHeader));

          expect(scheduleHeaderFinder, findsOneWidget);

          final scheduleHeader = tester.widget<ScheduleHeader>(
            scheduleHeaderFinder,
          );

          expect(scheduleHeader.onMonthViewTap, isNull);

          final monthSwitcherFinder = withinPage(
            find.byType(ScheduleMonthSwitcher),
          );

          expect(monthSwitcherFinder, findsOneWidget);

          final switcher = tester.widget<ScheduleMonthSwitcher>(
            monthSwitcherFinder,
          );

          final localizations = MaterialLocalizations.of(
            tester.element(monthSwitcherFinder),
          );

          expect(
            withinPage(
              find.text(localizations.formatMonthYear(switcher.selectedDate)),
            ),
            findsOneWidget,
          );

          expect(
            withinPage(
              find.text(localizations.formatFullDate(switcher.selectedDate)),
            ),
            findsOneWidget,
          );

          expect(
            withinPage(find.text('Organize your daily treatment')),
            findsNothing,
          );

          for (final tooltip in [
            'Open month view',
            'Go to today',
            'Previous month',
            'Next month',
          ]) {
            expect(withinPage(find.byTooltip(tooltip)), findsOneWidget);
          }

          expect(withinPage(find.byType(AppCard)), findsNWidgets(2));

          expect(withinPage(find.byType(AppEmptyState)), findsOneWidget);
        } else {
          expect(withinPage(find.byType(AppCard)), findsOneWidget);

          expect(withinPage(find.byType(AppEmptyState)), findsOneWidget);
        }

        expect(find.byType(Scaffold), findsOneWidget);

        final navigation = tester.widget<AppBottomNavigation>(
          find.byType(AppBottomNavigation),
        );

        expect(navigation.selectedIndex, item.destination.index);

        expect(
          router.routeInformationProvider.value.uri.path,
          item.destination.path,
        );

        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      await setScreenSize(tester, const Size(320, 640));

      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        for (final item in destinations) {
          await tester.pumpWidget(
            MaterialApp(
              theme: AppTheme.light,
              darkTheme: AppTheme.dark,
              themeMode: mode,
              themeAnimationDuration: Duration.zero,

              builder: (context, child) {
                return MediaQuery(
                  data: MediaQuery.of(context)
                      .copyWith(textScaler: const TextScaler.linear(2)),
                  child: child!,
                );
              },

              home: item.page,
            ),
          );

          await tester.pumpAndSettle();

          final headerFinder = find.byType(AppPageHeader);

          expect(headerFinder, findsOneWidget);

          final context = tester.element(headerFinder);

          expect(
            Theme.of(context).brightness,
            mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
          );

          expect(find.text(item.title), findsOneWidget);

          final subtitle = item.subtitle;

          if (subtitle != null) {
            expect(find.text(subtitle), findsOneWidget);
          }

          final contentFinder = find.text(item.contentTitle);

          expect(contentFinder, findsOneWidget);

          expect(
            find.byWidgetPredicate(
              (widget) =>
                  widget is SingleChildScrollView &&
                  widget.scrollDirection == Axis.vertical,
            ),
            findsOneWidget,
          );

          await tester.ensureVisible(contentFinder);
          await tester.pumpAndSettle();

          expect(contentFinder.hitTestable(), findsOneWidget);

          expect(tester.takeException(), isNull);
        }
      }
    });
  });

  group('Dashboard visual foundations', () {
    testWidgets('calendar displays consecutive dates across year boundaries', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          themeAnimationDuration: Duration.zero,
          home: AppPage(
            body: AppContent(
              child: AppWeekStrip(today: DateTime(2026, 12, 31)),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();

      final calendar = find.byType(AppWeekStrip);

      expect(calendar, findsOneWidget);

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

      final todaySemantics = find.descendant(
        of: calendar,
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is Semantics &&
              (widget.properties.label?.startsWith('Today, ') ?? false),
        ),
      );

      expect(todaySemantics, findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('paired medication cards have equal dimensions', (
      tester,
    ) async {
      await setScreenSize(tester, const Size(400, 800));

      await pumpApp(tester);

      final scheduledFinder = find.byType(DashboardScheduledCard);

      final asNeededFinder = find.byType(DashboardAsNeededCard);

      expect(scheduledFinder, findsOneWidget);
      expect(asNeededFinder, findsOneWidget);

      final scheduledRect = tester.getRect(scheduledFinder);

      final asNeededRect = tester.getRect(asNeededFinder);

      expect(scheduledRect.top, closeTo(asNeededRect.top, 0.1));

      expect(scheduledRect.height, closeTo(asNeededRect.height, 0.1));

      expect(scheduledRect.width, closeTo(asNeededRect.width, 0.1));

      expect(scheduledRect.right, lessThan(asNeededRect.left));

      expect(tester.takeException(), isNull);
    });

    testWidgets('medication cards open their respective destinations', (
      tester,
    ) async {
      await setScreenSize(tester, const Size(400, 800));

      final container = await pumpApp(tester);
      final router = container.read(appRouterProvider);

      await tapVisible(
        tester,
        find.descendant(
          of: find.byType(DashboardScheduledCard),
          matching: find.text('Scheduled'),
        ),
      );

      expect(find.byType(SchedulePage), findsOneWidget);

      expect(
        router.routeInformationProvider.value.uri.path,
        AppDestination.schedule.path,
      );

      router.goNamed(AppDestination.home.routeName);
      await tester.pumpAndSettle();

      await tapVisible(
        tester,
        find.descendant(
          of: find.byType(DashboardAsNeededCard),
          matching: find.text('As needed'),
        ),
      );

      expect(find.byType(MedicationsPage), findsOneWidget);

      expect(
        router.routeInformationProvider.value.uri.path,
        AppDestination.medications.path,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'quick actions navigate correctly and download is unavailable',
      (tester) async {
        await setScreenSize(tester, const Size(400, 800));

        final container = await pumpApp(tester);
        final router = container.read(appRouterProvider);

        const actions = [
          (
            label: 'Documents',
            destination: AppDestination.records,
            pageType: RecordsPage,
          ),
          (
            label: 'Plans',
            destination: AppDestination.schedule,
            pageType: SchedulePage,
          ),
        ];

        for (final action in actions) {
          router.goNamed(AppDestination.home.routeName);

          await tester.pumpAndSettle();

          await tapVisible(tester, dashboardContent(find.text(action.label)));

          expect(find.byType(action.pageType), findsOneWidget);

          expect(
            router.routeInformationProvider.value.uri.path,
            action.destination.path,
          );

          expect(tester.takeException(), isNull);
        }

        router.goNamed(AppDestination.home.routeName);

        await tester.pumpAndSettle();

        final downloadFinder = find.byWidgetPredicate(
          (widget) =>
              widget is DashboardQuickAction && widget.label == 'Download',
        );

        expect(downloadFinder, findsOneWidget);

        final download = tester.widget<DashboardQuickAction>(downloadFinder);

        expect(download.onTap, isNull);

        expect(find.byTooltip('Download is not available yet'), findsOneWidget);

        await tapVisible(tester, dashboardContent(find.text('Download')));

        expect(find.byType(DashboardPage), findsOneWidget);

        expect(
          router.routeInformationProvider.value.uri.path,
          AppDestination.home.path,
        );

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('profile capsule opens the profile page', (tester) async {
      final container = await pumpApp(tester);
      final router = container.read(appRouterProvider);

      await tapVisible(tester, dashboardContent(find.text('Medora')));

      expect(find.byType(ProfilePage), findsOneWidget);

      expect(
        router.routeInformationProvider.value.uri.path,
        AppDestination.profile.path,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('notifications action displays its availability message', (
      tester,
    ) async {
      await pumpApp(tester);

      await tester.tap(find.byTooltip('Notifications'));

      await tester.pumpAndSettle();

      expect(find.text('Notifications'), findsOneWidget);

      expect(
        find.text(
          'Medication reminders will be available '
          'when notifications are implemented.',
        ),
        findsOneWidget,
      );

      await tester.tap(find.text('Close'));

      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsNothing);

      expect(find.byType(DashboardPage), findsOneWidget);

      expect(tester.takeException(), isNull);
    });
  });
}
