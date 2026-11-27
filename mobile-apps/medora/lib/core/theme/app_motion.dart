import 'package:flutter/widgets.dart';

/// Centralized Medora motion design system.
///
/// Defines reusable animation durations, transition curves
/// and accessibility-aware motion behavior.
abstract final class AppMotion {
  // ==========================================================
  // Base animation durations
  // ==========================================================

  static const Duration instant = Duration.zero;

  static const Duration fast = Duration(milliseconds: 120);

  static const Duration normal = Duration(milliseconds: 200);

  static const Duration medium = Duration(milliseconds: 300);

  static const Duration slow = Duration(milliseconds: 400);

  static const Duration extended = Duration(milliseconds: 600);

  // ==========================================================
  // Interactive components
  // ==========================================================

  static const Duration buttonFeedback = fast;
  static const Duration iconSelection = fast;

  static const Duration checkboxTransition = normal;
  static const Duration switchTransition = normal;
  static const Duration statusTransition = normal;

  // ==========================================================
  // Content transitions
  // ==========================================================

  static const Duration contentTransition = normal;
  static const Duration cardExpansion = medium;
  static const Duration progressTransition = medium;
  static const Duration chartTransition = slow;

  // ==========================================================
  // Navigation
  // ==========================================================

  static const Duration pageTransition = medium;
  static const Duration navigationTransition = normal;

  // ==========================================================
  // Dialogs and overlays
  // ==========================================================

  static const Duration dialogEnter = medium;
  static const Duration dialogExit = normal;

  static const Duration bottomSheetEnter = slow;
  static const Duration bottomSheetExit = medium;

  static const Duration snackbarTransition = medium;

  // ==========================================================
  // Application appearance
  // ==========================================================

  static const Duration themeTransition = medium;
  static const Duration onboardingTransition = extended;

  // ==========================================================
  // Animation curves
  // ==========================================================

  static const Curve linear = Curves.linear;

  static const Curve standard = Curves.easeInOutCubic;

  static const Curve enter = Curves.easeOutCubic;

  static const Curve exit = Curves.easeInCubic;

  static const Curve emphasized = Curves.easeInOutQuart;

  // ==========================================================
  // Accessibility
  // ==========================================================

  /// Returns whether the platform requests reduced motion.
  static bool prefersReducedMotion(BuildContext context) {
    return MediaQuery.maybeOf(context)?.disableAnimations ?? false;
  }

  /// Resolves a nonessential animation duration according
  /// to the user's accessibility preferences.
  ///
  /// When reduced motion is enabled, the transition
  /// completes immediately.
  static Duration durationFor(BuildContext context, Duration duration) {
    return prefersReducedMotion(context) ? instant : duration;
  }
}
