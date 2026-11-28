import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_elevation.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';

void main() {
  group('AppSurface', () {
    Future<void> pumpSurface(
      WidgetTester tester,
      AppSurface surface, {
      ThemeMode themeMode = ThemeMode.light,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          home: Scaffold(body: Center(child: surface)),
        ),
      );

      await tester.pumpAndSettle();
    }

    Finder surfaceMaterial() {
      return find.descendant(
        of: find.byType(AppSurface),
        matching: find.byType(Material),
      );
    }

    testWidgets('renders content using centralized geometry', (tester) async {
      await pumpSurface(
        tester,
        const AppSurface(child: Text('Surface content')),
      );

      expect(find.text('Surface content'), findsOneWidget);

      final material = tester.widget<Material>(surfaceMaterial());

      final shape = material.shape as RoundedRectangleBorder;

      expect(shape.borderRadius, AppShapes.cardRadius);

      expect(material.elevation, AppElevation.none);

      expect(material.clipBehavior, Clip.antiAlias);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses appropriate surface colors in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        final colors = theme.colorScheme;

        for (final variant in AppSurfaceVariant.values) {
          await pumpSurface(
            tester,
            AppSurface(variant: variant, child: const Text('Surface content')),
            themeMode: mode,
          );

          final material = tester.widget<Material>(surfaceMaterial());

          final expectedColor = switch (variant) {
            AppSurfaceVariant.standard => colors.surface,
            AppSurfaceVariant.tinted => colors.surfaceContainerHighest,
            AppSurfaceVariant.outlined => colors.surface,
            AppSurfaceVariant.primary => colors.primary,
          };

          expect(material.color, expectedColor);

          final expectedForeground = variant == AppSurfaceVariant.primary
              ? colors.onPrimary
              : colors.onSurface;

          expect(material.textStyle?.color, expectedForeground);

          expect(tester.takeException(), isNull);
        }
      }
    });

    testWidgets('outlined surfaces use the centralized border', (tester) async {
      await pumpSurface(
        tester,
        const AppSurface(
          variant: AppSurfaceVariant.outlined,
          child: Text('Outlined content'),
        ),
      );

      final material = tester.widget<Material>(surfaceMaterial());

      final shape = material.shape as RoundedRectangleBorder;

      expect(shape.side.color, AppTheme.light.colorScheme.outlineVariant);

      expect(shape.side.width, AppSizes.borderWidth);

      expect(tester.takeException(), isNull);
    });

    testWidgets('interactive surfaces execute their action', (tester) async {
      var taps = 0;

      await pumpSurface(
        tester,
        AppSurface(
          onTap: () {
            taps++;
          },
          child: const SizedBox(width: 20, height: 20),
        ),
      );

      final inkWell = find.byType(InkWell);

      expect(inkWell, findsOneWidget);

      final size = tester.getSize(inkWell);

      expect(size.width, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      expect(size.height, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      await tester.tap(inkWell);
      await tester.pumpAndSettle();

      expect(taps, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('noninteractive surfaces have no tap handler', (tester) async {
      await pumpSurface(
        tester,
        const AppSurface(child: Text('Static content')),
      );

      expect(find.byType(InkWell), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });
}
