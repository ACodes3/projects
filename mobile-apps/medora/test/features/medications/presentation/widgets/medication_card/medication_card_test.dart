import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/medications/presentation/models/medication_card_data.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card_identity.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card_schedule_status.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card_status_capsule.dart';
import 'package:medora/features/medications/presentation/widgets/medication_card/medication_card_stock_status.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  const scheduledMedication = MedicationCardData(
    id: 'test-medication-1',
    name: 'Test medication',
    genericIngredient: 'Test ingredient',
    strength: 'Test strength',
    dosageForm: 'Tablet',
    treatmentType: MedicationCardTreatmentType.scheduled,
    nextAdministrationLabel: 'Next dose: 08:00',
    stockStatus: MedicationCardStockStatus.available,
    stockLabel: '12 tablets',
  );

  Future<void> pumpCard(
    WidgetTester tester,
    MedicationCardData data, {
    VoidCallback? onDetailsTap,
    VoidCallback? onOptionsTap,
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

        home: AppPage(
          body: AppContent(
            child: MedicationCard(
              data: data,
              onDetailsTap: onDetailsTap ?? () {},
              onOptionsTap: onOptionsTap ?? () {},
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('MedicationCard', () {
    testWidgets('renders medication identity using independent components', (
      tester,
    ) async {
      await pumpCard(tester, scheduledMedication);

      expect(find.byType(MedicationCardIdentity), findsOneWidget);

      expect(find.byType(MedicationCardScheduleStatus), findsOneWidget);

      expect(find.byType(MedicationCardStockStatusView), findsOneWidget);

      expect(find.byType(MedicationCardStatusCapsule), findsNWidgets(2));

      expect(find.text('Test medication'), findsOneWidget);

      expect(find.text('Test ingredient'), findsOneWidget);

      expect(find.text('Test strength · Tablet'), findsOneWidget);

      expect(find.byType(AppCircularIconButton), findsNWidgets(2));

      expect(tester.takeException(), isNull);
    });

    testWidgets('displays supplied schedule and inventory information', (
      tester,
    ) async {
      await pumpCard(tester, scheduledMedication);

      expect(find.text('Next dose: 08:00'), findsOneWidget);

      expect(find.text('In stock · 12 tablets'), findsOneWidget);

      expect(find.text('Scheduled'), findsOneWidget);

      expect(find.text('Stock unavailable'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('as-needed medication does not display a scheduled dose', (
      tester,
    ) async {
      await pumpCard(
        tester,
        const MedicationCardData(
          id: 'test-medication-2',
          name: 'Test PRN medication',
          treatmentType: MedicationCardTreatmentType.asNeeded,
          nextAdministrationLabel: 'Next dose: 08:00',
          stockStatus: MedicationCardStockStatus.notTracked,
        ),
      );

      expect(find.text('As needed'), findsOneWidget);

      expect(find.text('PRN'), findsOneWidget);

      expect(find.text('Stock not tracked'), findsOneWidget);

      expect(find.text('Next dose: 08:00'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('archived medication retains its original treatment type', (
      tester,
    ) async {
      await pumpCard(
        tester,
        const MedicationCardData(
          id: 'test-medication-3',
          name: 'Archived test medication',
          treatmentType: MedicationCardTreatmentType.scheduled,
          nextAdministrationLabel: 'Next dose: 08:00',
          isArchived: true,
        ),
      );

      expect(find.text('Archived'), findsOneWidget);

      expect(find.text('Scheduled'), findsOneWidget);

      expect(find.text('Next dose: 08:00'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('options and details execute independent callbacks', (
      tester,
    ) async {
      var detailsCalls = 0;
      var optionsCalls = 0;

      await pumpCard(
        tester,
        scheduledMedication,

        onDetailsTap: () {
          detailsCalls++;
        },

        onOptionsTap: () {
          optionsCalls++;
        },
      );

      await tester.tap(find.byTooltip('Options for Test medication'));

      await tester.pumpAndSettle();

      expect(optionsCalls, 1);
      expect(detailsCalls, 0);

      await tester.tap(find.byTooltip('View Test medication details'));

      await tester.pumpAndSettle();

      expect(optionsCalls, 1);
      expect(detailsCalls, 1);

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'distinguishes all inventory states without inventing quantities',
      (tester) async {
        const cases = [
          (
            status: MedicationCardStockStatus.unavailable,
            expected: 'Stock unavailable',
          ),
          (
            status: MedicationCardStockStatus.notTracked,
            expected: 'Stock not tracked',
          ),
          (status: MedicationCardStockStatus.available, expected: 'In stock'),
          (status: MedicationCardStockStatus.lowStock, expected: 'Low stock'),
          (
            status: MedicationCardStockStatus.outOfStock,
            expected: 'Out of stock',
          ),
        ];

        for (final item in cases) {
          await pumpCard(
            tester,
            MedicationCardData(
              id: 'test-medication-4',
              name: 'Test medication',
              treatmentType: MedicationCardTreatmentType.scheduled,
              stockStatus: item.status,
            ),
          );

          expect(find.text(item.expected), findsOneWidget);

          expect(find.text('Next dose unavailable'), findsOneWidget);

          final stockCapsule = tester.widget<MedicationCardStatusCapsule>(
            find.descendant(
              of: find.byType(MedicationCardStockStatusView),
              matching: find.byType(MedicationCardStatusCapsule),
            ),
          );

          expect(
            stockCapsule.isCritical,
            item.status == MedicationCardStockStatus.outOfStock,
          );

          expect(tester.takeException(), isNull);
        }
      },
    );

    testWidgets('supports narrow screens and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpCard(
          tester,
          const MedicationCardData(
            id: 'test-medication-5',
            name: 'Medication with a long display name',
            genericIngredient: 'Long generic ingredient name',
            strength: 'Test strength',
            dosageForm: 'Modified-release tablet',
            treatmentType: MedicationCardTreatmentType.scheduled,
            stockStatus: MedicationCardStockStatus.lowStock,
            stockLabel: '3 tablets',
            nextAdministrationLabel: 'Next dose: 08:00',
          ),
          mode: mode,
          size: const Size(320, 640),
          textScale: 2,
        );

        final scheduleFinder = find.byType(MedicationCardScheduleStatus);

        final stockFinder = find.byType(MedicationCardStockStatusView);

        expect(scheduleFinder, findsOneWidget);
        expect(stockFinder, findsOneWidget);

        final scheduleRect = tester.getRect(scheduleFinder);

        final stockRect = tester.getRect(stockFinder);

        expect(scheduleRect.bottom, lessThan(stockRect.top));

        expect(scheduleRect.width, closeTo(stockRect.width, 0.1));

        final detailsFinder = find.byTooltip(
          'View Medication with a long display name details',
        );

        await tester.ensureVisible(detailsFinder);
        await tester.pumpAndSettle();

        expect(detailsFinder.hitTestable(), findsOneWidget);

        final context = tester.element(find.byType(MedicationCard));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
