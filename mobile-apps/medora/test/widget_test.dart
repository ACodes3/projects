import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';

void main() {
  group('MedoraApp', () {
    testWidgets('renders the application successfully', (tester) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      expect(find.text('Medora'), findsOneWidget);
      expect(find.byType(MaterialApp), findsOneWidget);
      expect(find.byType(Scaffold), findsOneWidget);
    });

    testWidgets('uses the correct application configuration', (tester) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      final app = tester.widget<MaterialApp>(find.byType(MaterialApp));

      expect(app.title, 'Medora');
      expect(app.debugShowCheckedModeBanner, isFalse);
    });
  });
}
