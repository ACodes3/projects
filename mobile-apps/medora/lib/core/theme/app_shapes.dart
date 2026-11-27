import 'package:material_ui/material_ui.dart';

import 'app_radii.dart';

/// Centralized Medora component geometry.
///
/// Defines reusable border radii and Material shapes.
///
/// Colors, borders, shadows and component behavior
/// are configured separately.
abstract final class AppShapes {
  // ==========================================================
  // Base border radii
  // ==========================================================

  static const BorderRadius radiusNone = BorderRadius.zero;

  static const BorderRadius radiusXs = BorderRadius.all(
    Radius.circular(AppRadii.xs),
  );

  static const BorderRadius radiusSm = BorderRadius.all(
    Radius.circular(AppRadii.sm),
  );

  static const BorderRadius radiusMd = BorderRadius.all(
    Radius.circular(AppRadii.md),
  );

  static const BorderRadius radiusLg = BorderRadius.all(
    Radius.circular(AppRadii.lg),
  );

  static const BorderRadius radiusXl = BorderRadius.all(
    Radius.circular(AppRadii.xl),
  );

  static const BorderRadius radiusXxl = BorderRadius.all(
    Radius.circular(AppRadii.xxl),
  );

  static const BorderRadius radiusXxxl = BorderRadius.all(
    Radius.circular(AppRadii.xxxl),
  );

  // ==========================================================
  // Card border radii
  // ==========================================================

  static const BorderRadius compactCardRadius = BorderRadius.all(
    Radius.circular(AppRadii.compactCard),
  );

  static const BorderRadius cardRadius = BorderRadius.all(
    Radius.circular(AppRadii.card),
  );

  static const BorderRadius largeCardRadius = BorderRadius.all(
    Radius.circular(AppRadii.largeCard),
  );

  // ==========================================================
  // Component border radii
  // ==========================================================

  static const BorderRadius inputRadius = BorderRadius.all(
    Radius.circular(AppRadii.input),
  );

  static const BorderRadius iconContainerRadius = BorderRadius.all(
    Radius.circular(AppRadii.iconContainer),
  );

  static const BorderRadius imageContainerRadius = BorderRadius.all(
    Radius.circular(AppRadii.imageContainer),
  );

  static const BorderRadius tooltipRadius = BorderRadius.all(
    Radius.circular(AppRadii.tooltip),
  );

  static const BorderRadius dropdownRadius = BorderRadius.all(
    Radius.circular(AppRadii.dropdown),
  );

  static const BorderRadius snackbarRadius = BorderRadius.all(
    Radius.circular(AppRadii.snackbar),
  );

  // ==========================================================
  // Overlay border radii
  // ==========================================================

  static const BorderRadius dialogRadius = BorderRadius.all(
    Radius.circular(AppRadii.dialog),
  );

  static const BorderRadius bottomSheetRadius = BorderRadius.vertical(
    top: Radius.circular(AppRadii.bottomSheet),
  );

  // ==========================================================
  // Base shapes
  // ==========================================================

  static const StadiumBorder stadium = StadiumBorder();

  static const CircleBorder circle = CircleBorder();

  // ==========================================================
  // Card shapes
  // ==========================================================

  static const RoundedRectangleBorder compactCard = RoundedRectangleBorder(
    borderRadius: compactCardRadius,
  );

  static const RoundedRectangleBorder card = RoundedRectangleBorder(
    borderRadius: cardRadius,
  );

  static const RoundedRectangleBorder largeCard = RoundedRectangleBorder(
    borderRadius: largeCardRadius,
  );

  // ==========================================================
  // Button shapes
  // ==========================================================

  static const StadiumBorder button = stadium;

  static const CircleBorder iconButton = circle;

  static const CircleBorder floatingActionButton = circle;

  // ==========================================================
  // Input shapes
  // ==========================================================

  static const RoundedRectangleBorder input = RoundedRectangleBorder(
    borderRadius: inputRadius,
  );

  static const StadiumBorder search = stadium;

  // ==========================================================
  // Overlay shapes
  // ==========================================================

  static const RoundedRectangleBorder dialog = RoundedRectangleBorder(
    borderRadius: dialogRadius,
  );

  static const RoundedRectangleBorder bottomSheet = RoundedRectangleBorder(
    borderRadius: bottomSheetRadius,
  );

  static const RoundedRectangleBorder tooltip = RoundedRectangleBorder(
    borderRadius: tooltipRadius,
  );

  static const RoundedRectangleBorder dropdown = RoundedRectangleBorder(
    borderRadius: dropdownRadius,
  );

  static const RoundedRectangleBorder snackbar = RoundedRectangleBorder(
    borderRadius: snackbarRadius,
  );

  // ==========================================================
  // Navigation and status shapes
  // ==========================================================

  static const StadiumBorder navigation = stadium;

  static const StadiumBorder chip = stadium;

  static const StadiumBorder statusBadge = stadium;

  static const CircleBorder avatar = circle;
}
