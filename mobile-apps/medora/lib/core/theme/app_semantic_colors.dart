import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// Additional semantic color roles required by Medora.
///
/// Extends the standard Material color scheme with
/// application-specific status and content colors.
final class AppSemanticColors extends ThemeExtension<AppSemanticColors> {
  const AppSemanticColors({
    required this.success,
    required this.warning,
    required this.information,
    required this.neutral,
    required this.mutedText,
  });

  final Color success;
  final Color warning;
  final Color information;
  final Color neutral;
  final Color mutedText;

  // ==========================================================
  // Light semantic colors
  // ==========================================================

  static const AppSemanticColors light = AppSemanticColors(
    success: AppColors.success,
    warning: AppColors.warning,
    information: AppColors.information,
    neutral: AppColors.lightTextSecondary,
    mutedText: AppColors.lightTextSecondary,
  );

  // ==========================================================
  // Dark semantic colors
  // ==========================================================

  static const AppSemanticColors dark = AppSemanticColors(
    success: AppColors.darkSuccess,
    warning: AppColors.darkWarning,
    information: AppColors.darkInformation,
    neutral: AppColors.darkTextSecondary,
    mutedText: AppColors.darkTextSecondary,
  );

  // ==========================================================
  // ThemeExtension implementation
  // ==========================================================

  @override
  AppSemanticColors copyWith({
    Color? success,
    Color? warning,
    Color? information,
    Color? neutral,
    Color? mutedText,
  }) {
    return AppSemanticColors(
      success: success ?? this.success,
      warning: warning ?? this.warning,
      information: information ?? this.information,
      neutral: neutral ?? this.neutral,
      mutedText: mutedText ?? this.mutedText,
    );
  }

  @override
  AppSemanticColors lerp(ThemeExtension<AppSemanticColors>? other, double t) {
    if (other is! AppSemanticColors) {
      return this;
    }

    return AppSemanticColors(
      success: Color.lerp(success, other.success, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      information: Color.lerp(information, other.information, t)!,
      neutral: Color.lerp(neutral, other.neutral, t)!,
      mutedText: Color.lerp(mutedText, other.mutedText, t)!,
    );
  }
}
