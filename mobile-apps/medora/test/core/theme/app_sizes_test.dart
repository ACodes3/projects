import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_sizes.dart';

void main() {
  group('AppSizes', () {
    test('interactive dimensions satisfy minimum touch targets', () {
      expect(AppSizes.minTouchTarget, greaterThanOrEqualTo(48));

      const interactiveSizes = [
        AppSizes.compactButtonHeight,
        AppSizes.buttonHeight,
        AppSizes.largeButtonHeight,
        AppSizes.iconButtonSize,
        AppSizes.floatingActionButtonSize,
        AppSizes.inputMinHeight,
        AppSizes.searchMinHeight,
        AppSizes.navigationItemMinSize,
      ];

      for (final size in interactiveSizes) {
        expect(size, greaterThanOrEqualTo(AppSizes.minTouchTarget));
      }
    });

    test('maintains consistent component size hierarchies', () {
      const sizeGroups = [
        [
          AppSizes.iconXs,
          AppSizes.iconSm,
          AppSizes.iconMd,
          AppSizes.iconLg,
          AppSizes.iconXl,
          AppSizes.iconXxl,
        ],
        [
          AppSizes.compactButtonHeight,
          AppSizes.buttonHeight,
          AppSizes.largeButtonHeight,
        ],
        [
          AppSizes.avatarSm,
          AppSizes.avatarMd,
          AppSizes.avatarLg,
          AppSizes.avatarXl,
          AppSizes.avatarXxl,
        ],
        [
          AppSizes.compactChartHeight,
          AppSizes.chartHeight,
          AppSizes.largeChartHeight,
        ],
      ];

      for (final sizes in sizeGroups) {
        expect(sizes.first, greaterThan(0));

        for (var index = 1; index < sizes.length; index++) {
          expect(sizes[index], greaterThan(sizes[index - 1]));
        }
      }
    });

    test('defines valid responsive layout dimensions', () {
      expect(AppSizes.compactBreakpoint, greaterThan(0));

      expect(
        AppSizes.mediumBreakpoint,
        greaterThan(AppSizes.compactBreakpoint),
      );

      expect(
        AppSizes.expandedBreakpoint,
        greaterThan(AppSizes.mediumBreakpoint),
      );

      expect(AppSizes.maxDialogWidth, greaterThan(0));

      expect(AppSizes.maxDialogWidth, lessThan(AppSizes.maxFormWidth));

      expect(AppSizes.maxFormWidth, lessThan(AppSizes.maxContentWidth));
    });
  });
}
