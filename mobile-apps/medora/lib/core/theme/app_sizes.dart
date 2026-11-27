/// Centralized Medora component dimensions.
///
/// Defines preferred sizes and minimum dimensions for
/// reusable components and responsive layouts.
///
/// Interactive components must remain flexible enough
/// to accommodate accessibility text scaling.
abstract final class AppSizes {
  // ==========================================================
  // Accessibility
  // ==========================================================

  static const double minTouchTarget = 48;

  // ==========================================================
  // Icons
  // ==========================================================

  static const double iconXs = 12;
  static const double iconSm = 16;
  static const double iconMd = 20;
  static const double iconLg = 24;
  static const double iconXl = 32;
  static const double iconXxl = 40;

  static const double defaultIcon = iconLg;

  // ==========================================================
  // Buttons
  // ==========================================================

  static const double compactButtonHeight = 48;
  static const double buttonHeight = 52;
  static const double largeButtonHeight = 56;

  static const double iconButtonSize = minTouchTarget;
  static const double floatingActionButtonSize = 56;

  // ==========================================================
  // Input fields
  // ==========================================================

  static const double inputMinHeight = 56;
  static const double searchMinHeight = 48;
  static const double checkboxSize = 24;
  static const double radioSize = 24;

  // ==========================================================
  // Avatars
  // ==========================================================

  static const double avatarSm = 32;
  static const double avatarMd = 40;
  static const double avatarLg = 48;
  static const double avatarXl = 64;
  static const double avatarXxl = 80;

  // ==========================================================
  // Indicators
  // ==========================================================

  static const double statusDotSize = 8;
  static const double progressBarHeight = 8;

  static const double loadingIndicatorSm = 16;
  static const double loadingIndicatorMd = 24;
  static const double loadingIndicatorLg = 40;

  // ==========================================================
  // Borders and dividers
  // ==========================================================

  static const double borderWidth = 1;
  static const double focusedBorderWidth = 2;
  static const double dividerThickness = 1;

  // ==========================================================
  // Navigation
  // ==========================================================

  static const double bottomNavigationMinHeight = 64;
  static const double navigationIconSize = iconLg;
  static const double navigationItemMinSize = minTouchTarget;

  // ==========================================================
  // Responsive layout
  // ==========================================================

  static const double compactBreakpoint = 360;
  static const double mediumBreakpoint = 600;
  static const double expandedBreakpoint = 840;

  static const double maxContentWidth = 720;
  static const double maxFormWidth = 560;
  static const double maxDialogWidth = 440;

  // ==========================================================
  // Charts
  // ==========================================================

  static const double compactChartHeight = 160;
  static const double chartHeight = 220;
  static const double largeChartHeight = 280;

  // ==========================================================
  // Empty states
  // ==========================================================

  static const double emptyStateIconSize = 64;
  static const double emptyStateIllustrationSize = 160;
}
