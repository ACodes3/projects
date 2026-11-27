import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_colors.dart';

void main() {
  group('AppColors', () {
    test('preserves the approved brand palette', () {
      expect(AppColors.primaryLight.toARGB32(), 0xFFACCBD8);
      expect(AppColors.primary.toARGB32(), 0xFF739EAC);
      expect(AppColors.primaryDark.toARGB32(), 0xFF365F6D);
      expect(AppColors.secondary.toARGB32(), 0xFFDCEBF0);
      expect(AppColors.accent.toARGB32(), 0xFFEF827D);
    });

    test('defines distinct light and dark theme colors', () {
      expect(AppColors.lightBackground, isNot(AppColors.darkBackground));

      expect(AppColors.lightSurface, isNot(AppColors.darkSurface));

      expect(AppColors.lightTextPrimary, isNot(AppColors.darkTextPrimary));
    });

    test('defines distinct functional colors', () {
      final lightColors = {
        AppColors.success,
        AppColors.warning,
        AppColors.error,
        AppColors.information,
        AppColors.neutral,
      };

      final darkColors = {
        AppColors.darkSuccess,
        AppColors.darkWarning,
        AppColors.darkError,
        AppColors.darkInformation,
        AppColors.darkNeutral,
      };

      expect(lightColors, hasLength(5));
      expect(darkColors, hasLength(5));
    });
  });
}
