import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_semantic_colors.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/chips/app_status_badge.dart';

void main() {
  Future<void> pumpBadge(
    WidgetTester tester,
    AppStatusBadge badge, {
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
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 240),
              child: badge,
            ),
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppStatusBadge', () {
    testWidgets('renders descriptive text and default status icons', (
      tester,
    ) async {
      const expectedIcons = {
        AppStatusType.success: Icons.check_circle_outline,
        AppStatusType.warning: Icons.warning_amber_outlined,
        AppStatusType.error: Icons.error_outline,
        AppStatusType.information: Icons.info_outline,
        AppStatusType.neutral: Icons.remove_circle_outline,
      };

      for (final entry in expectedIcons.entries) {
        await pumpBadge(
          tester,
          AppStatusBadge(label: entry.key.name, type: entry.key),
        );

        expect(find.text(entry.key.name), findsOneWidget);

        expect(find.byIcon(entry.value), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('uses semantic colors in light and dark themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        final semanticColors = theme.extension<AppSemanticColors>()!;

        final expectedColors = {
          AppStatusType.success: semanticColors.success,
          AppStatusType.warning: semanticColors.warning,
          AppStatusType.error: theme.colorScheme.error,
          AppStatusType.information: semanticColors.information,
          AppStatusType.neutral: semanticColors.neutral,
        };

        for (final entry in expectedColors.entries) {
          await pumpBadge(
            tester,
            AppStatusBadge(label: 'Status', type: entry.key),
            themeMode: mode,
          );

          final text = tester.widget<Text>(find.text('Status'));

          final icon = tester.widget<Icon>(
            find.descendant(
              of: find.byType(AppStatusBadge),
              matching: find.byType(Icon),
            ),
          );

          expect(text.style?.color, entry.value);
          expect(icon.color, entry.value);

          final decoratedBox = tester.widget<DecoratedBox>(
            find.descendant(
              of: find.byType(AppStatusBadge),
              matching: find.byType(DecoratedBox),
            ),
          );

          final decoration = decoratedBox.decoration as ShapeDecoration;

          expect(decoration.color, theme.colorScheme.surface);

          expect(decoration.shape, isA<StadiumBorder>());

          expect(
            decoration.shape,
            AppShapes.statusBadge.copyWith(
              side: BorderSide(
                color: theme.colorScheme.outlineVariant,
                width: 1,
              ),
            ),
          );

          expect(tester.takeException(), isNull);
        }
      }
    });

    testWidgets('supports custom icons and text-only badges', (tester) async {
      await pumpBadge(
        tester,
        const AppStatusBadge(
          label: 'Upcoming dose',
          type: AppStatusType.information,
          icon: Icons.schedule,
        ),
      );

      expect(find.byIcon(Icons.schedule), findsOneWidget);

      await pumpBadge(
        tester,
        const AppStatusBadge(
          label: 'Archived',
          type: AppStatusType.neutral,
          showIcon: false,
        ),
      );

      expect(find.text('Archived'), findsOneWidget);

      expect(
        find.descendant(
          of: find.byType(AppStatusBadge),
          matching: find.byType(Icon),
        ),
        findsNothing,
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text and live announcements', (
      tester,
    ) async {
      await pumpBadge(
        tester,
        const AppStatusBadge(
          label: 'Medication successfully recorded',
          type: AppStatusType.success,
          announceChanges: true,
        ),
        themeMode: ThemeMode.dark,
        textScale: 2,
      );

      expect(find.text('Medication successfully recorded'), findsOneWidget);

      final liveRegion = find.descendant(
        of: find.byType(AppStatusBadge),
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is Semantics && widget.properties.liveRegion == true,
        ),
      );

      expect(liveRegion, findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
