/// Centralized Medora spacing system.
///
/// Defines reusable spacing values for margins, padding,
/// component gaps and layout separation.
///
/// All values are expressed in logical pixels.
abstract final class AppSpacing {
  // ==========================================================
  // Base spacing scale
  // ==========================================================

  static const double none = 0;
  static const double xxs = 2;
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double xxxl = 32;
  static const double huge = 40;
  static const double massive = 48;
  static const double section = 64;

  // ==========================================================
  // Page layout
  // ==========================================================

  static const double pageHorizontal = xl;
  static const double pageVertical = xxl;

  static const double compactPageHorizontal = lg;
  static const double expandedPageHorizontal = xxxl;

  // ==========================================================
  // Cards and containers
  // ==========================================================

  static const double cardPadding = lg;
  static const double compactCardPadding = md;
  static const double largeCardPadding = xxl;

  // ==========================================================
  // Component spacing
  // ==========================================================

  static const double componentGap = sm;
  static const double iconTextGap = md;
  static const double listItemGap = md;
  static const double formFieldGap = lg;
  static const double buttonGap = md;

  // ==========================================================
  // Content sections
  // ==========================================================

  static const double sectionGap = xxl;
  static const double majorSectionGap = xxxl;
  static const double headingContentGap = lg;

  // ==========================================================
  // Dialogs and bottom sheets
  // ==========================================================

  static const double dialogPadding = xxl;
  static const double bottomSheetPadding = xxl;

  // ==========================================================
  // Navigation
  // ==========================================================

  static const double navigationHorizontalMargin = lg;
  static const double navigationBottomMargin = md;
  static const double navigationItemGap = xs;
}
