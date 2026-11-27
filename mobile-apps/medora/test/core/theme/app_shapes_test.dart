import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_radii.dart';
import 'package:medora/core/theme/app_shapes.dart';

void main() {
  group('AppShapes', () {
    test('card shapes use the centralized border radii', () {
      expect(
        AppShapes.compactCard.borderRadius,
        const BorderRadius.all(Radius.circular(AppRadii.compactCard)),
      );

      expect(
        AppShapes.card.borderRadius,
        const BorderRadius.all(Radius.circular(AppRadii.card)),
      );

      expect(
        AppShapes.largeCard.borderRadius,
        const BorderRadius.all(Radius.circular(AppRadii.largeCard)),
      );
    });

    test('interactive components use the intended shapes', () {
      expect(AppShapes.button, isA<StadiumBorder>());
      expect(AppShapes.search, isA<StadiumBorder>());
      expect(AppShapes.navigation, isA<StadiumBorder>());
      expect(AppShapes.chip, isA<StadiumBorder>());
      expect(AppShapes.statusBadge, isA<StadiumBorder>());

      expect(AppShapes.iconButton, isA<CircleBorder>());
      expect(AppShapes.avatar, isA<CircleBorder>());

      expect(AppShapes.floatingActionButton, isA<CircleBorder>());

      expect(AppShapes.input.borderRadius, AppShapes.inputRadius);
    });

    test('overlay shapes use the intended corner geometry', () {
      expect(AppShapes.dialog.borderRadius, AppShapes.dialogRadius);

      expect(AppShapes.bottomSheet.borderRadius, AppShapes.bottomSheetRadius);

      const radius = AppShapes.bottomSheetRadius;

      expect(radius.topLeft, const Radius.circular(AppRadii.bottomSheet));

      expect(radius.topRight, const Radius.circular(AppRadii.bottomSheet));

      expect(radius.bottomLeft, Radius.zero);
      expect(radius.bottomRight, Radius.zero);

      expect(AppShapes.tooltip.borderRadius, AppShapes.tooltipRadius);

      expect(AppShapes.dropdown.borderRadius, AppShapes.dropdownRadius);

      expect(AppShapes.snackbar.borderRadius, AppShapes.snackbarRadius);
    });
  });
}
