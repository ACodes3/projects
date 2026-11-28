import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/app/router/app_routes.dart';
import 'package:medora/app/shell/app_shell.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/profile/presentation/pages/profile_page.dart';
import 'package:medora/features/records/presentation/pages/records_page.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';

void main() {
  const destinations = [
    (
      name: AppRoutes.homeName,
      path: AppRoutes.home,
      pageType: DashboardPage,
      label: 'Medora',
      index: 0,
    ),
    (
      name: AppRoutes.medicationsName,
      path: AppRoutes.medications,
      pageType: MedicationsPage,
      label: 'Medications',
      index: 1,
    ),
    (
      name: AppRoutes.scheduleName,
      path: AppRoutes.schedule,
      pageType: SchedulePage,
      label: 'Schedule',
      index: 2,
    ),
    (
      name: AppRoutes.recordsName,
      path: AppRoutes.records,
      pageType: RecordsPage,
      label: 'Records',
      index: 3,
    ),
    (
      name: AppRoutes.profileName,
      path: AppRoutes.profile,
      pageType: ProfilePage,
      label: 'Profile',
      index: 4,
    ),
  ];

  Future<GoRouter> pumpApp(WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

    await tester.pumpAndSettle();

    final container = ProviderScope.containerOf(
      tester.element(find.byType(MedoraApp)),
      listen: false,
    );

    return container.read(appRouterProvider);
  }

  StatefulNavigationShell activeNavigationShell(WidgetTester tester) {
    return tester.widget<StatefulNavigationShell>(
      find.byType(StatefulNavigationShell),
    );
  }

  group('Medora primary navigation routes', () {
    for (final destination in destinations) {
      testWidgets('navigates to ${destination.name} using its route name', (
        tester,
      ) async {
        final router = await pumpApp(tester);

        router.goNamed(destination.name);

        await tester.pumpAndSettle();

        expect(find.byType(destination.pageType), findsOneWidget);

        expect(
          find.descendant(
            of: find.byType(destination.pageType),
            matching: find.text(destination.label),
          ),
          findsOneWidget,
        );

        expect(
          router.routeInformationProvider.value.uri.path,
          destination.path,
        );

        expect(activeNavigationShell(tester).currentIndex, destination.index);

        expect(find.byType(AppShell), findsOneWidget);

        expect(find.byType(Scaffold), findsOneWidget);

        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('supports navigation using every primary route path', (
      tester,
    ) async {
      final router = await pumpApp(tester);

      // Navigate in reverse order to exercise branch switching.
      for (final destination in destinations.reversed) {
        router.go(destination.path);

        await tester.pumpAndSettle();

        expect(find.byType(destination.pageType), findsOneWidget);

        expect(activeNavigationShell(tester).currentIndex, destination.index);

        expect(
          router.routeInformationProvider.value.uri.path,
          destination.path,
        );

        expect(find.byType(AppShell), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('recovers from invalid routes outside the home branch', (
      tester,
    ) async {
      final router = await pumpApp(tester);

      router.goNamed(AppRoutes.recordsName);

      await tester.pumpAndSettle();

      expect(find.byType(RecordsPage), findsOneWidget);

      router.go('/invalid-primary-destination');

      await tester.pumpAndSettle();

      expect(find.text('Page unavailable'), findsOneWidget);

      expect(find.byType(AppShell), findsNothing);

      await tester.tap(find.text('Return to home'));

      await tester.pumpAndSettle();

      expect(find.byType(DashboardPage), findsOneWidget);

      expect(activeNavigationShell(tester).currentIndex, 0);

      expect(router.routeInformationProvider.value.uri.path, AppRoutes.home);

      expect(tester.takeException(), isNull);
    });
  });
}
