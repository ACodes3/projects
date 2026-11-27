/// Centralized Medora Material elevation tokens.
///
/// These values define the visual hierarchy of surfaces.
/// Components using custom box shadows should generally
/// use zero Material elevation to avoid duplicate shadows.
abstract final class AppElevation {
  // ==========================================================
  // Base elevation scale
  // ==========================================================

  static const double none = 0;
  static const double level1 = 1;
  static const double level2 = 2;
  static const double level3 = 4;
  static const double level4 = 8;
  static const double level5 = 12;

  // ==========================================================
  // Cards and surfaces
  // ==========================================================

  static const double flatCard = none;
  static const double card = level1;
  static const double raisedCard = level2;

  // ==========================================================
  // Interactive components
  // ==========================================================

  static const double button = none;
  static const double iconButton = none;
  static const double floatingActionButton = level3;

  // ==========================================================
  // Navigation
  // ==========================================================

  static const double appBar = none;
  static const double scrolledAppBar = level1;
  static const double bottomNavigation = level3;

  // ==========================================================
  // Overlays
  // ==========================================================

  static const double dropdown = level4;
  static const double snackbar = level3;
  static const double bottomSheet = level4;
  static const double dialog = level5;
}
