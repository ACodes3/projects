import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_radii.dart';

void main() {
  group('AppRadii', () {
    test('defines an ascending non-negative radius scale', () {
      const values = [
        AppRadii.none,
        AppRadii.xs,
        AppRadii.sm,
        AppRadii.md,
        AppRadii.lg,
        AppRadii.xl,
        AppRadii.xxl,
        AppRadii.xxxl,
      ];

      expect(values.first, 0);

      for (var index = 1; index < values.length; index++) {
        expect(values[index], greaterThan(values[index - 1]));
      }
    });

    test('maintains consistent card radius hierarchy', () {
      expect(AppRadii.compactCard, lessThan(AppRadii.card));

      expect(AppRadii.largeCard, greaterThan(AppRadii.card));

      expect(AppRadii.card, 20);
      expect(AppRadii.largeCard, 24);
    });

    test('defines consistent component radius aliases', () {
      expect(AppRadii.input, AppRadii.lg);
      expect(AppRadii.iconContainer, AppRadii.lg);
      expect(AppRadii.imageContainer, AppRadii.lg);
      expect(AppRadii.dialog, AppRadii.xxl);
      expect(AppRadii.bottomSheet, AppRadii.xxxl);
      expect(AppRadii.tooltip, AppRadii.sm);
      expect(AppRadii.dropdown, AppRadii.md);
      expect(AppRadii.snackbar, AppRadii.lg);
    });
  });
}
