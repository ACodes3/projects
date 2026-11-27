import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

void main() {
  group('Medora design system', () {
    Future<void> pumpDesignSystem(
      WidgetTester tester, {
      required ThemeMode themeMode,
      required double textScale,
    }) async {
      await tester.binding.setSurfaceSize(const Size(320, 640));

      addTearDown(() => tester.binding.setSurfaceSize(null));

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
          home: const _DesignSystemTestPage(),
        ),
      );

      await tester.pumpAndSettle();
    }

    void verifyComponentDimensions(WidgetTester tester) {
      final filledButton = tester.getSize(find.byType(FilledButton));

      final outlinedButton = tester.getSize(find.byType(OutlinedButton));

      final iconButton = tester.getSize(find.byType(IconButton));

      final inputField = tester.getSize(find.byType(TextField));

      expect(filledButton.height, greaterThanOrEqualTo(AppSizes.buttonHeight));

      expect(
        outlinedButton.height,
        greaterThanOrEqualTo(AppSizes.buttonHeight),
      );

      expect(iconButton.width, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      expect(iconButton.height, greaterThanOrEqualTo(AppSizes.minTouchTarget));

      expect(inputField.height, greaterThanOrEqualTo(AppSizes.inputMinHeight));
    }

    testWidgets('renders components correctly in light mode', (tester) async {
      await pumpDesignSystem(tester, themeMode: ThemeMode.light, textScale: 1);

      final context = tester.element(find.byType(_DesignSystemTestPage));

      expect(context.isDarkMode, isFalse);
      expect(context.appColors, AppTheme.light.colorScheme);

      expect(context.appTheme.cardTheme.shape, AppShapes.card);

      expect(context.appSemanticColors.success, isNotNull);

      expect(context.appShadows.card, isNotEmpty);

      verifyComponentDimensions(tester);

      expect(tester.takeException(), isNull);
    });

    testWidgets('renders components correctly in dark mode', (tester) async {
      await pumpDesignSystem(tester, themeMode: ThemeMode.dark, textScale: 1);

      final context = tester.element(find.byType(_DesignSystemTestPage));

      expect(context.isDarkMode, isTrue);

      expect(context.appColors, AppTheme.dark.colorScheme);

      expect(context.appTheme.cardTheme.shape, AppShapes.card);

      expect(context.appSemanticColors.success, isNotNull);

      expect(context.appShadows.card, isNotEmpty);

      verifyComponentDimensions(tester);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text in light mode', (tester) async {
      await pumpDesignSystem(tester, themeMode: ThemeMode.light, textScale: 2);

      final context = tester.element(find.byType(_DesignSystemTestPage));

      expect(MediaQuery.textScalerOf(context).scale(16), 32);

      expect(find.text('Medication details'), findsOneWidget);

      expect(find.text('Save medication'), findsOneWidget);

      verifyComponentDimensions(tester);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text in dark mode', (tester) async {
      await pumpDesignSystem(tester, themeMode: ThemeMode.dark, textScale: 2);

      final context = tester.element(find.byType(_DesignSystemTestPage));

      expect(context.isDarkMode, isTrue);

      expect(MediaQuery.textScalerOf(context).scale(16), 32);

      expect(find.text('Medication details'), findsOneWidget);

      expect(find.text('Save medication'), findsOneWidget);

      verifyComponentDimensions(tester);

      expect(tester.takeException(), isNull);
    });
  });
}

/// Test-only page used to verify the global design system.
///
/// This widget is not part of the production application.
class _DesignSystemTestPage extends StatelessWidget {
  const _DesignSystemTestPage();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.pageHorizontal),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Medication details', style: context.appText.headlineMedium),

              const SizedBox(height: AppSpacing.sectionGap),

              Card(
                child: Padding(
                  padding: const EdgeInsets.all(AppSpacing.cardPadding),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Daily treatment',
                        style: context.appText.titleMedium,
                      ),

                      const SizedBox(height: AppSpacing.componentGap),

                      Text(
                        'Follow the instructions provided '
                        'by your healthcare professional.',
                        style: context.appText.bodyLarge,
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: AppSpacing.formFieldGap),

              const TextField(
                decoration: InputDecoration(labelText: 'Medication name'),
              ),

              const SizedBox(height: AppSpacing.formFieldGap),

              FilledButton(
                onPressed: () {},
                child: const Text('Save medication'),
              ),

              const SizedBox(height: AppSpacing.buttonGap),

              OutlinedButton(onPressed: () {}, child: const Text('Cancel')),

              const SizedBox(height: AppSpacing.componentGap),

              Align(
                alignment: AlignmentDirectional.centerStart,
                child: IconButton(
                  onPressed: () {},
                  tooltip: 'Medication information',
                  icon: const Icon(Icons.info_outline),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
