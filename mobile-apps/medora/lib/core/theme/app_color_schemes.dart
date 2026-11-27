import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// Centralized Material color schemes for Medora.
///
/// Maps raw brand colors to meaningful application roles.
abstract final class AppColorSchemes {
  // ==========================================================
  // Light color scheme
  // ==========================================================

  static const ColorScheme light = ColorScheme(
    brightness: Brightness.light,

    // Primary actions
    primary: AppColors.primaryDark,
    onPrimary: AppColors.white,
    primaryContainer: AppColors.secondary,
    onPrimaryContainer: AppColors.lightTextPrimary,

    // Secondary actions
    secondary: AppColors.primaryLight,
    onSecondary: AppColors.lightTextPrimary,
    secondaryContainer: AppColors.secondaryLight,
    onSecondaryContainer: AppColors.lightTextPrimary,

    // Accent colors
    tertiary: AppColors.accent,
    onTertiary: AppColors.lightTextPrimary,
    tertiaryContainer: AppColors.accent,
    onTertiaryContainer: AppColors.lightTextPrimary,

    // Error colors
    error: AppColors.error,
    onError: AppColors.white,
    errorContainer: AppColors.secondaryLight,
    onErrorContainer: AppColors.error,

    // Surfaces
    surface: AppColors.lightSurface,
    onSurface: AppColors.lightTextPrimary,
    onSurfaceVariant: AppColors.lightTextSecondary,

    surfaceDim: AppColors.lightSurfaceVariant,
    surfaceBright: AppColors.lightSurface,

    surfaceContainerLowest: AppColors.white,
    surfaceContainerLow: AppColors.lightBackground,
    surfaceContainer: AppColors.secondaryLight,
    surfaceContainerHigh: AppColors.lightSurfaceVariant,
    surfaceContainerHighest: AppColors.lightSurfaceVariant,

    // Borders and outlines
    outline: AppColors.lightTextSecondary,
    outlineVariant: AppColors.lightBorder,

    // Inverse colors
    inverseSurface: AppColors.darkSurface,
    onInverseSurface: AppColors.darkTextPrimary,
    inversePrimary: AppColors.primaryLight,

    // Overlays
    shadow: AppColors.black,
    scrim: AppColors.black,
    surfaceTint: AppColors.transparent,
  );

  // ==========================================================
  // Dark color scheme
  // ==========================================================

  static const ColorScheme dark = ColorScheme(
    brightness: Brightness.dark,

    // Primary actions
    primary: AppColors.primaryLight,
    onPrimary: AppColors.lightTextPrimary,
    primaryContainer: AppColors.darkSurfaceVariant,
    onPrimaryContainer: AppColors.darkTextPrimary,

    // Secondary actions
    secondary: AppColors.primary,
    onSecondary: AppColors.lightTextPrimary,
    secondaryContainer: AppColors.darkSurface,
    onSecondaryContainer: AppColors.darkTextPrimary,

    // Accent colors
    tertiary: AppColors.accent,
    onTertiary: AppColors.lightTextPrimary,
    tertiaryContainer: AppColors.accent,
    onTertiaryContainer: AppColors.lightTextPrimary,

    // Error colors
    error: AppColors.darkError,
    onError: AppColors.darkBackground,
    errorContainer: AppColors.darkSurfaceVariant,
    onErrorContainer: AppColors.darkError,

    // Surfaces
    surface: AppColors.darkSurface,
    onSurface: AppColors.darkTextPrimary,
    onSurfaceVariant: AppColors.darkTextSecondary,

    surfaceDim: AppColors.darkBackground,
    surfaceBright: AppColors.darkSurfaceVariant,

    surfaceContainerLowest: AppColors.darkBackground,
    surfaceContainerLow: AppColors.darkSurface,
    surfaceContainer: AppColors.darkSurface,
    surfaceContainerHigh: AppColors.darkSurfaceVariant,
    surfaceContainerHighest: AppColors.darkSurfaceVariant,

    // Borders and outlines
    outline: AppColors.darkTextMuted,
    outlineVariant: AppColors.darkBorder,

    // Inverse colors
    inverseSurface: AppColors.lightSurface,
    onInverseSurface: AppColors.lightTextPrimary,
    inversePrimary: AppColors.primaryDark,

    // Overlays
    shadow: AppColors.black,
    scrim: AppColors.black,
    surfaceTint: AppColors.transparent,
  );
}
