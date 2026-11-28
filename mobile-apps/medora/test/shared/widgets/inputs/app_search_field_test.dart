import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/inputs/app_search_field.dart';

void main() {
  group('AppSearchField', () {
    Future<void> pumpSearch(
      WidgetTester tester,
      AppSearchField field, {
      ThemeMode themeMode = ThemeMode.light,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          home: Scaffold(
            body: Center(child: SizedBox(width: 280, child: field)),
          ),
        ),
      );

      await tester.pumpAndSettle();
    }

    testWidgets('renders the search field and rounded borders', (tester) async {
      final controller = TextEditingController();

      addTearDown(controller.dispose);

      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpSearch(
          tester,
          AppSearchField(controller: controller, label: 'Search medications'),
          themeMode: mode,
        );

        expect(find.text('Search medications'), findsOneWidget);

        expect(find.byIcon(Icons.search), findsOneWidget);

        expect(find.byTooltip('Clear search'), findsNothing);

        final field = tester.widget<TextField>(find.byType(TextField));

        final border = field.decoration!.enabledBorder as OutlineInputBorder;

        expect(border.borderRadius, AppShapes.radiusXxxl);

        expect(field.textInputAction, TextInputAction.search);

        expect(tester.takeException(), isNull);
      }

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('notifies changes and clears the active query', (tester) async {
      final controller = TextEditingController();
      final changes = <String>[];

      addTearDown(controller.dispose);

      await pumpSearch(
        tester,
        AppSearchField(controller: controller, onChanged: changes.add),
      );

      await tester.enterText(find.byType(TextField), 'Medication');

      await tester.pumpAndSettle();

      expect(changes, ['Medication']);

      expect(find.byTooltip('Clear search'), findsOneWidget);

      await tester.tap(find.byTooltip('Clear search'));

      await tester.pumpAndSettle();

      expect(controller.text, isEmpty);

      expect(changes, ['Medication', '']);

      expect(find.byTooltip('Clear search'), findsNothing);

      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('reacts to programmatic controller updates', (tester) async {
      final controller = TextEditingController();

      addTearDown(controller.dispose);

      await pumpSearch(tester, AppSearchField(controller: controller));

      expect(find.byTooltip('Clear search'), findsNothing);

      controller.text = 'Prescription';

      await tester.pumpAndSettle();

      expect(find.byTooltip('Clear search'), findsOneWidget);

      controller.clear();

      await tester.pumpAndSettle();

      expect(find.byTooltip('Clear search'), findsNothing);

      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('disables editing and the clear action', (tester) async {
      final controller = TextEditingController(text: 'Medication');

      addTearDown(controller.dispose);

      await pumpSearch(
        tester,
        AppSearchField(controller: controller, enabled: false),
      );

      final field = tester.widget<TextField>(find.byType(TextField));

      final clearButton = tester.widget<IconButton>(find.byType(IconButton));

      expect(field.enabled, isFalse);
      expect(clearButton.onPressed, isNull);

      expect(controller.text, 'Medication');

      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
