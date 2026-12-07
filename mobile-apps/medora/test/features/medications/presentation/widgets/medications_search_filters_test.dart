import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/medications/presentation/widgets/filters/medications_filters.dart';
import 'package:medora/features/medications/presentation/widgets/search/medications_search.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpComponent(WidgetTester tester, Widget component) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: ThemeMode.light,
        themeAnimationDuration: Duration.zero,
        home: AppPage(body: AppContent(child: component)),
      ),
    );

    await tester.pumpAndSettle();
  }

  Future<void> pumpPage(
    WidgetTester tester, {
    ThemeMode mode = ThemeMode.light,
    double textScale = 1,
    Size size = const Size(400, 800),
  }) async {
    await tester.binding.setSurfaceSize(size);

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: mode,
        themeAnimationDuration: Duration.zero,
        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          );
        },
        home: const MedicationsPage(),
      ),
    );

    await tester.pumpAndSettle();
  }

  Finder filterChip(String label) {
    return find.widgetWithText(ChoiceChip, label);
  }

  group('MedicationsSearch', () {
    testWidgets('reports query changes and supports clearing', (tester) async {
      final controller = TextEditingController();

      addTearDown(controller.dispose);

      final queries = <String>[];

      await pumpComponent(
        tester,
        MedicationsSearch(controller: controller, onChanged: queries.add),
      );

      expect(find.byType(SearchBar), findsOneWidget);

      expect(find.text('Search medications'), findsOneWidget);

      expect(find.byTooltip('Clear search'), findsNothing);

      await tester.enterText(find.byType(TextField), 'Example search');

      await tester.pumpAndSettle();

      expect(controller.text, 'Example search');

      expect(queries.last, 'Example search');

      expect(find.byTooltip('Clear search'), findsOneWidget);

      await tester.tap(find.byTooltip('Clear search'));

      await tester.pumpAndSettle();

      expect(controller.text, isEmpty);
      expect(queries.last, isEmpty);

      expect(find.byTooltip('Clear search'), findsNothing);

      await tester.pumpWidget(const SizedBox.shrink());

      expect(tester.takeException(), isNull);
    });
  });

  group('MedicationsFilters', () {
    testWidgets('renders all blueprint filter categories', (tester) async {
      await pumpComponent(
        tester,
        MedicationsFilters(
          selected: MedicationListFilter.all,
          onChanged: (_) {},
        ),
      );

      expect(find.byType(ChoiceChip), findsNWidgets(4));

      for (final filter in MedicationListFilter.values) {
        final finder = filterChip(filter.label);

        expect(finder, findsOneWidget);

        final chip = tester.widget<ChoiceChip>(finder);

        expect(chip.selected, filter == MedicationListFilter.all);
      }

      expect(tester.takeException(), isNull);
    });

    testWidgets('reports independent filter selection changes', (tester) async {
      var selected = MedicationListFilter.all;

      final selections = <MedicationListFilter>[];

      await pumpComponent(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return MedicationsFilters(
              selected: selected,
              onChanged: (value) {
                selections.add(value);

                setState(() {
                  selected = value;
                });
              },
            );
          },
        ),
      );

      for (final filter in [
        MedicationListFilter.scheduled,
        MedicationListFilter.asNeeded,
        MedicationListFilter.archived,
        MedicationListFilter.all,
      ]) {
        await tester.tap(filterChip(filter.label));

        await tester.pumpAndSettle();

        expect(selected, filter);
        expect(selections.last, filter);

        for (final category in MedicationListFilter.values) {
          final chip = tester.widget<ChoiceChip>(filterChip(category.label));

          expect(chip.selected, category == filter);
        }
      }

      expect(selections.length, 4);
      expect(tester.takeException(), isNull);
    });
  });

  group('MedicationsPage search and filtering', () {
    testWidgets('synchronizes header dialog and inline filters', (
      tester,
    ) async {
      await pumpPage(tester);

      expect(tester.widget<ChoiceChip>(filterChip('All')).selected, isTrue);

      await tester.tap(find.byTooltip('Filter medications'));

      await tester.pumpAndSettle();

      expect(find.text('Filter medications'), findsOneWidget);

      await tester.tap(filterChip('Archived').hitTestable());

      await tester.pumpAndSettle();

      expect(find.byType(MedicationsFilters), findsOneWidget);

      expect(
        tester.widget<ChoiceChip>(filterChip('Archived')).selected,
        isTrue,
      );

      expect(tester.widget<ChoiceChip>(filterChip('All')).selected, isFalse);

      await tester.tap(filterChip('Scheduled'));

      await tester.pumpAndSettle();

      expect(
        tester.widget<ChoiceChip>(filterChip('Scheduled')).selected,
        isTrue,
      );

      // Closing the dialog must preserve the filter.
      await tester.tap(find.byTooltip('Filter medications'));

      await tester.pumpAndSettle();

      await tester.tap(find.text('Close'));

      await tester.pumpAndSettle();

      expect(
        tester.widget<ChoiceChip>(filterChip('Scheduled')).selected,
        isTrue,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('search and filter selection remain independent', (
      tester,
    ) async {
      await pumpPage(tester);

      await tester.tap(filterChip('As-needed'));

      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField), 'Example query');

      await tester.pumpAndSettle();

      expect(
        find.text(
          'No medication records are available '
          'to search yet.',
        ),
        findsOneWidget,
      );

      expect(
        tester.widget<ChoiceChip>(filterChip('As-needed')).selected,
        isTrue,
      );

      await tester.tap(find.byTooltip('Clear search'));

      await tester.pumpAndSettle();

      expect(
        find.text(
          'No medication records are available '
          'for this filter yet.',
        ),
        findsOneWidget,
      );

      expect(
        tester.widget<ChoiceChip>(filterChip('As-needed')).selected,
        isTrue,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpPage(
          tester,
          mode: mode,
          textScale: 2,
          size: const Size(320, 640),
        );

        expect(find.byType(MedicationsSearch), findsOneWidget);

        expect(find.byType(MedicationsFilters), findsOneWidget);

        for (final filter in MedicationListFilter.values) {
          final finder = filterChip(filter.label);

          expect(finder, findsOneWidget);

          await tester.ensureVisible(finder);
          await tester.pumpAndSettle();

          expect(finder.hitTestable(), findsOneWidget);
        }

        final context = tester.element(find.byType(MedicationsFilters));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
