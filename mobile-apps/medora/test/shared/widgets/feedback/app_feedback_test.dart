import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/chips/app_status_badge.dart';
import 'package:medora/shared/widgets/feedback/app_feedback_banner.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';

void main() {
  Future<void> pumpFeedback(
    WidgetTester tester,
    Widget child, {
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
              child: SingleChildScrollView(child: child),
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppEmptyState', () {
    testWidgets('renders descriptive empty content', (tester) async {
      await pumpFeedback(
        tester,
        const AppEmptyState(
          title: 'No medications yet',
          description: 'Add your first medication.',
        ),
      );

      expect(find.text('No medications yet'), findsOneWidget);

      expect(find.text('Add your first medication.'), findsOneWidget);

      expect(find.byIcon(Icons.inbox_outlined), findsOneWidget);

      expect(find.byType(AppButton), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports an optional primary action', (tester) async {
      var actions = 0;

      await pumpFeedback(
        tester,
        AppEmptyState(
          title: 'No medications yet',
          description: 'Add your first medication.',
          actionLabel: 'Add medication',
          actionIcon: Icons.add,
          onAction: () {
            actions++;
          },
        ),
      );

      final button = tester.widget<AppButton>(find.byType(AppButton));

      expect(button.variant, AppButtonVariant.primary);

      expect(button.fullWidth, isTrue);

      await tester.tap(find.byType(FilledButton));
      await tester.pumpAndSettle();

      expect(actions, 1);
      expect(tester.takeException(), isNull);
    });
  });

  group('AppErrorState', () {
    testWidgets('displays errors and executes the retry action', (
      tester,
    ) async {
      var retries = 0;

      await pumpFeedback(
        tester,
        AppErrorState(
          title: 'Unable to load records',
          description: 'Please try again.',
          onRetry: () {
            retries++;
          },
        ),
      );

      expect(find.text('Unable to load records'), findsOneWidget);

      expect(find.byIcon(Icons.error_outline), findsOneWidget);

      final button = tester.widget<AppButton>(find.byType(AppButton));

      expect(button.variant, AppButtonVariant.outlined);

      await tester.tap(find.byType(OutlinedButton));
      await tester.pumpAndSettle();

      expect(retries, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text and theme-aware error colors', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpFeedback(
          tester,
          const AppErrorState(
            title: 'Unable to load medication records',
            description: 'Please try loading your records again.',
          ),
          themeMode: mode,
          textScale: 2,
        );

        final icon = tester.widget<Icon>(find.byIcon(Icons.error_outline));

        expect(icon.color, theme.colorScheme.error);

        expect(find.text('Unable to load medication records'), findsOneWidget);

        expect(find.byType(AppButton), findsNothing);

        expect(tester.takeException(), isNull);
      }
    });
  });

  group('AppFeedbackBanner', () {
    testWidgets('reuses shared components for every status type', (
      tester,
    ) async {
      for (final type in AppStatusType.values) {
        await pumpFeedback(
          tester,
          AppFeedbackBanner(
            title: 'Application status',
            message: 'Additional status information.',
            type: type,
          ),
        );

        final card = tester.widget<AppCard>(find.byType(AppCard));

        final badge = tester.widget<AppStatusBadge>(
          find.byType(AppStatusBadge),
        );

        expect(card.variant, AppSurfaceVariant.outlined);

        expect(card.size, AppSurfaceSize.compact);

        expect(badge.type, type);

        expect(find.text('Additional status information.'), findsOneWidget);

        expect(find.byTooltip('Dismiss message'), findsNothing);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('supports caller-controlled dismissal', (tester) async {
      var visible = true;

      await pumpFeedback(
        tester,
        StatefulBuilder(
          builder: (context, setState) {
            if (!visible) {
              return const SizedBox.shrink();
            }

            return AppFeedbackBanner(
              title: 'Backup completed',
              message: 'Your backup was created successfully.',
              type: AppStatusType.success,
              onDismiss: () {
                setState(() {
                  visible = false;
                });
              },
            );
          },
        ),
      );

      expect(find.byType(AppFeedbackBanner), findsOneWidget);

      await tester.tap(find.byTooltip('Dismiss message'));

      await tester.pumpAndSettle();

      expect(visible, isFalse);

      expect(find.byType(AppFeedbackBanner), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text and live-region feedback', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpFeedback(
          tester,
          AppFeedbackBanner(
            title: 'Unable to create backup',
            message:
                'Please review your backup settings '
                'before trying again.',
            type: AppStatusType.error,
            announceChanges: true,
            onDismiss: () {},
          ),
          themeMode: mode,
          textScale: 2,
        );

        expect(find.text('Unable to create backup'), findsOneWidget);

        final liveRegion = find.descendant(
          of: find.byType(AppFeedbackBanner),
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Semantics && widget.properties.liveRegion == true,
          ),
        );

        expect(liveRegion, findsOneWidget);

        expect(find.byTooltip('Dismiss message'), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });
  });
}
