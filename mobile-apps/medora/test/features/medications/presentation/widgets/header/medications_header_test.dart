import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/medications/presentation/widgets/header/medications_header.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

void main() {
  Future<void> pumpHeader(
    WidgetTester tester,
    MedicationsHeader header, {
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

        home: AppPage(body: AppContent(child: header)),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('MedicationsHeader', () {
    testWidgets('renders a centered title and two circular actions', (
      tester,
    ) async {
      await pumpHeader(tester, const MedicationsHeader());

      final header = tester.widget<AppPageHeader>(find.byType(AppPageHeader));

      expect(header.title, 'Medications');
      expect(header.centered, isTrue);
      expect(header.compact, isFalse);
      expect(header.subtitle, isNull);

      expect(find.byType(AppCircularIconButton), findsNWidgets(2));

      expect(find.byIcon(Icons.tune), findsOneWidget);

      expect(find.byIcon(Icons.add), findsOneWidget);

      final headerRect = tester.getRect(find.byType(MedicationsHeader));

      final titleRect = tester.getRect(find.text('Medications'));

      expect(titleRect.center.dx, closeTo(headerRect.center.dx, 0.1));

      expect(tester.takeException(), isNull);
    });

    testWidgets('executes independent filter and add callbacks', (
      tester,
    ) async {
      var filterCalls = 0;
      var addCalls = 0;

      await pumpHeader(
        tester,
        MedicationsHeader(
          onFilterTap: () {
            filterCalls++;
          },

          onAddTap: () {
            addCalls++;
          },
        ),
      );

      await tester.tap(find.byTooltip('Filter medications'));

      await tester.pumpAndSettle();

      expect(filterCalls, 1);
      expect(addCalls, 0);

      await tester.tap(find.byTooltip('Add medication'));

      await tester.pumpAndSettle();

      expect(filterCalls, 1);
      expect(addCalls, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('keeps unimplemented actions disabled', (tester) async {
      await pumpHeader(tester, const MedicationsHeader());

      final buttons = tester.widgetList<IconButton>(find.byType(IconButton));

      expect(buttons.length, 2);

      for (final button in buttons) {
        expect(button.onPressed, isNull);
      }

      expect(tester.takeException(), isNull);
    });

    testWidgets('preserves layout with enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpHeader(
          tester,
          MedicationsHeader(onFilterTap: () {}, onAddTap: () {}),
          mode: mode,
          size: const Size(320, 640),
          textScale: 2,
        );

        final titleRect = tester.getRect(find.text('Medications'));

        final filterRect = tester.getRect(
          find.byType(AppCircularIconButton).first,
        );

        final addRect = tester.getRect(find.byType(AppCircularIconButton).last);

        expect(titleRect.left, greaterThanOrEqualTo(filterRect.right));

        expect(titleRect.right, lessThanOrEqualTo(addRect.left));

        expect(filterRect.width, greaterThanOrEqualTo(AppSizes.minTouchTarget));

        expect(addRect.height, greaterThanOrEqualTo(AppSizes.minTouchTarget));

        final context = tester.element(find.byType(MedicationsHeader));

        expect(
          Theme.of(context).brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
