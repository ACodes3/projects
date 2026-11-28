import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_as_needed_card.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_medication_cards.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_scheduled_card.dart';
import 'package:medora/shared/widgets/cards/app_overview_card.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpComponent(
    WidgetTester tester,
    Widget component, {
    Size screenSize = const Size(400, 800),
  }) async {
    await tester.binding.setSurfaceSize(screenSize);

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        themeAnimationDuration: Duration.zero,

        home: AppPage(body: AppContent(child: component)),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('DashboardScheduledCard', () {
    testWidgets('renders independently and executes its callback', (
      tester,
    ) async {
      var scheduledActions = 0;

      await pumpComponent(
        tester,
        DashboardScheduledCard(
          description: 'Upcoming treatment',
          actionLabel: 'View plan',

          onTap: () {
            scheduledActions++;
          },
        ),
      );

      expect(find.text('Scheduled'), findsOneWidget);

      expect(find.text('Upcoming treatment'), findsOneWidget);

      expect(find.text('View plan'), findsOneWidget);

      expect(find.byType(AppOverviewCard), findsOneWidget);

      expect(find.byType(DashboardAsNeededCard), findsNothing);

      await tester.tap(find.text('Scheduled'));

      await tester.pumpAndSettle();

      expect(scheduledActions, 1);
      expect(tester.takeException(), isNull);
    });
  });

  group('DashboardAsNeededCard', () {
    testWidgets('renders independently and executes its callback', (
      tester,
    ) async {
      var asNeededActions = 0;

      await pumpComponent(
        tester,
        DashboardAsNeededCard(
          description: 'Available treatments',
          actionLabel: 'View list',

          onTap: () {
            asNeededActions++;
          },
        ),
      );

      expect(find.text('As needed'), findsOneWidget);

      expect(find.text('Available treatments'), findsOneWidget);

      expect(find.text('View list'), findsOneWidget);

      expect(find.byType(AppOverviewCard), findsOneWidget);

      expect(find.byType(DashboardScheduledCard), findsNothing);

      await tester.tap(find.text('As needed'));

      await tester.pumpAndSettle();

      expect(asNeededActions, 1);
      expect(tester.takeException(), isNull);
    });
  });

  group('DashboardMedicationCards', () {
    testWidgets('maintains equal dimensions and independent actions', (
      tester,
    ) async {
      var scheduledActions = 0;
      var asNeededActions = 0;

      await pumpComponent(
        tester,
        DashboardMedicationCards(
          onScheduledTap: () {
            scheduledActions++;
          },

          onAsNeededTap: () {
            asNeededActions++;
          },
        ),
      );

      final scheduledFinder = find.byType(DashboardScheduledCard);

      final asNeededFinder = find.byType(DashboardAsNeededCard);

      expect(scheduledFinder, findsOneWidget);
      expect(asNeededFinder, findsOneWidget);

      final scheduledRect = tester.getRect(scheduledFinder);

      final asNeededRect = tester.getRect(asNeededFinder);

      expect(scheduledRect.width, closeTo(asNeededRect.width, 0.1));

      expect(scheduledRect.height, closeTo(asNeededRect.height, 0.1));

      expect(scheduledRect.top, closeTo(asNeededRect.top, 0.1));

      expect(scheduledRect.right, lessThan(asNeededRect.left));

      await tester.tap(find.text('Scheduled'));

      await tester.pumpAndSettle();

      expect(scheduledActions, 1);
      expect(asNeededActions, 0);

      await tester.tap(find.text('As needed'));

      await tester.pumpAndSettle();

      expect(scheduledActions, 1);
      expect(asNeededActions, 1);

      expect(tester.takeException(), isNull);
    });

    testWidgets('stacks cards vertically on narrow screens', (tester) async {
      await pumpComponent(
        tester,
        DashboardMedicationCards(onScheduledTap: () {}, onAsNeededTap: () {}),

        screenSize: const Size(320, 640),
      );

      final scheduledRect = tester.getRect(find.byType(DashboardScheduledCard));

      final asNeededRect = tester.getRect(find.byType(DashboardAsNeededCard));

      expect(scheduledRect.width, closeTo(asNeededRect.width, 0.1));

      expect(scheduledRect.left, closeTo(asNeededRect.left, 0.1));

      expect(scheduledRect.bottom, lessThan(asNeededRect.top));

      expect(tester.takeException(), isNull);
    });
  });
}
