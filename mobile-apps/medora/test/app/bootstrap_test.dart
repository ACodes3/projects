import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/bootstrap.dart';

final _testProvider = Provider<String>((ref) {
  return 'Riverpod operational';
});

void main() {
  group('Application bootstrap', () {
    testWidgets('successfully launches MedoraApp', (tester) async {
      bootstrap(installErrorHandlers: false);

      await tester.pumpAndSettle();

      expect(find.byType(MedoraApp), findsOneWidget);
      expect(find.text('Medora'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('provides a root Riverpod scope', (tester) async {
      bootstrap(installErrorHandlers: false);

      await tester.pumpAndSettle();

      expect(find.byType(ProviderScope), findsOneWidget);

      expect(
        find.descendant(
          of: find.byType(ProviderScope),
          matching: find.byType(MedoraApp),
        ),
        findsOneWidget,
      );
    });

    testWidgets('allows providers to be accessed from MedoraApp', (
      tester,
    ) async {
      bootstrap(installErrorHandlers: false);

      await tester.pumpAndSettle();

      final context = tester.element(find.byType(MedoraApp));

      final container = ProviderScope.containerOf(context, listen: false);

      expect(container.read(_testProvider), 'Riverpod operational');
    });
  });
}
