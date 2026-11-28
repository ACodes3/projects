import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/inputs/app_selection_controls.dart';

void main() {
  Future<void> pumpControl(
    WidgetTester tester,
    Widget child, {
    ThemeMode themeMode = ThemeMode.light,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        home: Scaffold(
          body: Center(child: SizedBox(width: 300, child: child)),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('Medora selection controls', () {
    testWidgets('checkbox updates its controlled value', (tester) async {
      var selected = false;

      await pumpControl(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppCheckbox(
              label: 'Monday',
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

      await tester.tap(find.text('Monday'));
      await tester.pumpAndSettle();

      expect(selected, isTrue);

      final checkbox = tester.widget<Checkbox>(find.byType(Checkbox));

      expect(checkbox.value, isTrue);

      await tester.tap(find.text('Monday'));
      await tester.pumpAndSettle();

      expect(selected, isFalse);
      expect(tester.takeException(), isNull);
    });

    testWidgets('switch updates its controlled preference', (tester) async {
      var enabled = false;

      await pumpControl(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppSwitch(
              label: 'Medication reminders',
              description: 'Enable notifications.',
              value: enabled,
              onChanged: (value) {
                setState(() {
                  enabled = value;
                });
              },
            );
          },
        ),
        themeMode: ThemeMode.dark,
      );

      expect(find.text('Enable notifications.'), findsOneWidget);

      await tester.tap(find.text('Medication reminders'));

      await tester.pumpAndSettle();

      expect(enabled, isTrue);

      final control = tester.widget<Switch>(find.byType(Switch));

      expect(control.value, isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('radio group supports single selection', (tester) async {
      var selected = 'daily';

      await pumpControl(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            return AppRadioGroup<String>(
              label: 'Frequency',
              options: const {
                'daily': 'Daily',
                'weekly': 'Weekly',
                'custom': 'Custom',
              },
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

      expect(find.byType(RadioListTile<String>), findsNWidgets(3));

      await tester.tap(find.text('Weekly'));
      await tester.pumpAndSettle();

      expect(selected, 'weekly');

      final group = tester.widget<RadioGroup<String>>(
        find.byType(RadioGroup<String>),
      );

      expect(group.groupValue, 'weekly');
      expect(tester.takeException(), isNull);
    });
  });
}
