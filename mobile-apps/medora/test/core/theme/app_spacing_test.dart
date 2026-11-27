import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_spacing.dart';

void main() {
  group('AppSpacing', () {
    test('defines an ascending non-negative spacing scale', () {
      const values = [
        AppSpacing.none,
        AppSpacing.xxs,
        AppSpacing.xs,
        AppSpacing.sm,
        AppSpacing.md,
        AppSpacing.lg,
        AppSpacing.xl,
        AppSpacing.xxl,
        AppSpacing.xxxl,
        AppSpacing.huge,
        AppSpacing.massive,
        AppSpacing.section,
      ];

      expect(values.first, 0);

      for (var index = 1; index < values.length; index++) {
        expect(values[index], greaterThan(values[index - 1]));
      }
    });

    test('preserves the four-point spacing grid', () {
      const values = [
        AppSpacing.xs,
        AppSpacing.sm,
        AppSpacing.md,
        AppSpacing.lg,
        AppSpacing.xl,
        AppSpacing.xxl,
        AppSpacing.xxxl,
        AppSpacing.huge,
        AppSpacing.massive,
        AppSpacing.section,
      ];

      for (final value in values) {
        expect(value % 4, 0);
      }

      expect(AppSpacing.xxs, 2);
    });

    test('maintains consistent semantic layout spacing', () {
      expect(
        AppSpacing.compactPageHorizontal,
        lessThan(AppSpacing.pageHorizontal),
      );

      expect(
        AppSpacing.expandedPageHorizontal,
        greaterThan(AppSpacing.pageHorizontal),
      );

      expect(AppSpacing.compactCardPadding, lessThan(AppSpacing.cardPadding));

      expect(AppSpacing.largeCardPadding, greaterThan(AppSpacing.cardPadding));

      expect(AppSpacing.majorSectionGap, greaterThan(AppSpacing.sectionGap));

      expect(AppSpacing.formFieldGap, greaterThan(AppSpacing.componentGap));
    });
  });
}
