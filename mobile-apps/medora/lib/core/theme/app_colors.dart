import 'dart:ui';

/// Centralized Medora color palette.
///
/// This class contains raw design color tokens.
/// Feature widgets should consume semantic theme colors
/// rather than defining their own color values.
abstract final class AppColors {
  // ==========================================================
  // Brand colors
  // ==========================================================

  static const Color primaryLight = Color(0xFFACCBD8);
  static const Color primary = Color(0xFF739EAC);
  static const Color primaryDark = Color(0xFF365F6D);

  static const Color secondary = Color(0xFFDCEBF0);
  static const Color secondaryLight = Color(0xFFEAF3F6);

  static const Color accent = Color(0xFFEF827D);

  // ==========================================================
  // Base colors
  // ==========================================================

  static const Color white = Color(0xFFFFFFFF);
  static const Color black = Color(0xFF000000);
  static const Color transparent = Color(0x00000000);

  // ==========================================================
  // Light theme colors
  // ==========================================================

  static const Color lightBackground = Color(0xFFF7F9FA);
  static const Color lightSurface = white;
  static const Color lightSurfaceVariant = secondary;

  static const Color lightBorder = Color(0xFFD0DEE4);

  static const Color lightTextPrimary = Color(0xFF18282F);
  static const Color lightTextSecondary = Color(0xFF526870);
  static const Color lightTextMuted = Color(0xFF657B84);

  // ==========================================================
  // Dark theme colors
  // ==========================================================

  static const Color darkBackground = Color(0xFF142229);
  static const Color darkSurface = Color(0xFF1B2D35);
  static const Color darkSurfaceVariant = Color(0xFF243C46);

  static const Color darkBorder = Color(0xFF36515D);

  static const Color darkTextPrimary = secondaryLight;
  static const Color darkTextSecondary = Color(0xFFB3C9D1);
  static const Color darkTextMuted = Color(0xFF8CA5B0);

  // ==========================================================
  // Light functional colors
  // ==========================================================

  static const Color success = Color(0xFF327A5B);
  static const Color warning = Color(0xFF946317);
  static const Color error = Color(0xFFB84343);
  static const Color information = Color(0xFF356D91);
  static const Color neutral = lightTextMuted;

  // ==========================================================
  // Dark functional colors
  // ==========================================================

  static const Color darkSuccess = Color(0xFF83C9A6);
  static const Color darkWarning = Color(0xFFE8BC70);
  static const Color darkError = Color(0xFFFF9696);
  static const Color darkInformation = Color(0xFF91C4E4);
  static const Color darkNeutral = darkTextMuted;
}
