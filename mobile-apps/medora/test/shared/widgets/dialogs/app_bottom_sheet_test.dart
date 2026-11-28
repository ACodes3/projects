import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/dialogs/app_bottom_sheet.dart';

void main() {
  Future<void> pumpHost(
    WidgetTester tester,
    Future<void> Function(BuildContext) open, {
    ThemeMode themeMode = ThemeMode.light,
    double textScale = 1,
    double keyboardInset = 0,
  }) async {
    await tester.binding.setSurfaceSize(const Size(320, 640));

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        themeAnimationDuration: Duration.zero,

        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context).copyWith(
              textScaler: TextScaler.linear(textScale),
              viewInsets: EdgeInsets.only(bottom: keyboardInset),
            ),
            child: child!,
          );
        },

        home: Scaffold(
          body: Center(
            child: Builder(
              builder: (context) {
                return TextButton(
                  onPressed: () async {
                    await open(context);
                  },
                  child: const Text('Open sheet'),
                );
              },
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();

    await tester.tap(find.text('Open sheet'));
    await tester.pumpAndSettle();
  }

  group('AppBottomSheet', () {
    testWidgets('renders content and returns a typed result', (tester) async {
      String? result;

      await pumpHost(tester, (context) async {
        result = await AppBottomSheet.show<String>(
          context,
          title: 'Medication options',

          contentBuilder: (sheetContext) {
            return AppButton(
              label: 'Edit medication',
              onPressed: () {
                Navigator.of(sheetContext).pop('edit');
              },
            );
          },
        );
      });

      expect(find.byType(BottomSheet), findsOneWidget);

      expect(find.text('Medication options'), findsOneWidget);

      expect(find.byTooltip('Close sheet'), findsOneWidget);

      await tester.tap(find.text('Edit medication'));
      await tester.pumpAndSettle();

      expect(result, 'edit');
      expect(find.byType(BottomSheet), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('closing the sheet returns a null result', (tester) async {
      String? result = 'pending';

      await pumpHost(tester, (context) async {
        result = await AppBottomSheet.show<String>(
          context,
          title: 'Options',
          contentBuilder: (_) {
            return const Text('Available actions');
          },
        );
      });

      await tester.tap(find.byTooltip('Close sheet'));

      await tester.pumpAndSettle();

      expect(result, isNull);
      expect(find.byType(BottomSheet), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports scrollable enlarged content', (tester) async {
      await pumpHost(
        tester,
        (context) async {
          await AppBottomSheet.show<void>(
            context,
            title: 'Additional information',

            contentBuilder: (_) {
              return const Column(
                children: [SizedBox(height: 700), Text('End of sheet content')],
              );
            },
          );
        },
        themeMode: ThemeMode.dark,
        textScale: 2,
      );

      final endContent = find.text('End of sheet content');

      expect(endContent.hitTestable(), findsNothing);

      await tester.ensureVisible(endContent);
      await tester.pumpAndSettle();

      expect(endContent.hitTestable(), findsOneWidget);

      final context = tester.element(find.byType(BottomSheet));

      expect(Theme.of(context).brightness, Brightness.dark);

      expect(tester.takeException(), isNull);

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
    });

    testWidgets('keeps content above simulated keyboard insets', (
      tester,
    ) async {
      await pumpHost(tester, (context) async {
        await AppBottomSheet.show<void>(
          context,
          title: 'Edit information',

          contentBuilder: (sheetContext) {
            return AppButton(
              label: 'Save',
              onPressed: () {
                Navigator.of(sheetContext).pop();
              },
            );
          },
        );
      }, keyboardInset: 200);

      final buttonRect = tester.getRect(find.byType(AppButton));

      expect(buttonRect.bottom, lessThanOrEqualTo(440));

      expect(tester.takeException(), isNull);

      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();

      expect(find.byType(BottomSheet), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });
}
