import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_colors.dart';
import 'package:medora/core/theme/app_typography.dart';

void main() {
  group('AppTypography', () {
    test('defines all 15 Material typography roles', () {
      const theme = AppTypography.textTheme;

      final styles = [
        theme.displayLarge,
        theme.displayMedium,
        theme.displaySmall,
        theme.headlineLarge,
        theme.headlineMedium,
        theme.headlineSmall,
        theme.titleLarge,
        theme.titleMedium,
        theme.titleSmall,
        theme.bodyLarge,
        theme.bodyMedium,
        theme.bodySmall,
        theme.labelLarge,
        theme.labelMedium,
        theme.labelSmall,
      ];

      expect(styles, hasLength(15));

      for (final style in styles) {
        expect(style, isNotNull);
        expect(style!.fontSize, greaterThan(0));
        expect(style.height, greaterThan(1));
        expect(style.fontWeight, isNotNull);
      }
    });

    test('preserves the intended typography hierarchy', () {
      expect(
        AppTypography.displayLarge.fontSize!,
        greaterThan(AppTypography.displayMedium.fontSize!),
      );

      expect(
        AppTypography.headlineLarge.fontSize!,
        greaterThan(AppTypography.headlineSmall.fontSize!),
      );

      expect(
        AppTypography.titleLarge.fontSize!,
        greaterThan(AppTypography.titleSmall.fontSize!),
      );

      expect(
        AppTypography.bodyLarge.fontSize!,
        greaterThan(AppTypography.bodySmall.fontSize!),
      );

      expect(AppTypography.bodyLarge.fontSize, greaterThanOrEqualTo(16));

      expect(AppTypography.bodyLarge.height, greaterThanOrEqualTo(1.5));
    });

    test('keeps typography independent of theme colors', () {
      const theme = AppTypography.textTheme;

      final styles = [
        theme.displayLarge,
        theme.displayMedium,
        theme.displaySmall,
        theme.headlineLarge,
        theme.headlineMedium,
        theme.headlineSmall,
        theme.titleLarge,
        theme.titleMedium,
        theme.titleSmall,
        theme.bodyLarge,
        theme.bodyMedium,
        theme.bodySmall,
        theme.labelLarge,
        theme.labelMedium,
        theme.labelSmall,
      ];

      for (final style in styles) {
        expect(style!.color, isNull);
        expect(style.fontFamily, isNull);
      }
    });

    test('tabular typography preserves the original style', () {
      final original = AppTypography.headlineMedium.copyWith(
        color: AppColors.lightTextPrimary,
      );

      final numeric = AppTypography.tabular(original);

      expect(numeric.fontFeatures, containsAll(AppTypography.numericFeatures));

      expect(numeric.fontSize, original.fontSize);
      expect(numeric.fontWeight, original.fontWeight);
      expect(numeric.height, original.height);
      expect(numeric.letterSpacing, original.letterSpacing);
      expect(numeric.color, original.color);

      expect(original.fontFeatures, isNull);
    });
  });
}
