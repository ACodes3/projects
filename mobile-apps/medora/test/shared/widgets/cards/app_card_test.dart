import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shadows.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';

void main() {
  group('AppCard', () {
    Future<void> pumpCard(
      WidgetTester tester,
      AppCard card, {
      ThemeMode themeMode = ThemeMode.light,
      double textScale = 1,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          builder: (context, child) {
            return MediaQuery(
              data: MediaQuery.of(context)
                  .copyWith(textScaler: TextScaler.linear(textScale)),
              child: child!,
            );
          },
          home: Scaffold(
            body: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 280),
                child: card,
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
    }

    Finder cardMaterial() {
      return find.descendant(
        of: find.byType(AppSurface),
        matching: find.byType(Material),
      );
    }

    testWidgets('uses the correct padding and shape for each size', (
      tester,
    ) async {
      const contentKey = ValueKey('card-content');

      for (final size in AppSurfaceSize.values) {
        await pumpCard(
          tester,
          AppCard(
            size: size,
            child: const SizedBox(key: contentKey, width: 40, height: 40),
          ),
        );

        final expectedPadding = switch (size) {
          AppSurfaceSize.compact => AppSpacing.compactCardPadding,
          AppSurfaceSize.standard => AppSpacing.cardPadding,
          AppSurfaceSize.large => AppSpacing.largeCardPadding,
        };

        final expectedRadius = switch (size) {
          AppSurfaceSize.compact => AppShapes.compactCardRadius,
          AppSurfaceSize.standard => AppShapes.cardRadius,
          AppSurfaceSize.large => AppShapes.largeCardRadius,
        };

        final material = tester.widget<Material>(cardMaterial());

        final shape = material.shape as RoundedRectangleBorder;

        expect(shape.borderRadius, expectedRadius);

        final cardRect = tester.getRect(cardMaterial());

        final contentRect = tester.getRect(find.byKey(contentKey));

        expect(contentRect.left - cardRect.left, expectedPadding);

        expect(contentRect.top - cardRect.top, expectedPadding);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('applies default elevation based on variant', (tester) async {
      for (final variant in AppSurfaceVariant.values) {
        await pumpCard(
          tester,
          AppCard(variant: variant, child: const Text('Card content')),
        );

        final surface = tester.widget<AppSurface>(find.byType(AppSurface));

        expect(surface.elevated, variant == AppSurfaceVariant.standard);
      }
    });

    testWidgets('uses theme-aware custom shadows', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpCard(
          tester,
          const AppCard(elevated: true, child: Text('Elevated card')),
          themeMode: mode,
        );

        final expectedShadows = mode == ThemeMode.dark
            ? AppShadows.dark.card
            : AppShadows.light.card;

        final decorationFinder = find.descendant(
          of: find.byType(AppSurface),
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is DecoratedBox &&
                widget.decoration is BoxDecoration &&
                (widget.decoration as BoxDecoration).boxShadow != null,
          ),
        );

        expect(decorationFinder, findsWidgets);

        final decoratedBox = tester.widget<DecoratedBox>(
          decorationFinder.first,
        );

        final decoration = decoratedBox.decoration as BoxDecoration;

        expect(decoration.boxShadow, expectedShadows);

        final material = tester.widget<Material>(cardMaterial());

        expect(material.elevation, 0);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('supports custom padding and disabled elevation', (
      tester,
    ) async {
      const contentKey = ValueKey('custom-content');

      await pumpCard(
        tester,
        const AppCard(
          padding: EdgeInsets.zero,
          elevated: false,
          child: SizedBox(key: contentKey, width: 40, height: 40),
        ),
      );

      final surface = tester.widget<AppSurface>(find.byType(AppSurface));

      expect(surface.elevated, isFalse);

      expect(
        tester.getRect(find.byKey(contentKey)),
        tester.getRect(cardMaterial()),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports interaction and enlarged text', (tester) async {
      var taps = 0;

      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpCard(
          tester,
          AppCard(
            onTap: () {
              taps++;
            },
            child: const Text('View medication information'),
          ),
          themeMode: mode,
          textScale: 2,
        );

        expect(find.text('View medication information'), findsOneWidget);

        await tester.tap(find.byType(InkWell));
        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
      }

      expect(taps, 2);
    });
  });
}
