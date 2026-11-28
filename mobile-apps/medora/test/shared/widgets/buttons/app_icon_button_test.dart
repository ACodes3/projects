import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_icon_button.dart';

void main() {
  group('AppIconButton', () {
    Future<void> pumpIconButton(
      WidgetTester tester,
      AppIconButton button, {
      ThemeMode themeMode = ThemeMode.light,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          home: Scaffold(body: Center(child: button)),
        ),
      );

      await tester.pumpAndSettle();
    }

    testWidgets('provides an accessible tooltip and executes action', (
      tester,
    ) async {
      var presses = 0;

      await pumpIconButton(
        tester,
        AppIconButton(
          icon: Icons.edit_outlined,
          tooltip: 'Edit medication',
          onPressed: () {
            presses++;
          },
        ),
      );

      expect(find.byIcon(Icons.edit_outlined), findsOneWidget);

      expect(find.byTooltip('Edit medication'), findsOneWidget);

      final size = tester.getSize(find.byType(IconButton));

      expect(size.width, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      expect(size.height, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      await tester.tap(find.byType(IconButton));
      await tester.pumpAndSettle();

      expect(presses, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports disabled icon actions', (tester) async {
      await pumpIconButton(
        tester,
        const AppIconButton(
          icon: Icons.edit_outlined,
          tooltip: 'Edit medication',
          onPressed: null,
        ),
      );

      final button = tester.widget<IconButton>(find.byType(IconButton));

      expect(button.onPressed, isNull);
      expect(tester.takeException(), isNull);
    });

    testWidgets('uses semantic error colors in both themes', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpIconButton(
          tester,
          AppIconButton(
            icon: Icons.delete_outline,
            tooltip: 'Delete medication',
            isDestructive: true,
            onPressed: () {},
          ),
          themeMode: mode,
        );

        final button = tester.widget<IconButton>(find.byType(IconButton));

        final expectedTheme = mode == ThemeMode.dark
            ? AppTheme.dark
            : AppTheme.light;

        expect(
          button.style?.foregroundColor?.resolve({}),
          expectedTheme.colorScheme.error,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
