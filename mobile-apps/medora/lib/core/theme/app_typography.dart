import 'dart:ui' as ui show FontFeature;

import 'package:material_ui/material_ui.dart';

/// Centralized Medora typography system.
///
/// Defines text geometry independently of theme colors.
/// Light and dark themes will supply the appropriate
/// foreground colors.
///
/// Platform-default fonts and accessibility text scaling
/// are preserved.
abstract final class AppTypography {
  // ==========================================================
  // Font weights
  // ==========================================================

  static const FontWeight regular = FontWeight.w400;
  static const FontWeight medium = FontWeight.w500;
  static const FontWeight semibold = FontWeight.w600;
  static const FontWeight bold = FontWeight.w700;

  // ==========================================================
  // Display styles
  // ==========================================================

  static const TextStyle displayLarge = TextStyle(
    fontSize: 36,
    fontWeight: bold,
    height: 1.20,
    letterSpacing: -0.8,
  );

  static const TextStyle displayMedium = TextStyle(
    fontSize: 32,
    fontWeight: bold,
    height: 1.20,
    letterSpacing: -0.6,
  );

  static const TextStyle displaySmall = TextStyle(
    fontSize: 30,
    fontWeight: semibold,
    height: 1.25,
    letterSpacing: -0.5,
  );

  // ==========================================================
  // Headline styles
  // ==========================================================

  static const TextStyle headlineLarge = TextStyle(
    fontSize: 28,
    fontWeight: semibold,
    height: 1.25,
    letterSpacing: -0.4,
  );

  static const TextStyle headlineMedium = TextStyle(
    fontSize: 26,
    fontWeight: semibold,
    height: 1.30,
    letterSpacing: -0.3,
  );

  static const TextStyle headlineSmall = TextStyle(
    fontSize: 24,
    fontWeight: semibold,
    height: 1.30,
    letterSpacing: -0.2,
  );

  // ==========================================================
  // Title styles
  // ==========================================================

  static const TextStyle titleLarge = TextStyle(
    fontSize: 22,
    fontWeight: semibold,
    height: 1.35,
    letterSpacing: -0.2,
  );

  static const TextStyle titleMedium = TextStyle(
    fontSize: 18,
    fontWeight: semibold,
    height: 1.40,
    letterSpacing: 0,
  );

  static const TextStyle titleSmall = TextStyle(
    fontSize: 16,
    fontWeight: semibold,
    height: 1.40,
    letterSpacing: 0,
  );

  // ==========================================================
  // Body styles
  // ==========================================================

  static const TextStyle bodyLarge = TextStyle(
    fontSize: 16,
    fontWeight: regular,
    height: 1.50,
    letterSpacing: 0.1,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontSize: 14,
    fontWeight: regular,
    height: 1.50,
    letterSpacing: 0.1,
  );

  static const TextStyle bodySmall = TextStyle(
    fontSize: 12,
    fontWeight: regular,
    height: 1.50,
    letterSpacing: 0.2,
  );

  // ==========================================================
  // Label styles
  // ==========================================================

  static const TextStyle labelLarge = TextStyle(
    fontSize: 14,
    fontWeight: semibold,
    height: 1.40,
    letterSpacing: 0.1,
  );

  static const TextStyle labelMedium = TextStyle(
    fontSize: 12,
    fontWeight: medium,
    height: 1.40,
    letterSpacing: 0.2,
  );

  static const TextStyle labelSmall = TextStyle(
    fontSize: 11,
    fontWeight: medium,
    height: 1.40,
    letterSpacing: 0.2,
  );

  // ==========================================================
  // Complete Material text theme
  // ==========================================================

  static const TextTheme textTheme = TextTheme(
    displayLarge: displayLarge,
    displayMedium: displayMedium,
    displaySmall: displaySmall,
    headlineLarge: headlineLarge,
    headlineMedium: headlineMedium,
    headlineSmall: headlineSmall,
    titleLarge: titleLarge,
    titleMedium: titleMedium,
    titleSmall: titleSmall,
    bodyLarge: bodyLarge,
    bodyMedium: bodyMedium,
    bodySmall: bodySmall,
    labelLarge: labelLarge,
    labelMedium: labelMedium,
    labelSmall: labelSmall,
  );

  // ==========================================================
  // Numerical typography
  // ==========================================================

  static const numericFeatures = <ui.FontFeature>[
    ui.FontFeature.tabularFigures(),
  ];

  /// Adds tabular figures while preserving the original style.
  ///
  /// Intended for times, quantities, dosages, measurements,
  /// percentages and other numerical information.
  static TextStyle tabular(TextStyle style) {
    return style.copyWith(
      fontFeatures: [...?style.fontFeatures, ...numericFeatures],
    );
  }
}
