import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/medications/presentation/models/medication_card_data.dart';
import 'package:medora/features/medications/presentation/widgets/filters/medications_filters.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card.dart';
import 'package:medora/features/medications/presentation/widgets/medication_list/medication_list_empty_state.dart';
import 'package:medora/features/medications/presentation/widgets/medication_list/medications_list.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  const firstMedication = MedicationCardData(
    id: 'test-medication-1',
    name: 'First test medication',
    treatmentType: MedicationCardTreatmentType.scheduled,
  );

  const secondMedication = MedicationCardData(
    id: 'test-medication-2',
    name: 'Second test medication',
    treatmentType: MedicationCardTreatmentType.asNeeded,
  );

  Future<void> pumpList(
    WidgetTester tester,
    MedicationsList list, {
    ThemeMode mode = ThemeMode.light,
    Size size = const Size(400, 800),
    double textScale = 1,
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

        home: AppPage(body: AppContent(child: list)),
      ),
    );

    await tester.pumpAndSettle();
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('MedicationsList', () {
    testWidgets('distinguishes unavailable data from an empty collection', (
      tester,
    ) async {
      await pumpList(
        tester,
        const MedicationsList.unavailable(
          searchQuery: '',
          filter: MedicationListFilter.all,
        ),
      );

      expect(find.text('Your medications'), findsOneWidget);

      expect(find.text('Medication data unavailable'), findsOneWidget);

      expect(find.byType(MedicationListEmptyState), findsOneWidget);

      expect(find.byType(MedicationCard), findsNothing);

      expect(find.text('No medications yet'), findsNothing);

      final emptyState = tester.widget<MedicationListEmptyState>(
        find.byType(MedicationListEmptyState),
      );

      expect(emptyState.dataAvailable, isFalse);
      expect(tester.takeException(), isNull);
    });

    testWidgets('renders an actual empty medication collection', (
      tester,
    ) async {
      await pumpList(
        tester,
        MedicationsList(
          items: const [],
          searchQuery: '',
          filter: MedicationListFilter.all,
          onDetailsTap: (_) {},
          onOptionsTap: (_) {},
        ),
      );

      expect(find.text('No medications yet'), findsOneWidget);

      expect(
        find.text('Add your first medication using the plus button.'),
        findsOneWidget,
      );

      expect(find.text('Medication data unavailable'), findsNothing);

      expect(find.byType(MedicationCard), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('renders empty search results', (tester) async {
      await pumpList(
        tester,
        MedicationsList(
          items: const [],
          searchQuery: 'Example query',
          filter: MedicationListFilter.scheduled,
          onDetailsTap: (_) {},
          onOptionsTap: (_) {},
        ),
      );

      expect(find.text('No matching medications'), findsOneWidget);

      expect(
        find.text('Try another search or change your filters.'),
        findsOneWidget,
      );

      expect(find.byType(MedicationCard), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('renders empty filter results', (tester) async {
      for (final filter in [
        MedicationListFilter.scheduled,
        MedicationListFilter.asNeeded,
        MedicationListFilter.archived,
      ]) {
        await pumpList(
          tester,
          MedicationsList(
            items: const [],
            searchQuery: '',
            filter: filter,
            onDetailsTap: (_) {},
            onOptionsTap: (_) {},
          ),
        );

        expect(
          find.text('No ${filter.label.toLowerCase()} medications'),
          findsOneWidget,
        );

        expect(
          find.text('There are no medications in this category.'),
          findsOneWidget,
        );

        expect(find.byType(MedicationCard), findsNothing);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('preserves supplied order and independent record actions', (
      tester,
    ) async {
      final detailsIds = <String>[];
      final optionsIds = <String>[];

      await pumpList(
        tester,
        MedicationsList(
          items: const [secondMedication, firstMedication],
          searchQuery: '',
          filter: MedicationListFilter.all,

          onDetailsTap: (record) {
            detailsIds.add(record.id);
          },

          onOptionsTap: (record) {
            optionsIds.add(record.id);
          },
        ),
      );

      final cards = tester
          .widgetList<MedicationCard>(find.byType(MedicationCard))
          .toList();

      expect(cards.length, 2);
      expect(cards[0].data.id, secondMedication.id);
      expect(cards[1].data.id, firstMedication.id);

      expect(cards[0].key, ValueKey(secondMedication.id));

      expect(cards[1].key, ValueKey(firstMedication.id));

      expect(find.byType(MedicationListEmptyState), findsNothing);

      await tapVisible(
        tester,
        find.byTooltip('View Second test medication details'),
      );

      expect(detailsIds, [secondMedication.id]);
      expect(optionsIds, isEmpty);

      await tapVisible(
        tester,
        find.byTooltip('Options for First test medication'),
      );

      expect(detailsIds, [secondMedication.id]);
      expect(optionsIds, [firstMedication.id]);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpList(
          tester,
          const MedicationsList.unavailable(
            searchQuery: '',
            filter: MedicationListFilter.all,
          ),
          mode: mode,
          size: const Size(320, 640),
          textScale: 2,
        );

        expect(find.text('Your medications'), findsOneWidget);

        final emptyStateTitle = find.text('Medication data unavailable');

        expect(emptyStateTitle, findsOneWidget);

        await tester.ensureVisible(emptyStateTitle);
        await tester.pumpAndSettle();

        expect(emptyStateTitle.hitTestable(), findsOneWidget);

        final context = tester.element(find.byType(MedicationsList));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
