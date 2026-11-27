import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  group('AppPage', () {
    testWidgets('renders the supplied page content', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: AppPage(body: Center(child: Text('Test page content'))),
        ),
      );

      expect(find.byType(AppPage), findsOneWidget);
      expect(find.byType(Scaffold), findsOneWidget);
      expect(find.text('Test page content'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('protects page content using SafeArea', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(home: AppPage(body: Text('Protected content'))),
      );

      final safeAreaFinder = find.descendant(
        of: find.byType(AppPage),
        matching: find.byType(SafeArea),
      );

      expect(safeAreaFinder, findsOneWidget);

      final safeArea = tester.widget<SafeArea>(safeAreaFinder);

      expect(safeArea.top, isTrue);
      expect(safeArea.bottom, isTrue);
      expect(safeArea.left, isTrue);
      expect(safeArea.right, isTrue);

      expect(
        find.descendant(
          of: safeAreaFinder,
          matching: find.text('Protected content'),
        ),
        findsOneWidget,
      );
    });
  });
}
