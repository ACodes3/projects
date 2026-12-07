import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/medications/presentation/widgets/overview/medication_overview_counter.dart';
import 'package:medora/features/medications/presentation/widgets/overview/medications_overview.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpOverview(
    WidgetTester tester,
    MedicationsOverview overview, {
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

        home: AppPage(body: AppContent(child: overview)),
      ),
    );

    await tester.pumpAndSettle();
  }

  Finder counter(String label) {
    return find.byWidgetPredicate(
      (widget) => widget is MedicationOverviewCounter && widget.label == label,
    );
  }

  Finder counterText(String label, String value) {
    return find.descendant(of: counter(label), matching: find.text(value));
  }

  group('MedicationsOverview', () {
    testWidgets('renders unavailable counts without inventing data', (
      tester,
    ) async {
      await pumpOverview(tester, const MedicationsOverview());

      expect(find.text('Medication overview'), findsOneWidget);

      expect(find.byType(MedicationOverviewCounter), findsNWidgets(2));

      expect(counterText('Scheduled', '—'), findsOneWidget);

      expect(counterText('As-needed', '—'), findsOneWidget);

      expect(find.text('Medication data not available yet'), findsOneWidget);

      expect(find.text('0'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('renders supplied counts including an actual zero', (
      tester,
    ) async {
      await pumpOverview(
        tester,
        const MedicationsOverview(scheduledCount: 5, asNeededCount: 0),
      );

      expect(counterText('Scheduled', '5'), findsOneWidget);

      expect(counterText('As-needed', '0'), findsOneWidget);

      expect(find.text('Medication data not available yet'), findsNothing);

      expect(find.text('—'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('preserves available counts when other data is missing', (
      tester,
    ) async {
      await pumpOverview(tester, const MedicationsOverview(scheduledCount: 3));

      expect(counterText('Scheduled', '3'), findsOneWidget);

      expect(counterText('As-needed', '—'), findsOneWidget);

      expect(find.text('Medication data not available yet'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpOverview(
          tester,
          const MedicationsOverview(scheduledCount: 10, asNeededCount: 4),
          mode: mode,
          size: const Size(320, 640),
          textScale: 2,
        );

        final scheduledFinder = counter('Scheduled');

        final asNeededFinder = counter('As-needed');

        expect(scheduledFinder, findsOneWidget);

        expect(asNeededFinder, findsOneWidget);

        final scheduledRect = tester.getRect(scheduledFinder);

        final asNeededRect = tester.getRect(asNeededFinder);

        expect(scheduledRect.width, closeTo(asNeededRect.width, 0.1));

        expect(scheduledRect.bottom, lessThan(asNeededRect.top));

        final context = tester.element(find.byType(MedicationsOverview));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });

  group('MedicationsPage overview integration', () {
    testWidgets('includes the independent medication overview', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          themeAnimationDuration: Duration.zero,
          home: const MedicationsPage(),
        ),
      );

      await tester.pumpAndSettle();

      expect(find.byType(MedicationsOverview), findsOneWidget);

      expect(find.byType(MedicationOverviewCounter), findsNWidgets(2));

      final overview = tester.widget<MedicationsOverview>(
        find.byType(MedicationsOverview),
      );

      expect(overview.scheduledCount, isNull);
      expect(overview.asNeededCount, isNull);

      expect(tester.takeException(), isNull);
    });
  });
}
