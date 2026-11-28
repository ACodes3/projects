import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/dialogs/app_dialog.dart';
import 'package:medora/shared/widgets/dialogs/app_confirmation_dialog.dart';

void main() {
  Future<void> pumpHost(
    WidgetTester tester,
    Future<void> Function(BuildContext) open, {
    ThemeMode themeMode = ThemeMode.light,
    double textScale = 1,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        themeAnimationDuration: Duration.zero,

        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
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
                  child: const Text('Open dialog'),
                );
              },
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();

    await tester.tap(find.text('Open dialog'));
    await tester.pumpAndSettle();
  }

  group('AppDialog', () {
    testWidgets('renders content and returns a typed result', (tester) async {
      String? result;

      await pumpHost(tester, (context) async {
        result = await AppDialog.show<String>(
          context,
          title: 'Information',

          contentBuilder: (_) {
            return const Text('Dialog content');
          },

          actionsBuilder: (dialogContext) {
            return [
              AppButton(
                label: 'Continue',
                onPressed: () {
                  Navigator.of(dialogContext).pop('accepted');
                },
              ),
            ];
          },
        );
      });

      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Information'), findsOneWidget);
      expect(find.text('Dialog content'), findsOneWidget);

      final dialog = tester.widget<AlertDialog>(find.byType(AlertDialog));

      expect(dialog.scrollable, isTrue);

      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      expect(result, 'accepted');
      expect(find.byType(AlertDialog), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });

  group('AppConfirmationDialog', () {
    testWidgets('returns true after explicit confirmation', (tester) async {
      bool? result;

      await pumpHost(tester, (context) async {
        result = await AppConfirmationDialog.show(
          context,
          title: 'Delete prescription?',
          message: 'This action cannot be undone.',
          confirmLabel: 'Delete',
          isDestructive: true,
        );
      });

      final buttonFinder = find.widgetWithText(AppButton, 'Delete');

      final button = tester.widget<AppButton>(buttonFinder);

      expect(button.variant, AppButtonVariant.destructive);

      expect(find.byIcon(Icons.warning_amber_outlined), findsOneWidget);

      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();

      expect(result, isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('returns false after cancellation', (tester) async {
      bool? result;

      await pumpHost(tester, (context) async {
        result = await AppConfirmationDialog.show(
          context,
          title: 'Archive medication?',
          message: 'Archive this medication?',
          confirmLabel: 'Archive',
        );
      });

      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();

      expect(result, isFalse);
      expect(find.byType(AlertDialog), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('returns false after outside dismissal', (tester) async {
      bool? result;

      await pumpHost(tester, (context) async {
        result = await AppConfirmationDialog.show(
          context,
          title: 'Delete document?',
          message: 'Confirm deletion.',
          confirmLabel: 'Delete',
          isDestructive: true,
        );
      });

      await tester.tapAt(const Offset(5, 5));
      await tester.pumpAndSettle();

      expect(result, isFalse);
      expect(find.byType(AlertDialog), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('returns false after system back navigation', (tester) async {
      bool? result;

      await pumpHost(tester, (context) async {
        result = await AppConfirmationDialog.show(
          context,
          title: 'Delete document?',
          message: 'Confirm deletion.',
          confirmLabel: 'Delete',
          isDestructive: true,
        );
      });

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();

      expect(result, isFalse);
      expect(find.byType(AlertDialog), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text in both themes', (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 640));

      addTearDown(() => tester.binding.setSurfaceSize(null));

      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpHost(
          tester,
          (context) async {
            await AppConfirmationDialog.show(
              context,
              title: 'Delete prescription?',
              message: 'This action cannot be undone.',
              confirmLabel: 'Delete',
              isDestructive: true,
            );
          },
          themeMode: mode,
          textScale: 2,
        );

        final context = tester.element(find.byType(AlertDialog));

        expect(Theme.of(context).brightness, theme.brightness);

        expect(MediaQuery.textScalerOf(context).scale(16), 32);

        expect(tester.takeException(), isNull);

        await tester.tap(find.text('Cancel'));
        await tester.pumpAndSettle();

        expect(find.byType(AlertDialog), findsNothing);
        expect(tester.takeException(), isNull);
      }
    });
  });
}
