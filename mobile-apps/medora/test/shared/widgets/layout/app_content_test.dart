import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  group('AppContent', () {
    const contentKey = ValueKey('test-content');

    Future<void> pumpContent(
      WidgetTester tester, {
      required double width,
      required Widget child,
      bool scrollable = true,
      double maxWidth = AppSizes.maxContentWidth,
    }) async {
      await tester.binding.setSurfaceSize(Size(width, 640));

      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          home: AppPage(
            body: AppContent(
              scrollable: scrollable,
              maxWidth: maxWidth,
              child: child,
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
    }

    testWidgets('uses compact margins on narrow screens', (tester) async {
      await pumpContent(
        tester,
        width: 320,
        child: const SizedBox(key: contentKey, height: 40),
      );

      final rect = tester.getRect(find.byKey(contentKey));

      expect(rect.left, AppSpacing.compactPageHorizontal);

      expect(rect.width, 320 - AppSpacing.compactPageHorizontal * 2);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses standard margins on regular phones', (tester) async {
      await pumpContent(
        tester,
        width: 400,
        child: const SizedBox(key: contentKey, height: 40),
      );

      final rect = tester.getRect(find.byKey(contentKey));

      expect(rect.left, AppSpacing.pageHorizontal);

      expect(rect.top, AppSpacing.pageVertical);

      expect(rect.width, 400 - AppSpacing.pageHorizontal * 2);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses expanded margins on wider layouts', (tester) async {
      await pumpContent(
        tester,
        width: 600,
        child: const SizedBox(key: contentKey, height: 40),
      );

      final rect = tester.getRect(find.byKey(contentKey));

      expect(rect.left, AppSpacing.expandedPageHorizontal);

      expect(rect.width, 600 - AppSpacing.expandedPageHorizontal * 2);

      expect(tester.takeException(), isNull);
    });

    testWidgets('limits and centers content on large screens', (tester) async {
      await pumpContent(
        tester,
        width: 1000,
        child: const SizedBox(key: contentKey, height: 40),
      );

      final rect = tester.getRect(find.byKey(contentKey));

      expect(rect.width, AppSizes.maxContentWidth);

      expect(rect.center.dx, 500);

      expect(tester.takeException(), isNull);
    });

    testWidgets('allows content to scroll vertically', (tester) async {
      await pumpContent(
        tester,
        width: 400,
        child: const Column(
          children: [SizedBox(height: 900), Text('End of content')],
        ),
      );

      expect(find.byType(SingleChildScrollView), findsOneWidget);

      final endContent = find.text('End of content');

      expect(endContent.hitTestable(), findsNothing);

      await tester.ensureVisible(endContent);
      await tester.pumpAndSettle();

      expect(endContent.hitTestable(), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports bounded non-scrollable layouts', (tester) async {
      await pumpContent(
        tester,
        width: 1000,
        scrollable: false,
        maxWidth: AppSizes.maxFormWidth,
        child: const Column(
          children: [
            Expanded(
              child: SizedBox(key: contentKey, width: double.infinity),
            ),
          ],
        ),
      );

      expect(find.byType(SingleChildScrollView), findsNothing);

      expect(
        tester.getSize(find.byKey(contentKey)).width,
        AppSizes.maxFormWidth,
      );

      expect(tester.takeException(), isNull);
    });
  });

  group('AppPage layout components', () {
    testWidgets('supports optional page components', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          home: AppPage(
            appBar: AppBar(title: const Text('Test page')),
            floatingActionButton: FloatingActionButton(
              onPressed: () {},
              child: const Icon(Icons.add),
            ),
            resizeToAvoidBottomInset: false,
            body: const Center(child: Text('Page content')),
          ),
        ),
      );

      expect(find.byType(AppBar), findsOneWidget);

      expect(find.byType(FloatingActionButton), findsOneWidget);

      expect(find.text('Test page'), findsOneWidget);
      expect(find.text('Page content'), findsOneWidget);

      final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));

      expect(scaffold.resizeToAvoidBottomInset, isFalse);

      expect(tester.takeException(), isNull);
    });
  });
}
