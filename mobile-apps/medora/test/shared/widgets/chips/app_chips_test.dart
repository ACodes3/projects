import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/chips/app_chips.dart';

void main() {
  Future<void> pumpChips(
    WidgetTester tester,
    Widget child, {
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
          body: Center(child: SizedBox(width: 280, child: child)),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppCategoryChip', () {
    testWidgets('renders an informational category and icon', (tester) async {
      await pumpChips(
        tester,
        const AppCategoryChip(label: 'Tablet', icon: Icons.medication_outlined),
      );

      expect(find.byType(Chip), findsOneWidget);
      expect(find.text('Tablet'), findsOneWidget);

      expect(find.byIcon(Icons.medication_outlined), findsOneWidget);

      final chip = tester.widget<Chip>(find.byType(Chip));

      expect(chip.shape, AppShapes.chip);
      expect(chip.onDeleted, isNull);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses the correct category colors in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpChips(
          tester,
          const AppCategoryChip(label: 'Prescription'),
          themeMode: mode,
        );

        final chip = tester.widget<Chip>(find.byType(Chip));

        expect(chip.backgroundColor, theme.colorScheme.surfaceContainerHighest);

        expect(chip.labelStyle?.color, theme.colorScheme.onSurface);

        expect(chip.avatar, isNull);

        expect(tester.takeException(), isNull);
      }
    });
  });

  group('AppFilterChip', () {
    testWidgets('updates its controlled selection state', (tester) async {
      var selected = false;
      final changes = <bool>[];

      await pumpChips(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppFilterChip(
              label: 'Low stock',
              selected: selected,
              onSelected: (value) {
                changes.add(value);

                setState(() {
                  selected = value;
                });
              },
            );
          },
        ),
      );

      FilterChip activeChip() {
        return tester.widget<FilterChip>(find.byType(FilterChip));
      }

      expect(activeChip().selected, isFalse);

      await tester.tap(find.text('Low stock'));
      await tester.pumpAndSettle();

      expect(selected, isTrue);
      expect(activeChip().selected, isTrue);
      expect(activeChip().showCheckmark, isTrue);

      await tester.tap(find.text('Low stock'));
      await tester.pumpAndSettle();

      expect(selected, isFalse);
      expect(activeChip().selected, isFalse);

      expect(changes, [true, false]);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports disabled selection controls', (tester) async {
      await pumpChips(
        tester,
        const AppFilterChip(
          label: 'Archived',
          selected: false,
          onSelected: null,
        ),
      );

      final chip = tester.widget<FilterChip>(find.byType(FilterChip));

      expect(chip.onSelected, isNull);
      expect(chip.selected, isFalse);
      expect(tester.takeException(), isNull);
    });

    testWidgets('uses global geometry and minimum touch targets', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpChips(
          tester,
          Align(
            child: AppFilterChip(
              label: 'Active',
              selected: true,
              onSelected: (_) {},
            ),
          ),
          themeMode: mode,
        );

        final chip = tester.widget<FilterChip>(find.byType(FilterChip));

        expect(chip.shape, AppShapes.chip);

        expect(chip.selectedColor, theme.colorScheme.primaryContainer);

        expect(chip.materialTapTargetSize, MaterialTapTargetSize.padded);

        final size = tester.getSize(find.byType(FilterChip));

        expect(size.width, greaterThanOrEqualTo(AppSizes.minTouchTarget));

        expect(size.height, greaterThanOrEqualTo(AppSizes.minTouchTarget));

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('supports wrapped chip layouts with enlarged text', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpChips(
          tester,
          Wrap(
            spacing: AppSpacing.componentGap,
            runSpacing: AppSpacing.componentGap,
            children: [
              const AppCategoryChip(label: 'Prescription'),
              const AppCategoryChip(label: 'Capsule'),
              AppFilterChip(
                label: 'Low stock',
                selected: true,
                onSelected: (_) {},
              ),
              AppFilterChip(
                label: 'Archived',
                selected: false,
                onSelected: (_) {},
              ),
            ],
          ),
          themeMode: mode,
          textScale: 2,
        );

        expect(find.byType(Chip), findsNWidgets(2));

        expect(find.byType(FilterChip), findsNWidgets(2));

        expect(find.text('Prescription'), findsOneWidget);

        expect(find.text('Low stock'), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });
  });
}
