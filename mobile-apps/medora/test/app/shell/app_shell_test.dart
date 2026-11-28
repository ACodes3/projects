import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/app/router/app_routes.dart';
import 'package:medora/app/shell/app_shell.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

import 'package:medora/shared/widgets/navigation/app_bottom_navigation.dart';

void main() {
  const bodyKey = ValueKey('shell-body');
  const navigationKey = ValueKey('shell-navigation');

  Future<void> pumpShell(
    WidgetTester tester, {
    bool showNavigation = true,
    double keyboardInset = 0,
  }) async {
    await tester.binding.setSurfaceSize(const Size(400, 800));

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        themeAnimationDuration: Duration.zero,

        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context).copyWith(
              padding: EdgeInsets.only(bottom: keyboardInset > 0 ? 0 : 24),
              viewPadding: const EdgeInsets.only(bottom: 24),
              viewInsets: EdgeInsets.only(bottom: keyboardInset),
            ),
            child: child!,
          );
        },

        home: AppShell(
          bottomNavigation: showNavigation
              ? const SizedBox(
                  key: navigationKey,
                  height: AppSizes.bottomNavigationMinHeight,
                )
              : null,

          child: const AppPage(
            body: SizedBox.expand(
              key: bodyKey,
              child: Center(child: Text('Feature content')),
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppShell layout', () {
    testWidgets('renders its child without additional navigation', (
      tester,
    ) async {
      await pumpShell(tester, showNavigation: false);

      expect(find.text('Feature content'), findsOneWidget);

      expect(find.byKey(navigationKey), findsNothing);

      expect(find.byType(Scaffold), findsOneWidget);

      final bodyRect = tester.getRect(find.byKey(bodyKey));

      // The original AppPage retains its bottom safe area.
      expect(bodyRect.bottom, 776);

      expect(tester.takeException(), isNull);
    });

    testWidgets('places navigation below the active page', (tester) async {
      await pumpShell(tester);

      final bodyRect = tester.getRect(find.byKey(bodyKey));

      final navigationRect = tester.getRect(find.byKey(navigationKey));

      expect(navigationRect.height, AppSizes.bottomNavigationMinHeight);

      // Navigation respects the system bottom safe area.
      expect(navigationRect.bottom, 776);

      // The bottom safe area is not applied twice.
      expect(bodyRect.bottom, navigationRect.top);

      expect(find.byType(Scaffold), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('hides navigation while the keyboard is visible', (
      tester,
    ) async {
      await pumpShell(tester, keyboardInset: 200);

      expect(find.text('Feature content'), findsOneWidget);

      expect(find.byKey(navigationKey), findsNothing);

      final bodyRect = tester.getRect(find.byKey(bodyKey));

      expect(bodyRect.bottom, 600);

      expect(tester.takeException(), isNull);
    });
  });

  group('AppShell router integration', () {
    testWidgets('launches the dashboard inside the application shell', (
      tester,
    ) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      expect(find.byType(AppShell), findsOneWidget);

      expect(
        find.descendant(
          of: find.byType(AppShell),
          matching: find.byType(DashboardPage),
        ),
        findsOneWidget,
      );

      expect(find.text('Medora'), findsOneWidget);

      expect(find.byType(Scaffold), findsOneWidget);

      final shell = tester.widget<AppShell>(find.byType(AppShell));

      // The production shell now provides bottom navigation.
      expect(shell.bottomNavigation, isNotNull);

      expect(find.byType(AppBottomNavigation), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('keeps route errors outside the application shell', (
      tester,
    ) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final container = ProviderScope.containerOf(
        tester.element(find.byType(MedoraApp)),
        listen: false,
      );

      final router = container.read(appRouterProvider);

      router.go('/invalid-shell-route');

      await tester.pumpAndSettle();

      expect(find.text('Page unavailable'), findsOneWidget);

      expect(find.byType(AppShell), findsNothing);

      expect(find.byType(DashboardPage), findsNothing);

      await tester.tap(find.text('Return to home'));

      await tester.pumpAndSettle();

      expect(find.byType(AppShell), findsOneWidget);

      expect(find.byType(DashboardPage), findsOneWidget);

      expect(router.routeInformationProvider.value.uri.path, AppRoutes.home);

      expect(tester.takeException(), isNull);
    });
  });
}
