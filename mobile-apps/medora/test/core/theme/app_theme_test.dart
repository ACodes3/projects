import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_color_schemes.dart';
import 'package:medora/core/theme/app_colors.dart';
import 'package:medora/core/theme/app_elevation.dart';
import 'package:medora/core/theme/app_semantic_colors.dart';
import 'package:medora/core/theme/app_shadows.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_typography.dart';

void main() {
  group('AppTheme', () {
    test('defines the correct light and dark color schemes', () {
      expect(AppTheme.light.brightness, Brightness.light);

      expect(AppTheme.dark.brightness, Brightness.dark);

      expect(AppTheme.light.colorScheme, AppColorSchemes.light);

      expect(AppTheme.dark.colorScheme, AppColorSchemes.dark);

      expect(AppTheme.light.scaffoldBackgroundColor, AppColors.lightBackground);

      expect(AppTheme.dark.scaffoldBackgroundColor, AppColors.darkBackground);
    });

    test('applies centralized typography and foreground colors', () {
      final themes = [AppTheme.light, AppTheme.dark];

      for (final theme in themes) {
        expect(
          theme.textTheme.bodyLarge?.fontSize,
          AppTypography.bodyLarge.fontSize,
        );

        expect(
          theme.textTheme.titleLarge?.fontWeight,
          AppTypography.titleLarge.fontWeight,
        );

        expect(theme.textTheme.bodyLarge?.color, theme.colorScheme.onSurface);

        expect(
          theme.textTheme.headlineLarge?.color,
          theme.colorScheme.onSurface,
        );
      }
    });

    test('registers the appropriate Medora theme extensions', () {
      expect(
        AppTheme.light.extension<AppSemanticColors>(),
        same(AppSemanticColors.light),
      );

      expect(
        AppTheme.dark.extension<AppSemanticColors>(),
        same(AppSemanticColors.dark),
      );

      expect(AppTheme.light.extension<AppShadows>(), same(AppShadows.light));

      expect(AppTheme.dark.extension<AppShadows>(), same(AppShadows.dark));
    });

    test('uses centralized component geometry and elevation', () {
      final themes = [AppTheme.light, AppTheme.dark];

      for (final theme in themes) {
        expect(theme.cardTheme.shape, AppShapes.card);

        expect(theme.cardTheme.elevation, AppElevation.card);

        expect(theme.dialogTheme.shape, AppShapes.dialog);

        expect(theme.bottomSheetTheme.shape, AppShapes.bottomSheet);

        expect(
          theme.floatingActionButtonTheme.shape,
          AppShapes.floatingActionButton,
        );

        final buttonStyle = theme.filledButtonTheme.style!;

        expect(buttonStyle.shape?.resolve({}), AppShapes.button);

        expect(
          buttonStyle.minimumSize?.resolve({}),
          const Size(AppSizes.minTouchTarget, AppSizes.buttonHeight),
        );

        final inputBorder =
            theme.inputDecorationTheme.enabledBorder as OutlineInputBorder;

        expect(inputBorder.borderRadius, AppShapes.inputRadius);

        expect(theme.materialTapTargetSize, MaterialTapTargetSize.padded);
      }
    });
  });
}
