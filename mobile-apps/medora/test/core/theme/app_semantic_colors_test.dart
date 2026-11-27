import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_colors.dart';
import 'package:medora/core/theme/app_semantic_colors.dart';

import 'app_color_schemes_test.dart' show contrastRatio;

void main() {
  group('AppSemanticColors', () {
    test('defines the intended semantic colors', () {
      expect(AppSemanticColors.light.success, AppColors.success);

      expect(AppSemanticColors.light.warning, AppColors.warning);

      expect(AppSemanticColors.dark.success, AppColors.darkSuccess);

      expect(AppSemanticColors.dark.warning, AppColors.darkWarning);
    });

    test('copyWith preserves unspecified color values', () {
      const original = AppSemanticColors.light;

      final updated = original.copyWith(success: AppColors.primaryDark);

      expect(updated.success, AppColors.primaryDark);
      expect(updated.warning, original.warning);
      expect(updated.information, original.information);
      expect(updated.neutral, original.neutral);
      expect(updated.mutedText, original.mutedText);
      expect(original.success, AppColors.success);
    });

    test('lerp interpolates between light and dark colors', () {
      const light = AppSemanticColors.light;
      const dark = AppSemanticColors.dark;

      final midpoint = light.lerp(dark, 0.5);

      expect(midpoint.success, Color.lerp(light.success, dark.success, 0.5));

      expect(midpoint.warning, Color.lerp(light.warning, dark.warning, 0.5));

      expect(light.lerp(dark, 0).success, light.success);
      expect(light.lerp(dark, 1).success, dark.success);
      expect(light.lerp(null, 0.5), same(light));
    });

    test('semantic colors meet contrast requirements on base surfaces', () {
      const light = AppSemanticColors.light;
      const dark = AppSemanticColors.dark;

      final lightColors = [
        light.success,
        light.warning,
        light.information,
        light.neutral,
        light.mutedText,
      ];

      final darkColors = [
        dark.success,
        dark.warning,
        dark.information,
        dark.neutral,
        dark.mutedText,
      ];

      for (final color in lightColors) {
        expect(
          contrastRatio(color, AppColors.lightBackground),
          greaterThanOrEqualTo(4.5),
        );

        expect(
          contrastRatio(color, AppColors.lightSurface),
          greaterThanOrEqualTo(4.5),
        );
      }

      for (final color in darkColors) {
        expect(
          contrastRatio(color, AppColors.darkBackground),
          greaterThanOrEqualTo(4.5),
        );

        expect(
          contrastRatio(color, AppColors.darkSurface),
          greaterThanOrEqualTo(4.5),
        );
      }
    });
  });
}
