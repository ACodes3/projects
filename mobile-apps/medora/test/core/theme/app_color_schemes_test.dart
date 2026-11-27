import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_color_schemes.dart';
import 'package:medora/core/theme/app_colors.dart';

double contrastRatio(Color foreground, Color background) {
  final foregroundLuminance = foreground.computeLuminance();
  final backgroundLuminance = background.computeLuminance();

  final lighter = foregroundLuminance > backgroundLuminance
      ? foregroundLuminance
      : backgroundLuminance;

  final darker = foregroundLuminance < backgroundLuminance
      ? foregroundLuminance
      : backgroundLuminance;

  return (lighter + 0.05) / (darker + 0.05);
}

void main() {
  group('AppColorSchemes', () {
    test('defines the correct theme brightness', () {
      expect(AppColorSchemes.light.brightness, Brightness.light);

      expect(AppColorSchemes.dark.brightness, Brightness.dark);
    });

    test('preserves the intended primary action colors', () {
      expect(AppColorSchemes.light.primary, AppColors.primaryDark);

      expect(AppColorSchemes.dark.primary, AppColors.primaryLight);
    });

    test('light scheme meets normal text contrast requirements', () {
      const scheme = AppColorSchemes.light;

      final pairs = <(Color, Color)>[
        (scheme.onPrimary, scheme.primary),
        (scheme.onPrimaryContainer, scheme.primaryContainer),
        (scheme.onSecondary, scheme.secondary),
        (scheme.onSecondaryContainer, scheme.secondaryContainer),
        (scheme.onTertiary, scheme.tertiary),
        (scheme.onError, scheme.error),
        (scheme.onErrorContainer, scheme.errorContainer),
        (scheme.onSurface, scheme.surface),
        (scheme.onSurfaceVariant, scheme.surface),
        (scheme.onSurface, AppColors.lightBackground),
        (scheme.onSurfaceVariant, AppColors.lightBackground),
        (scheme.onSurface, scheme.surfaceContainerHighest),
        (scheme.onSurfaceVariant, scheme.surfaceContainerHighest),
        (scheme.onInverseSurface, scheme.inverseSurface),
      ];

      for (final (foreground, background) in pairs) {
        expect(
          contrastRatio(foreground, background),
          greaterThanOrEqualTo(4.5),
          reason: '$foreground on $background',
        );
      }
    });

    test('dark scheme meets normal text contrast requirements', () {
      const scheme = AppColorSchemes.dark;

      final pairs = <(Color, Color)>[
        (scheme.onPrimary, scheme.primary),
        (scheme.onPrimaryContainer, scheme.primaryContainer),
        (scheme.onSecondary, scheme.secondary),
        (scheme.onSecondaryContainer, scheme.secondaryContainer),
        (scheme.onTertiary, scheme.tertiary),
        (scheme.onError, scheme.error),
        (scheme.onErrorContainer, scheme.errorContainer),
        (scheme.onSurface, scheme.surface),
        (scheme.onSurfaceVariant, scheme.surface),
        (scheme.onSurface, AppColors.darkBackground),
        (scheme.onSurfaceVariant, AppColors.darkBackground),
        (scheme.onSurface, scheme.surfaceContainerHighest),
        (scheme.onSurfaceVariant, scheme.surfaceContainerHighest),
        (scheme.onInverseSurface, scheme.inverseSurface),
      ];

      for (final (foreground, background) in pairs) {
        expect(
          contrastRatio(foreground, background),
          greaterThanOrEqualTo(4.5),
          reason: '$foreground on $background',
        );
      }
    });
  });
}
