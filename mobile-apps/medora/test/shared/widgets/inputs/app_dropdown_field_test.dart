import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/inputs/app_dropdown_field.dart';

void main() {
  group('AppDropdownField', () {
    const options = {
      'tablet': 'Tablet',
      'capsule': 'Capsule',
      'liquid': 'Liquid',
    };

    Future<void> pumpField(
      WidgetTester tester,
      AppDropdownField<String> field,
      GlobalKey<FormState> formKey,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          home: Scaffold(
            body: Center(
              child: SizedBox(
                width: 300,
                child: Form(key: formKey, child: field),
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
    }

    testWidgets('validates required fields and selects options', (
      tester,
    ) async {
      final formKey = GlobalKey<FormState>();
      String? selected;

      await pumpField(
        tester,
        AppDropdownField<String>(
          label: 'Dosage form',
          options: options,
          isRequired: true,
          onChanged: (value) {
            selected = value;
          },
        ),
        formKey,
      );

      expect(formKey.currentState!.validate(), isFalse);

      await tester.pumpAndSettle();

      expect(find.text('This field is required.'), findsOneWidget);

      await tester.tap(find.byType(DropdownButton<String>));

      await tester.pumpAndSettle();

      await tester.tap(find.text('Tablet').last);

      await tester.pumpAndSettle();

      expect(selected, 'tablet');
      expect(formKey.currentState!.validate(), isTrue);

      await tester.pumpAndSettle();

      expect(find.text('This field is required.'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports optional and disabled fields', (tester) async {
      final formKey = GlobalKey<FormState>();

      await pumpField(
        tester,
        AppDropdownField<String>(
          label: 'Dosage form',
          options: options,
          onChanged: (_) {},
        ),
        formKey,
      );

      expect(find.text('Dosage form (optional)'), findsOneWidget);

      expect(formKey.currentState!.validate(), isTrue);

      await pumpField(
        tester,
        const AppDropdownField<String>(
          label: 'Dosage form',
          options: options,
          isRequired: true,
          onChanged: null,
        ),
        formKey,
      );

      final field = tester.widget<DropdownButtonFormField<String>>(
        find.byType(DropdownButtonFormField<String>),
      );

      expect(field.onChanged, isNull);
      expect(formKey.currentState!.validate(), isTrue);

      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
    });
  });
}
