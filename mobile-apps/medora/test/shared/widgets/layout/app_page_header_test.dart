import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/shared/widgets/buttons/app_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

void main() {
  Future<void> pumpHeader(
    WidgetTester tester,
    AppPageHeader header, {
    ThemeMode themeMode = ThemeMode.light,
    double textScale = 1,
    Size screenSize = const Size(400, 800),
  }) async {
    await tester.binding.setSurfaceSize(screenSize);

    addTearDown(() => tester.binding.setSurfaceSize(null));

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

        home: AppPage(body: AppContent(child: header)),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('AppPageHeader', () {
    testWidgets('renders title, subtitle and heading semantics', (
      tester,
    ) async {
      await pumpHeader(
        tester,
        const AppPageHeader(
          title: 'Medications',
          subtitle: 'Manage your daily treatment',
        ),
      );

      expect(find.text('Medications'), findsOneWidget);

      expect(find.text('Manage your daily treatment'), findsOneWidget);

      final heading = find.descendant(
        of: find.byType(AppPageHeader),
        matching: find.byWidgetPredicate(
          (widget) => widget is Semantics && widget.properties.header == true,
        ),
      );

      expect(heading, findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('supports headers without optional content', (tester) async {
      await pumpHeader(tester, const AppPageHeader(title: 'Profile'));

      expect(find.text('Profile'), findsOneWidget);

      final textWidgets = find.descendant(
        of: find.byType(AppPageHeader),
        matching: find.byType(Text),
      );

      expect(textWidgets, findsOneWidget);

      expect(find.byType(AppIconButton), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('executes independent leading and trailing actions', (
      tester,
    ) async {
      var backActions = 0;
      var optionActions = 0;

      await pumpHeader(
        tester,
        AppPageHeader(
          title: 'Medication details',

          leading: AppIconButton(
            icon: Icons.arrow_back,
            tooltip: 'Go back',
            onPressed: () {
              backActions++;
            },
          ),

          trailing: AppIconButton(
            icon: Icons.more_vert,
            tooltip: 'Medication options',
            onPressed: () {
              optionActions++;
            },
          ),
        ),
      );

      expect(find.byTooltip('Go back'), findsOneWidget);

      expect(find.byTooltip('Medication options'), findsOneWidget);

      await tester.tap(find.byTooltip('Go back'));

      await tester.pumpAndSettle();

      expect(backActions, 1);
      expect(optionActions, 0);

      await tester.tap(find.byTooltip('Medication options'));

      await tester.pumpAndSettle();

      expect(backActions, 1);
      expect(optionActions, 1);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses global typography and colors in both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpHeader(
          tester,
          const AppPageHeader(
            title: 'Schedule',
            subtitle: 'Your treatment schedule',
          ),
          themeMode: mode,
        );

        final context = tester.element(find.byType(AppPageHeader));

        // Use the effective theme resolved by Flutter.
        final theme = Theme.of(context);

        final expectedBrightness = mode == ThemeMode.dark
            ? Brightness.dark
            : Brightness.light;

        expect(theme.brightness, expectedBrightness);

        final title = tester.widget<Text>(find.text('Schedule'));

        final subtitle = tester.widget<Text>(
          find.text('Your treatment schedule'),
        );

        expect(title.style, theme.textTheme.titleLarge);

        expect(
          subtitle.style,
          theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        );

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('supports narrow screens and enlarged text', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpHeader(
          tester,
          AppPageHeader(
            title: 'Medication treatment details',

            subtitle: 'Review your treatment information',

            leading: AppIconButton(
              icon: Icons.arrow_back,
              tooltip: 'Go back',
              onPressed: () {},
            ),

            trailing: AppIconButton(
              icon: Icons.more_vert,
              tooltip: 'More options',
              onPressed: () {},
            ),
          ),

          themeMode: mode,
          textScale: 2,
          screenSize: const Size(320, 640),
        );

        final titleFinder = find.text('Medication treatment details');

        final leadingFinder = find.byTooltip('Go back');

        final trailingFinder = find.byTooltip('More options');

        expect(titleFinder, findsOneWidget);

        expect(find.text('Review your treatment information'), findsOneWidget);

        final titleRect = tester.getRect(titleFinder);

        final leadingRect = tester.getRect(leadingFinder);

        final trailingRect = tester.getRect(trailingFinder);

        expect(titleRect.left, greaterThanOrEqualTo(leadingRect.right));

        expect(titleRect.right, lessThanOrEqualTo(trailingRect.left));

        expect(leadingFinder.hitTestable(), findsOneWidget);

        expect(trailingFinder.hitTestable(), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });
  });
}
