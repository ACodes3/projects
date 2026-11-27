import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shadows.dart';

void main() {
  group('AppShadows', () {
    test('defines all required light and dark shadow roles', () {
      final themes = [AppShadows.light, AppShadows.dark];

      for (final theme in themes) {
        expect(theme.subtle, isNotEmpty);
        expect(theme.card, isNotEmpty);
        expect(theme.raised, isNotEmpty);
        expect(theme.floating, isNotEmpty);
        expect(theme.overlay, isNotEmpty);
      }

      expect(AppShadows.none, isEmpty);
    });

    test('uses valid shadow geometry and opacity', () {
      final themes = [AppShadows.light, AppShadows.dark];

      for (final theme in themes) {
        final shadows = [
          ...theme.subtle,
          ...theme.card,
          ...theme.raised,
          ...theme.floating,
          ...theme.overlay,
        ];

        for (final shadow in shadows) {
          expect(shadow.blurRadius, greaterThanOrEqualTo(0));
          expect(shadow.color.a, greaterThan(0));
          expect(shadow.color.a, lessThan(1));
          expect(shadow.offset.dx, 0);
          expect(shadow.offset.dy, greaterThanOrEqualTo(0));
        }
      }
    });

    test('increases shadow depth for elevated surfaces', () {
      final themes = [AppShadows.light, AppShadows.dark];

      for (final theme in themes) {
        final shadows = [
          theme.subtle.first,
          theme.card.first,
          theme.raised.first,
          theme.floating.first,
          theme.overlay.first,
        ];

        for (var index = 1; index < shadows.length; index++) {
          expect(
            shadows[index].blurRadius,
            greaterThan(shadows[index - 1].blurRadius),
          );

          expect(
            shadows[index].offset.dy,
            greaterThan(shadows[index - 1].offset.dy),
          );
        }
      }
    });

    test('dark shadows have stronger opacity than light shadows', () {
      expect(
        AppShadows.dark.card.first.color.a,
        greaterThan(AppShadows.light.card.first.color.a),
      );

      expect(
        AppShadows.dark.floating.first.color.a,
        greaterThan(AppShadows.light.floating.first.color.a),
      );

      expect(
        AppShadows.dark.overlay.first.color.a,
        greaterThan(AppShadows.light.overlay.first.color.a),
      );
    });

    test('copyWith preserves unspecified shadow roles', () {
      final original = AppShadows.light;

      final updated = original.copyWith(card: AppShadows.none);

      expect(updated.card, isEmpty);
      expect(updated.subtle, original.subtle);
      expect(updated.raised, original.raised);
      expect(updated.floating, original.floating);
      expect(updated.overlay, original.overlay);

      expect(original.card, isNotEmpty);
    });

    test('lerp interpolates between light and dark shadows', () {
      final light = AppShadows.light;
      final dark = AppShadows.dark;

      final midpoint = light.lerp(dark, 0.5);

      expect(midpoint.card, BoxShadow.lerpList(light.card, dark.card, 0.5));

      expect(
        midpoint.floating,
        BoxShadow.lerpList(light.floating, dark.floating, 0.5),
      );

      expect(light.lerp(dark, 0).card, light.card);
      expect(light.lerp(dark, 1).card, dark.card);
      expect(light.lerp(null, 0.5), same(light));
    });
  });
}
