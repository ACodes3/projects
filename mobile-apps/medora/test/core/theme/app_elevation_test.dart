import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_elevation.dart';

void main() {
  group('AppElevation', () {
    test('defines an ascending non-negative elevation scale', () {
      const values = [
        AppElevation.none,
        AppElevation.level1,
        AppElevation.level2,
        AppElevation.level3,
        AppElevation.level4,
        AppElevation.level5,
      ];

      expect(values.first, 0);

      for (var index = 1; index < values.length; index++) {
        expect(values[index], greaterThan(values[index - 1]));
      }
    });

    test('maintains the intended surface hierarchy', () {
      expect(AppElevation.flatCard, lessThan(AppElevation.card));

      expect(AppElevation.card, lessThan(AppElevation.raisedCard));

      expect(AppElevation.raisedCard, lessThan(AppElevation.bottomNavigation));

      expect(AppElevation.bottomNavigation, lessThan(AppElevation.dialog));
    });

    test('preserves flat interactive components', () {
      expect(AppElevation.button, AppElevation.none);
      expect(AppElevation.iconButton, AppElevation.none);
      expect(AppElevation.appBar, AppElevation.none);

      expect(AppElevation.scrolledAppBar, greaterThan(AppElevation.appBar));

      expect(
        AppElevation.floatingActionButton,
        greaterThan(AppElevation.button),
      );
    });
  });
}
