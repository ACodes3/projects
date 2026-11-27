/// Centralized Medora border radius tokens.
///
/// All values are expressed in logical pixels.
/// Semantic aliases define the intended component usage.
abstract final class AppRadii {
  // ==========================================================
  // Base radius scale
  // ==========================================================

  static const double none = 0;
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double xxxl = 32;

  // ==========================================================
  // Cards
  // ==========================================================

  static const double compactCard = lg;
  static const double card = xl;
  static const double largeCard = xxl;

  // ==========================================================
  // Inputs and containers
  // ==========================================================

  static const double input = lg;
  static const double iconContainer = lg;
  static const double imageContainer = lg;

  // ==========================================================
  // Overlays
  // ==========================================================

  static const double dialog = xxl;
  static const double bottomSheet = xxxl;
  static const double tooltip = sm;
  static const double dropdown = md;
  static const double snackbar = lg;
}
