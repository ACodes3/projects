import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';

void main() {
  group('AppButton', () {
    Future<void> pumpButton(
      WidgetTester tester,
      AppButton button, {
      bool reducedMotion = false,
      double textScale = 1,
      ThemeMode themeMode = ThemeMode.light,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          builder: (context, child) {
            return MediaQuery(
              data: MediaQuery.of(context).copyWith(
                disableAnimations: reducedMotion,
                textScaler: TextScaler.linear(textScale),
              ),
              child: child!,
            );
          },
          home: Scaffold(
            body: Center(child: SizedBox(width: 260, child: button)),
          ),
        ),
      );
    }

    testWidgets('renders and executes the primary action', (tester) async {
      var presses = 0;

      await pumpButton(
        tester,
        AppButton(
          label: 'Save medication',
          onPressed: () {
            presses++;
          },
        ),
      );

      expect(find.byType(FilledButton), findsOneWidget);
      expect(find.text('Save medication'), findsOneWidget);

      await tester.tap(find.byType(FilledButton));
      await tester.pumpAndSettle();

      expect(presses, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('renders the appropriate button variants', (tester) async {
      for (final variant in AppButtonVariant.values) {
        await pumpButton(
          tester,
          AppButton(label: 'Action', variant: variant, onPressed: () {}),
        );

        await tester.pumpAndSettle();

        switch (variant) {
          case AppButtonVariant.primary:
            expect(find.byType(FilledButton), findsOneWidget);

          case AppButtonVariant.secondary:
            final button = tester.widget<FilledButton>(
              find.byType(FilledButton),
            );

            expect(
              button.style?.backgroundColor?.resolve({}),
              AppTheme.light.colorScheme.secondary,
            );

          case AppButtonVariant.destructive:
            final button = tester.widget<FilledButton>(
              find.byType(FilledButton),
            );

            expect(
              button.style?.backgroundColor?.resolve({}),
              AppTheme.light.colorScheme.error,
            );

          case AppButtonVariant.outlined:
            expect(find.byType(OutlinedButton), findsOneWidget);

          case AppButtonVariant.text:
            expect(find.byType(TextButton), findsOneWidget);
        }

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('disables the action when callback is null', (tester) async {
      await pumpButton(
        tester,
        const AppButton(label: 'Continue', onPressed: null),
      );

      final button = tester.widget<FilledButton>(find.byType(FilledButton));

      expect(button.onPressed, isNull);
      expect(tester.takeException(), isNull);
    });

    testWidgets('loading prevents repeated actions', (tester) async {
      var presses = 0;

      await pumpButton(
        tester,
        AppButton(
          label: 'Save medication',
          loadingLabel: 'Saving medication…',
          isLoading: true,
          onPressed: () {
            presses++;
          },
        ),
      );

      expect(find.text('Saving medication…'), findsOneWidget);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      final button = tester.widget<FilledButton>(find.byType(FilledButton));

      expect(button.onPressed, isNull);

      await tester.tap(find.byType(FilledButton));
      await tester.pump();

      expect(presses, 0);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports icons and full-width layout', (tester) async {
      await pumpButton(
        tester,
        AppButton(
          label: 'Add medication',
          icon: Icons.add,
          fullWidth: true,
          onPressed: () {},
        ),
      );

      expect(find.byIcon(Icons.add), findsOneWidget);

      final size = tester.getSize(find.byType(FilledButton));

      expect(size.width, 260);

      expect(size.height, greaterThanOrEqualTo(AppSizes.buttonHeight));

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses static loading feedback for reduced motion', (
      tester,
    ) async {
      await pumpButton(
        tester,
        AppButton(label: 'Save', isLoading: true, onPressed: () {}),
        reducedMotion: true,
      );

      expect(find.byType(CircularProgressIndicator), findsNothing);

      expect(find.byIcon(Icons.hourglass_empty), findsOneWidget);

      expect(find.text('Loading…'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text in both themes', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpButton(
          tester,
          AppButton(
            label: 'Save medication',
            icon: Icons.check,
            fullWidth: true,
            onPressed: () {},
          ),
          textScale: 2,
          themeMode: mode,
        );

        await tester.pumpAndSettle();

        expect(find.text('Save medication'), findsOneWidget);

        final size = tester.getSize(find.byType(FilledButton));

        expect(size.height, greaterThanOrEqualTo(AppSizes.buttonHeight));

        expect(tester.takeException(), isNull);
      }
    });
  });
}
