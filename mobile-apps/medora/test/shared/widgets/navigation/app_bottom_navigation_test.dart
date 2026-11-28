import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/app/router/app_routes.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_theme_controller.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/profile/presentation/pages/profile_page.dart';
import 'package:medora/features/records/presentation/pages/records_page.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';
import 'package:medora/shared/widgets/navigation/app_bottom_navigation.dart';

void main() {
  const destinations = [
    (label: 'Home', path: AppRoutes.home, pageType: DashboardPage),
    (label: 'Meds', path: AppRoutes.medications, pageType: MedicationsPage),
    (label: 'Schedule', path: AppRoutes.schedule, pageType: SchedulePage),
    (label: 'Records', path: AppRoutes.records, pageType: RecordsPage),
    (label: 'Profile', path: AppRoutes.profile, pageType: ProfilePage),
  ];

  const surfaceKey = ValueKey('app-bottom-navigation-surface');

  Future<ProviderContainer> pumpApp(
    WidgetTester tester, {
    Size screenSize = const Size(400, 800),
  }) async {
    await tester.binding.setSurfaceSize(screenSize);

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

    await tester.pumpAndSettle();

    return ProviderScope.containerOf(
      tester.element(find.byType(MedoraApp)),
      listen: false,
    );
  }

  AppBottomNavigation activeNavigationBar(WidgetTester tester) {
    return tester.widget<AppBottomNavigation>(find.byType(AppBottomNavigation));
  }

  Finder navigationLabel(String label) {
    return find.descendant(
      of: find.byType(AppBottomNavigation),
      matching: find.text(label),
    );
  }

  Finder navigationIndicator(int index) {
    return find.byKey(ValueKey('app-navigation-indicator-$index'));
  }

  group('AppBottomNavigation', () {
    testWidgets('renders all five primary destinations', (tester) async {
      await pumpApp(tester);

      expect(find.byType(AppBottomNavigation), findsOneWidget);

      final bar = activeNavigationBar(tester);

      expect(bar.destinations.length, 5);
      expect(bar.selectedIndex, 0);

      for (final destination in destinations) {
        expect(navigationLabel(destination.label), findsOneWidget);
      }

      expect(find.byKey(surfaceKey), findsOneWidget);

      expect(
        tester.getSize(find.byKey(surfaceKey)).height,
        greaterThanOrEqualTo(AppSizes.bottomNavigationMinHeight),
      );

      expect(find.byType(DashboardPage), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('switches between every primary destination', (tester) async {
      final container = await pumpApp(tester);

      final router = container.read(appRouterProvider);

      for (final index in [1, 2, 3, 4, 0]) {
        final destination = destinations[index];

        await tester.tap(navigationLabel(destination.label));

        await tester.pumpAndSettle();

        expect(activeNavigationBar(tester).selectedIndex, index);

        expect(find.byType(destination.pageType), findsOneWidget);

        expect(
          router.routeInformationProvider.value.uri.path,
          destination.path,
        );

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('reflects programmatic route changes', (tester) async {
      final container = await pumpApp(tester);

      final router = container.read(appRouterProvider);

      router.goNamed(AppRoutes.profileName);

      await tester.pumpAndSettle();

      expect(activeNavigationBar(tester).selectedIndex, 4);

      expect(find.byType(ProfilePage), findsOneWidget);

      router.goNamed(AppRoutes.scheduleName);

      await tester.pumpAndSettle();

      expect(activeNavigationBar(tester).selectedIndex, 2);

      expect(find.byType(SchedulePage), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses theme colors and responsive geometry', (tester) async {
      final container = await pumpApp(tester, screenSize: const Size(320, 640));

      final controller = container.read(appThemeModeProvider.notifier);

      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        controller.setThemeMode(mode);

        await tester.pumpAndSettle();

        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        final surface = tester.widget<Material>(find.byKey(surfaceKey));

        expect(surface.color, theme.colorScheme.surface);

        final shape = surface.shape as RoundedRectangleBorder;

        expect(shape.borderRadius, AppShapes.largeCardRadius);

        expect(shape.side.color, theme.colorScheme.outlineVariant);

        expect(surface.elevation, 0);

        final selectedIndicator = tester.widget<AnimatedContainer>(
          navigationIndicator(0),
        );

        final selectedDecoration =
            selectedIndicator.decoration as ShapeDecoration;

        expect(selectedDecoration.color, theme.colorScheme.primaryContainer);

        final unselectedIndicator = tester.widget<AnimatedContainer>(
          navigationIndicator(1),
        );

        final unselectedDecoration =
            unselectedIndicator.decoration as ShapeDecoration;

        expect(unselectedDecoration.color, Colors.transparent);

        final rect = tester.getRect(find.byKey(surfaceKey));

        expect(rect.left, AppSpacing.navigationHorizontalMargin);

        expect(rect.right, 320 - AppSpacing.navigationHorizontalMargin);

        expect(
          rect.height,
          greaterThanOrEqualTo(AppSizes.bottomNavigationMinHeight),
        );

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('preserves the active page when navigation is hidden', (
      tester,
    ) async {
      addTearDown(tester.view.resetViewInsets);

      final container = await pumpApp(tester);

      final router = container.read(appRouterProvider);

      router.goNamed(AppRoutes.medicationsName);

      await tester.pumpAndSettle();

      final pageElement = tester.element(find.byType(MedicationsPage));

      expect(find.byType(AppBottomNavigation), findsOneWidget);

      // Simulate the software keyboard opening.
      tester.view.viewInsets = const FakeViewPadding(bottom: 200);

      await tester.pumpAndSettle();

      expect(find.byType(AppBottomNavigation), findsNothing);

      expect(tester.element(find.byType(MedicationsPage)), same(pageElement));

      // Simulate closing the software keyboard.
      tester.view.resetViewInsets();

      await tester.pumpAndSettle();

      expect(find.byType(AppBottomNavigation), findsOneWidget);

      expect(tester.element(find.byType(MedicationsPage)), same(pageElement));

      expect(activeNavigationBar(tester).selectedIndex, 1);

      expect(
        router.routeInformationProvider.value.uri.path,
        AppRoutes.medications,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses the custom capsule icon for medications', (tester) async {
      await pumpApp(tester);

      final pillFinder = find.descendant(
        of: find.byType(AppBottomNavigation),
        matching: find.byType(AppPillIcon),
      );

      expect(pillFinder, findsOneWidget);

      var pill = tester.widget<AppPillIcon>(pillFinder);

      // The unselected capsule is outlined.
      expect(pill.filled, isFalse);

      expect(
        tester.getSize(pillFinder),
        Size.square(AppSizes.navigationIconSize),
      );

      // Selecting Meds activates the filled capsule.
      await tester.tap(navigationLabel('Meds'));
      await tester.pumpAndSettle();

      pill = tester.widget<AppPillIcon>(pillFinder);

      expect(pill.filled, isTrue);

      expect(activeNavigationBar(tester).selectedIndex, 1);

      expect(find.byType(MedicationsPage), findsOneWidget);

      // Returning to Home restores the outlined capsule.
      await tester.tap(navigationLabel('Home'));
      await tester.pumpAndSettle();

      pill = tester.widget<AppPillIcon>(pillFinder);

      expect(pill.filled, isFalse);
      expect(tester.takeException(), isNull);
    });
  });
}
