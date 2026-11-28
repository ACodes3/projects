import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/feedback/app_snackbar.dart';

void main() {
  Future<void> pumpSnackbarPage(
    WidgetTester tester,
    void Function(BuildContext context) showSnackbar, {
    ThemeMode themeMode = ThemeMode.light,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        home: Scaffold(
          body: Center(
            child: Builder(
              builder: (context) {
                return TextButton(
                  onPressed: () {
                    showSnackbar(context);
                  },
                  child: const Text('Show feedback'),
                );
              },
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppSnackbar', () {
    testWidgets('displays themed feedback in both appearances', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpSnackbarPage(tester, (context) {
          AppSnackbar.show(
            context,
            message: 'Medication saved successfully.',
            icon: Icons.check_circle_outline,
          );
        }, themeMode: mode);

        await tester.tap(find.text('Show feedback'));
        await tester.pumpAndSettle();

        expect(find.byType(SnackBar), findsOneWidget);

        expect(find.text('Medication saved successfully.'), findsOneWidget);

        final snackbar = tester.widget<SnackBar>(find.byType(SnackBar));

        expect(snackbar.showCloseIcon, isTrue);
        expect(snackbar.action, isNull);

        expect(snackbar.duration, const Duration(seconds: 4));

        final icon = tester.widget<Icon>(
          find.byIcon(Icons.check_circle_outline),
        );

        expect(icon.color, theme.colorScheme.onInverseSurface);

        final context = tester.element(find.byType(SnackBar));

        expect(
          Theme.of(context).snackBarTheme.backgroundColor,
          theme.colorScheme.inverseSurface,
        );

        expect(tester.takeException(), isNull);

        // Dispose the snackbar and its timer before
        // testing the next appearance.
        await tester.pumpWidget(const SizedBox.shrink());
      }
    });

    testWidgets('supports a custom snackbar action', (tester) async {
      var retries = 0;

      await pumpSnackbarPage(tester, (context) {
        AppSnackbar.show(
          context,
          message: 'Backup failed.',
          actionLabel: 'Retry',
          onAction: () {
            retries++;
          },
        );
      });

      await tester.tap(find.text('Show feedback'));
      await tester.pumpAndSettle();

      final snackbar = tester.widget<SnackBar>(find.byType(SnackBar));

      expect(snackbar.showCloseIcon, isFalse);

      expect(find.byType(SnackBarAction), findsOneWidget);

      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(retries, 1);
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('queues multiple feedback messages', (tester) async {
      await pumpSnackbarPage(tester, (context) {
        AppSnackbar.show(context, message: 'First message');

        AppSnackbar.show(context, message: 'Second message');
      });

      await tester.tap(find.text('Show feedback'));
      await tester.pumpAndSettle();

      expect(find.text('First message'), findsOneWidget);

      expect(find.text('Second message'), findsNothing);

      final messenger = tester.state<ScaffoldMessengerState>(
        find.byType(ScaffoldMessenger),
      );

      messenger.removeCurrentSnackBar();

      await tester.pumpAndSettle();

      expect(find.text('First message'), findsNothing);

      expect(find.text('Second message'), findsOneWidget);

      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
