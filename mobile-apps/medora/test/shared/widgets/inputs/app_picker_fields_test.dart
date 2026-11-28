import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/inputs/app_picker_fields.dart';

void main() {
  Future<void> pumpField(
    WidgetTester tester,
    Widget field, {
    ThemeMode themeMode = ThemeMode.light,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        home: Scaffold(
          body: Center(child: SizedBox(width: 320, child: field)),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('Medora picker fields', () {
    testWidgets('date picker returns the confirmed date', (tester) async {
      DateTime? selected;

      await pumpField(
        tester,
        AppDateField(
          label: 'Start date',
          value: DateTime(2026, 3, 15),
          firstDate: DateTime(2026),
          lastDate: DateTime(2026, 12, 31),
          isRequired: true,
          onChanged: (value) {
            selected = value;
          },
        ),
      );

      await tester.tap(find.byType(OutlinedButton));

      await tester.pumpAndSettle();

      expect(find.byType(DatePickerDialog), findsOneWidget);

      await tester.tap(find.text('Select'));
      await tester.pumpAndSettle();

      expect(selected, DateTime(2026, 3, 15));
      expect(tester.takeException(), isNull);
    });

    testWidgets('canceling date selection preserves the value', (tester) async {
      var changes = 0;

      await pumpField(
        tester,
        AppDateField(
          label: 'Start date',
          value: DateTime(2026, 3, 15),
          firstDate: DateTime(2026),
          lastDate: DateTime(2026, 12, 31),
          onChanged: (_) {
            changes++;
          },
        ),
      );

      await tester.tap(find.byType(OutlinedButton));

      await tester.pumpAndSettle();

      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();

      expect(changes, 0);

      expect(find.byType(DatePickerDialog), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('time picker returns the confirmed time', (tester) async {
      TimeOfDay? selected;

      await pumpField(
        tester,
        AppTimeField(
          label: 'Reminder time',
          value: const TimeOfDay(hour: 8, minute: 30),
          onChanged: (value) {
            selected = value;
          },
        ),
        themeMode: ThemeMode.dark,
      );

      await tester.tap(find.byType(OutlinedButton));

      await tester.pumpAndSettle();

      expect(find.byType(TimePickerDialog), findsOneWidget);

      await tester.tap(find.text('Select'));
      await tester.pumpAndSettle();

      expect(selected, const TimeOfDay(hour: 8, minute: 30));

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports optional clearing and disabled fields', (
      tester,
    ) async {
      TimeOfDay? selected = const TimeOfDay(hour: 8, minute: 30);

      await pumpField(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppTimeField(
              label: 'Reminder time',
              value: selected,
              onChanged: (value) {
                setState(() {
                  selected = value;
                });
              },
            );
          },
        ),
      );

      await tester.tap(find.byTooltip('Clear Reminder time'));

      await tester.pumpAndSettle();

      expect(selected, isNull);

      expect(find.byTooltip('Clear Reminder time'), findsNothing);

      await pumpField(
        tester,
        const AppTimeField(
          label: 'Reminder time',
          value: null,
          isRequired: true,
          errorText: 'Select a reminder time.',
          onChanged: null,
        ),
      );

      final button = tester.widget<AppButton>(find.byType(AppButton));

      expect(button.onPressed, isNull);

      expect(find.text('Select a reminder time.'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });
  });
}
