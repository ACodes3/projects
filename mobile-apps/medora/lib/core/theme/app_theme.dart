import 'package:material_ui/material_ui.dart';

import 'app_color_schemes.dart';
import 'app_colors.dart';
import 'app_elevation.dart';
import 'app_radii.dart';
import 'app_semantic_colors.dart';
import 'app_shadows.dart';
import 'app_shapes.dart';
import 'app_sizes.dart';
import 'app_spacing.dart';
import 'app_typography.dart';

/// Centralized Medora Material themes.
///
/// All application-wide visual configuration is defined
/// here using the established design system tokens.
abstract final class AppTheme {
  static final ThemeData light = _buildTheme(
    colorScheme: AppColorSchemes.light,
    backgroundColor: AppColors.lightBackground,
    semanticColors: AppSemanticColors.light,
    shadows: AppShadows.light,
  );

  static final ThemeData dark = _buildTheme(
    colorScheme: AppColorSchemes.dark,
    backgroundColor: AppColors.darkBackground,
    semanticColors: AppSemanticColors.dark,
    shadows: AppShadows.dark,
  );

  static ThemeData _buildTheme({
    required ColorScheme colorScheme,
    required Color backgroundColor,
    required AppSemanticColors semanticColors,
    required AppShadows shadows,
  }) {
    final textTheme = AppTypography.textTheme.apply(
      bodyColor: colorScheme.onSurface,
      displayColor: colorScheme.onSurface,
    );

    const buttonPadding = EdgeInsets.symmetric(
      horizontal: AppSpacing.xxl,
      vertical: AppSpacing.md,
    );

    const buttonMinimumSize = Size(
      AppSizes.minTouchTarget,
      AppSizes.buttonHeight,
    );

    final inputBorder = OutlineInputBorder(
      borderRadius: AppShapes.inputRadius,
      borderSide: BorderSide(
        color: colorScheme.outline,
        width: AppSizes.borderWidth,
      ),
    );

    final focusedInputBorder = inputBorder.copyWith(
      borderSide: BorderSide(
        color: colorScheme.primary,
        width: AppSizes.focusedBorderWidth,
      ),
    );

    final errorInputBorder = inputBorder.copyWith(
      borderSide: BorderSide(
        color: colorScheme.error,
        width: AppSizes.borderWidth,
      ),
    );

    final focusedErrorInputBorder = inputBorder.copyWith(
      borderSide: BorderSide(
        color: colorScheme.error,
        width: AppSizes.focusedBorderWidth,
      ),
    );

    return ThemeData(
      // ======================================================
      // General configuration
      // ======================================================

      useMaterial3: true,
      brightness: colorScheme.brightness,
      colorScheme: colorScheme,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      applyElevationOverlayColor: false,

      // ======================================================
      // Global colors
      // ======================================================
      scaffoldBackgroundColor: backgroundColor,
      canvasColor: backgroundColor,
      cardColor: colorScheme.surface,
      dividerColor: colorScheme.outlineVariant,
      shadowColor: colorScheme.shadow,

      // ======================================================
      // Typography
      // ======================================================
      textTheme: textTheme,

      // ======================================================
      // Medora theme extensions
      // ======================================================
      extensions: [semanticColors, shadows],

      // ======================================================
      // Global icon theme
      // ======================================================
      iconTheme: IconThemeData(
        size: AppSizes.defaultIcon,
        color: colorScheme.onSurfaceVariant,
      ),

      // ======================================================
      // Application bars
      // ======================================================
      appBarTheme: AppBarThemeData(
        backgroundColor: backgroundColor,
        foregroundColor: colorScheme.onSurface,
        surfaceTintColor: AppColors.transparent,
        elevation: AppElevation.appBar,
        scrolledUnderElevation: AppElevation.scrolledAppBar,
        centerTitle: false,
        titleTextStyle: textTheme.titleLarge,
        iconTheme: IconThemeData(
          color: colorScheme.onSurface,
          size: AppSizes.defaultIcon,
        ),
      ),

      // ======================================================
      // Cards
      // ======================================================
      cardTheme: CardThemeData(
        color: colorScheme.surface,
        surfaceTintColor: AppColors.transparent,
        shadowColor: colorScheme.shadow,
        elevation: AppElevation.card,
        shape: AppShapes.card,
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
      ),

      // ======================================================
      // Primary buttons
      // ======================================================
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: colorScheme.primary,
          foregroundColor: colorScheme.onPrimary,
          minimumSize: buttonMinimumSize,
          padding: buttonPadding,
          shape: AppShapes.button,
          textStyle: AppTypography.labelLarge,
          elevation: AppElevation.button,
        ),
      ),

      // ======================================================
      // Elevated buttons
      // ======================================================
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: colorScheme.primary,
          foregroundColor: colorScheme.onPrimary,
          minimumSize: buttonMinimumSize,
          padding: buttonPadding,
          shape: AppShapes.button,
          textStyle: AppTypography.labelLarge,
          elevation: AppElevation.button,
          surfaceTintColor: AppColors.transparent,
        ),
      ),

      // ======================================================
      // Secondary outlined buttons
      // ======================================================
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: colorScheme.primary,
          minimumSize: buttonMinimumSize,
          padding: buttonPadding,
          shape: AppShapes.button,
          textStyle: AppTypography.labelLarge,
          side: BorderSide(
            color: colorScheme.primary,
            width: AppSizes.borderWidth,
          ),
        ),
      ),

      // ======================================================
      // Text buttons
      // ======================================================
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: colorScheme.primary,
          minimumSize: const Size(
            AppSizes.minTouchTarget,
            AppSizes.compactButtonHeight,
          ),
          padding: buttonPadding,
          shape: AppShapes.button,
          textStyle: AppTypography.labelLarge,
        ),
      ),

      // ======================================================
      // Icon buttons
      // ======================================================
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          foregroundColor: colorScheme.onSurfaceVariant,
          minimumSize: const Size.square(AppSizes.iconButtonSize),
          iconSize: AppSizes.defaultIcon,
          shape: AppShapes.iconButton,
        ),
      ),

      // ======================================================
      // Floating action buttons
      // ======================================================
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: colorScheme.primary,
        foregroundColor: colorScheme.onPrimary,
        elevation: AppElevation.floatingActionButton,
        shape: AppShapes.floatingActionButton,
      ),

      // ======================================================
      // Input fields
      // ======================================================
      inputDecorationTheme: InputDecorationThemeData(
        filled: true,
        fillColor: colorScheme.surfaceContainerLow,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.lg,
          vertical: AppSpacing.lg,
        ),
        constraints: const BoxConstraints(minHeight: AppSizes.inputMinHeight),
        labelStyle: textTheme.bodyMedium?.copyWith(
          color: colorScheme.onSurfaceVariant,
        ),
        hintStyle: textTheme.bodyMedium?.copyWith(
          color: colorScheme.onSurfaceVariant,
        ),
        errorStyle: textTheme.bodySmall?.copyWith(color: colorScheme.error),
        prefixIconColor: colorScheme.onSurfaceVariant,
        suffixIconColor: colorScheme.onSurfaceVariant,
        border: inputBorder,
        enabledBorder: inputBorder,
        focusedBorder: focusedInputBorder,
        errorBorder: errorInputBorder,
        focusedErrorBorder: focusedErrorInputBorder,
        disabledBorder: inputBorder.copyWith(
          borderSide: BorderSide(
            color: colorScheme.outlineVariant,
            width: AppSizes.borderWidth,
          ),
        ),
      ),

      // ======================================================
      // Text selection
      // ======================================================
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: colorScheme.primary,
        selectionColor: colorScheme.primary.withValues(alpha: 0.24),
        selectionHandleColor: colorScheme.primary,
      ),

      // ======================================================
      // Dividers
      // ======================================================
      dividerTheme: DividerThemeData(
        color: colorScheme.outlineVariant,
        thickness: AppSizes.dividerThickness,
        space: AppSpacing.lg,
      ),

      // ======================================================
      // Dialogs
      // ======================================================
      dialogTheme: DialogThemeData(
        backgroundColor: colorScheme.surface,
        surfaceTintColor: AppColors.transparent,
        elevation: AppElevation.dialog,
        shape: AppShapes.dialog,
        titleTextStyle: textTheme.titleLarge,
        contentTextStyle: textTheme.bodyMedium,
      ),

      // ======================================================
      // Bottom sheets
      // ======================================================
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: colorScheme.surface,
        modalBackgroundColor: colorScheme.surface,
        surfaceTintColor: AppColors.transparent,
        elevation: AppElevation.bottomSheet,
        modalElevation: AppElevation.bottomSheet,
        shape: AppShapes.bottomSheet,
        clipBehavior: Clip.antiAlias,
      ),

      // ======================================================
      // Snackbars
      // ======================================================
      snackBarTheme: SnackBarThemeData(
        backgroundColor: colorScheme.inverseSurface,
        contentTextStyle: AppTypography.bodyMedium.copyWith(
          color: colorScheme.onInverseSurface,
        ),
        actionTextColor: colorScheme.inversePrimary,
        behavior: SnackBarBehavior.floating,
        shape: AppShapes.snackbar,
        elevation: AppElevation.snackbar,
      ),

      // ======================================================
      // Chips
      // ======================================================
      chipTheme: const ChipThemeData(
        shape: AppShapes.chip,
        padding: EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.xs,
        ),
      ),

      // ======================================================
      // Progress indicators
      // ======================================================
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: colorScheme.primary,
        linearTrackColor: colorScheme.surfaceContainerHighest,
        linearMinHeight: AppSizes.progressBarHeight,
      ),

      // ======================================================
      // Tooltips
      // ======================================================
      tooltipTheme: TooltipThemeData(
        decoration: BoxDecoration(
          color: colorScheme.inverseSurface,
          borderRadius: BorderRadius.circular(AppRadii.tooltip),
        ),
        textStyle: AppTypography.bodySmall.copyWith(
          color: colorScheme.onInverseSurface,
        ),
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.md,
          vertical: AppSpacing.sm,
        ),
      ),
    );
  }
}
