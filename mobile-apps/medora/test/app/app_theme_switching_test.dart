import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/core/theme/app_colors.dart';
import 'package:medora/core/theme/app_theme_controller.dart';

void main() {
  group('Medora theme switching', () {
    testWidgets('changes appearance without recreating the router', (
      tester,
    ) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final container = ProviderScope.containerOf(
        tester.element(find.byType(MedoraApp)),
        listen: false,
      );

      final controller = container.read(appThemeModeProvider.notifier);

      final originalRouter = container.read(appRouterProvider);

      controller.useDarkMode();

      await tester.pumpAndSettle();

      var context = tester.element(find.byType(Scaffold));

      expect(Theme.of(context).brightness, Brightness.dark);

      expect(
        Theme.of(context).scaffoldBackgroundColor,
        AppColors.darkBackground,
      );

      expect(container.read(appRouterProvider), same(originalRouter));

      controller.useLightMode();

      await tester.pumpAndSettle();

      context = tester.element(find.byType(Scaffold));

      expect(Theme.of(context).brightness, Brightness.light);

      expect(
        Theme.of(context).scaffoldBackgroundColor,
        AppColors.lightBackground,
      );

      expect(container.read(appRouterProvider), same(originalRouter));

      expect(find.text('Medora'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('manual appearance overrides the system preference', (
      tester,
    ) async {
      final dispatcher = tester.binding.platformDispatcher;

      addTearDown(dispatcher.clearPlatformBrightnessTestValue);

      dispatcher.platformBrightnessTestValue = Brightness.dark;

      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final container = ProviderScope.containerOf(
        tester.element(find.byType(MedoraApp)),
        listen: false,
      );

      final controller = container.read(appThemeModeProvider.notifier);

      Brightness activeBrightness() {
        final context = tester.element(find.byType(Scaffold));

        return Theme.of(context).brightness;
      }

      // Initially follows the dark system appearance.
      expect(activeBrightness(), Brightness.dark);

      // Manual light mode overrides the system.
      controller.useLightMode();

      await tester.pumpAndSettle();

      expect(activeBrightness(), Brightness.light);

      // Restore automatic appearance.
      controller.useSystemMode();

      await tester.pumpAndSettle();

      expect(activeBrightness(), Brightness.dark);

      // Verify that subsequent system changes are respected.
      dispatcher.platformBrightnessTestValue = Brightness.light;

      await tester.pumpAndSettle();

      expect(activeBrightness(), Brightness.light);

      // Manual dark mode overrides a light system.
      controller.useDarkMode();

      await tester.pumpAndSettle();

      expect(activeBrightness(), Brightness.dark);
      expect(tester.takeException(), isNull);
    });
  });
}
