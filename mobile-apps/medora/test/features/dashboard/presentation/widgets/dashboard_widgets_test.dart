import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_quick_action.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_quick_actions.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_treatment_overview.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpComponent(WidgetTester tester, Widget component) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        themeAnimationDuration: Duration.zero,

        home: AppPage(body: AppContent(child: component)),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('DashboardQuickActions', () {
    testWidgets('each quick action executes its independent callback', (
      tester,
    ) async {
      var documentsActions = 0;
      var plansActions = 0;
      var downloadActions = 0;

      await pumpComponent(
        tester,
        DashboardQuickActions(
          onDocumentsTap: () {
            documentsActions++;
          },

          onPlansTap: () {
            plansActions++;
          },

          onDownloadTap: () {
            downloadActions++;
          },
        ),
      );

      expect(find.byType(DashboardQuickAction), findsNWidgets(3));

      await tester.tap(find.text('Documents'));
      await tester.pumpAndSettle();

      expect(documentsActions, 1);
      expect(plansActions, 0);
      expect(downloadActions, 0);

      await tester.tap(find.text('Plans'));
      await tester.pumpAndSettle();

      expect(documentsActions, 1);
      expect(plansActions, 1);
      expect(downloadActions, 0);

      await tester.tap(find.text('Download'));
      await tester.pumpAndSettle();

      expect(documentsActions, 1);
      expect(plansActions, 1);
      expect(downloadActions, 1);

      expect(tester.takeException(), isNull);
    });

    testWidgets('download remains unavailable without its callback', (
      tester,
    ) async {
      await pumpComponent(
        tester,
        DashboardQuickActions(onDocumentsTap: () {}, onPlansTap: () {}),
      );

      final downloadFinder = find.byWidgetPredicate(
        (widget) =>
            widget is DashboardQuickAction && widget.label == 'Download',
      );

      expect(downloadFinder, findsOneWidget);

      final download = tester.widget<DashboardQuickAction>(downloadFinder);

      expect(download.onTap, isNull);

      expect(find.byTooltip('Download is not available yet'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });
  });

  group('DashboardTreatmentOverview', () {
    testWidgets('renders independently and executes its records action', (
      tester,
    ) async {
      var recordsActions = 0;

      await pumpComponent(
        tester,
        DashboardTreatmentOverview(
          onOpenRecords: () {
            recordsActions++;
          },
        ),
      );

      expect(find.text('Treatment overview'), findsOneWidget);

      expect(find.text('No treatment data yet'), findsOneWidget);

      expect(find.byType(DashboardQuickActions), findsNothing);

      await tester.tap(find.byTooltip('Open treatment records'));

      await tester.pumpAndSettle();

      expect(recordsActions, 1);

      expect(tester.takeException(), isNull);
    });
  });
}
