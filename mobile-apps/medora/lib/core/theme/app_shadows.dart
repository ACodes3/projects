import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// Centralized Medora custom shadows.
///
/// Provides theme-aware shadow definitions for decorated
/// containers and floating application components.
final class AppShadows extends ThemeExtension<AppShadows> {
  const AppShadows({
    required this.subtle,
    required this.card,
    required this.raised,
    required this.floating,
    required this.overlay,
  });

  final List<BoxShadow> subtle;
  final List<BoxShadow> card;
  final List<BoxShadow> raised;
  final List<BoxShadow> floating;
  final List<BoxShadow> overlay;

  /// Shadow-free surface.
  static const List<BoxShadow> none = [];

  // ==========================================================
  // Light theme shadows
  // ==========================================================

  static final AppShadows light = AppShadows(
    subtle: [
      BoxShadow(
        color: AppColors.primaryDark.withValues(alpha: 0.06),
        offset: const Offset(0, 1),
        blurRadius: 4,
      ),
    ],

    card: [
      BoxShadow(
        color: AppColors.primaryDark.withValues(alpha: 0.08),
        offset: const Offset(0, 3),
        blurRadius: 12,
      ),
    ],

    raised: [
      BoxShadow(
        color: AppColors.primaryDark.withValues(alpha: 0.10),
        offset: const Offset(0, 4),
        blurRadius: 16,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.03),
        offset: const Offset(0, 1),
        blurRadius: 4,
      ),
    ],

    floating: [
      BoxShadow(
        color: AppColors.primaryDark.withValues(alpha: 0.14),
        offset: const Offset(0, 6),
        blurRadius: 24,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.04),
        offset: const Offset(0, 2),
        blurRadius: 6,
      ),
    ],

    overlay: [
      BoxShadow(
        color: AppColors.primaryDark.withValues(alpha: 0.18),
        offset: const Offset(0, 8),
        blurRadius: 32,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.06),
        offset: const Offset(0, 2),
        blurRadius: 8,
      ),
    ],
  );

  // ==========================================================
  // Dark theme shadows
  // ==========================================================

  static final AppShadows dark = AppShadows(
    subtle: [
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.12),
        offset: const Offset(0, 1),
        blurRadius: 4,
      ),
    ],

    card: [
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.18),
        offset: const Offset(0, 3),
        blurRadius: 12,
      ),
    ],

    raised: [
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.24),
        offset: const Offset(0, 4),
        blurRadius: 16,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.08),
        offset: const Offset(0, 1),
        blurRadius: 4,
      ),
    ],

    floating: [
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.30),
        offset: const Offset(0, 6),
        blurRadius: 24,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.10),
        offset: const Offset(0, 2),
        blurRadius: 6,
      ),
    ],

    overlay: [
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.40),
        offset: const Offset(0, 8),
        blurRadius: 32,
      ),
      BoxShadow(
        color: AppColors.black.withValues(alpha: 0.12),
        offset: const Offset(0, 2),
        blurRadius: 8,
      ),
    ],
  );

  // ==========================================================
  // ThemeExtension implementation
  // ==========================================================

  @override
  AppShadows copyWith({
    List<BoxShadow>? subtle,
    List<BoxShadow>? card,
    List<BoxShadow>? raised,
    List<BoxShadow>? floating,
    List<BoxShadow>? overlay,
  }) {
    return AppShadows(
      subtle: subtle ?? this.subtle,
      card: card ?? this.card,
      raised: raised ?? this.raised,
      floating: floating ?? this.floating,
      overlay: overlay ?? this.overlay,
    );
  }

  @override
  AppShadows lerp(ThemeExtension<AppShadows>? other, double t) {
    if (other is! AppShadows) {
      return this;
    }

    return AppShadows(
      subtle: BoxShadow.lerpList(subtle, other.subtle, t)!,
      card: BoxShadow.lerpList(card, other.card, t)!,
      raised: BoxShadow.lerpList(raised, other.raised, t)!,
      floating: BoxShadow.lerpList(floating, other.floating, t)!,
      overlay: BoxShadow.lerpList(overlay, other.overlay, t)!,
    );
  }
}
