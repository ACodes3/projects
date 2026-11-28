import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/inputs/app_text_field.dart';

void main() {
  group('AppTextField', () {
    Future<void> pumpField(
      WidgetTester tester,
      AppTextField field, {
      GlobalKey<FormState>? formKey,
      ThemeMode themeMode = ThemeMode.light,
      double textScale = 1,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: themeMode,
          builder: (context, child) {
            return MediaQuery(
              data: MediaQuery.of(context)
                  .copyWith(textScaler: TextScaler.linear(textScale)),
              child: child!,
            );
          },
          home: Scaffold(
            body: Center(
              child: SizedBox(
                width: 280,
                child: Form(key: formKey, child: field),
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
    }

    testWidgets('renders required labels and helper text', (tester) async {
      await pumpField(
        tester,
        const AppTextField(
          label: 'Medication name',
          isRequired: true,
          helperText: 'Enter the medication name.',
          prefixIcon: Icons.medication_outlined,
        ),
      );

      expect(find.text('Medication name (required)'), findsOneWidget);

      expect(find.text('Enter the medication name.'), findsOneWidget);

      expect(find.byIcon(Icons.medication_outlined), findsOneWidget);

      expect(
        tester.getSize(find.byType(TextField)).height,
        greaterThanOrEqualTo(AppSizes.inputMinHeight),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('rejects empty and whitespace-only required values', (
      tester,
    ) async {
      final formKey = GlobalKey<FormState>();

      await pumpField(
        tester,
        const AppTextField(label: 'Medication name', isRequired: true),
        formKey: formKey,
      );

      expect(formKey.currentState!.validate(), isFalse);

      await tester.pumpAndSettle();

      expect(find.text('This field is required.'), findsOneWidget);

      await tester.enterText(find.byType(TextFormField), '   ');

      expect(formKey.currentState!.validate(), isFalse);

      await tester.enterText(find.byType(TextFormField), 'Medication');

      expect(formKey.currentState!.validate(), isTrue);

      await tester.pumpAndSettle();

      expect(find.text('This field is required.'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('accepts empty optional fields', (tester) async {
      final formKey = GlobalKey<FormState>();

      await pumpField(
        tester,
        const AppTextField(label: 'Notes'),
        formKey: formKey,
      );

      expect(find.text('Notes (optional)'), findsOneWidget);

      expect(formKey.currentState!.validate(), isTrue);

      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports custom validation and change callbacks', (
      tester,
    ) async {
      final formKey = GlobalKey<FormState>();
      String? changedValue;

      await pumpField(
        tester,
        AppTextField(
          label: 'Quantity',
          isRequired: true,
          onChanged: (value) {
            changedValue = value;
          },
          validator: (value) {
            final quantity = int.tryParse(value ?? '');

            if (quantity == null || quantity <= 0) {
              return 'Enter a positive quantity.';
            }

            return null;
          },
        ),
        formKey: formKey,
      );

      await tester.enterText(find.byType(TextFormField), '-2');

      expect(changedValue, '-2');
      expect(formKey.currentState!.validate(), isFalse);

      await tester.pumpAndSettle();

      expect(find.text('Enter a positive quantity.'), findsOneWidget);

      await tester.enterText(find.byType(TextFormField), '24');

      expect(changedValue, '24');
      expect(formKey.currentState!.validate(), isTrue);

      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
    });

    testWidgets('toggles password visibility without changing text', (
      tester,
    ) async {
      final controller = TextEditingController(text: 'ExamplePassword123');

      addTearDown(controller.dispose);

      await pumpField(
        tester,
        AppTextField(
          label: 'Password',
          controller: controller,
          isRequired: true,
          isPassword: true,
        ),
      );

      TextField activeField() {
        return tester.widget<TextField>(find.byType(TextField));
      }

      expect(activeField().obscureText, isTrue);
      expect(activeField().autocorrect, isFalse);
      expect(activeField().enableSuggestions, isFalse);

      await tester.tap(find.byTooltip('Show password'));

      await tester.pumpAndSettle();

      expect(activeField().obscureText, isFalse);
      expect(controller.text, 'ExamplePassword123');

      await tester.tap(find.byTooltip('Hide password'));

      await tester.pumpAndSettle();

      expect(activeField().obscureText, isTrue);
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('supports disabled and read-only states', (tester) async {
      await pumpField(
        tester,
        const AppTextField(label: 'Archived medication', enabled: false),
      );

      var field = tester.widget<TextField>(find.byType(TextField));

      expect(field.enabled, isFalse);

      await pumpField(
        tester,
        const AppTextField(label: 'Medication details', readOnly: true),
      );

      field = tester.widget<TextField>(find.byType(TextField));

      expect(field.readOnly, isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports multiline and enlarged text in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpField(
          tester,
          const AppTextField(
            label: 'Notes',
            maxLines: 4,
            keyboardType: TextInputType.multiline,
          ),
          themeMode: mode,
          textScale: 2,
        );

        final field = tester.widget<TextField>(find.byType(TextField));

        expect(field.maxLines, 4);

        expect(field.keyboardType, TextInputType.multiline);

        expect(find.text('Notes (optional)'), findsOneWidget);

        expect(
          tester.getSize(find.byType(TextField)).height,
          greaterThanOrEqualTo(AppSizes.inputMinHeight),
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
