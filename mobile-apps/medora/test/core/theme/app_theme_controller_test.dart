import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme_controller.dart';

void main() {
  group('AppThemeController', () {
    late ProviderContainer container;

    setUp(() {
      container = ProviderContainer();
    });

    tearDown(() {
      container.dispose();
    });

    test('defaults to system appearance', () {
      expect(container.read(appThemeModeProvider), ThemeMode.system);
    });

    test('supports all appearance preferences', () {
      final controller = container.read(appThemeModeProvider.notifier);

      controller.useLightMode();

      expect(container.read(appThemeModeProvider), ThemeMode.light);

      controller.useDarkMode();

      expect(container.read(appThemeModeProvider), ThemeMode.dark);

      controller.useSystemMode();

      expect(container.read(appThemeModeProvider), ThemeMode.system);
    });

    test('updates appearance through the generic setter', () {
      final controller = container.read(appThemeModeProvider.notifier);

      for (final mode in ThemeMode.values) {
        controller.setThemeMode(mode);

        expect(container.read(appThemeModeProvider), mode);
      }
    });

    test('does not notify listeners for unchanged preferences', () {
      final changes = <ThemeMode>[];

      final subscription = container.listen(appThemeModeProvider, (
        previous,
        next,
      ) {
        changes.add(next);
      });

      addTearDown(subscription.close);

      final controller = container.read(appThemeModeProvider.notifier);

      controller.useSystemMode();

      expect(changes, isEmpty);

      controller.useDarkMode();
      controller.useDarkMode();

      expect(changes, [ThemeMode.dark]);

      controller.useLightMode();
      controller.useLightMode();

      expect(changes, [ThemeMode.dark, ThemeMode.light]);
    });
  });
}
