import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_avatar.dart';
import 'package:medora/features/dashboard/presentation/widgets/dashboard_notifications_button.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpComponent(
    WidgetTester tester,
    Widget component, {
    ThemeMode themeMode = ThemeMode.light,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        themeAnimationDuration: Duration.zero,

        home: AppPage(body: AppContent(child: component)),
      ),
    );

    await tester.pumpAndSettle();
  }

  group('DashboardAvatar', () {
    testWidgets('renders independently and inherits both themes', (
      tester,
    ) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpComponent(tester, const DashboardAvatar(), themeMode: mode);

        final avatarFinder = find.byType(CircleAvatar);

        expect(avatarFinder, findsOneWidget);

        final avatar = tester.widget<CircleAvatar>(avatarFinder);

        final theme = Theme.of(tester.element(avatarFinder));

        expect(
          theme.brightness,
          mode == ThemeMode.dark ? Brightness.dark : Brightness.light,
        );

        expect(avatar.radius, AppSizes.avatarMd / 2);

        expect(avatar.backgroundColor, theme.colorScheme.primaryContainer);

        final icon = tester.widget<Icon>(find.byIcon(Icons.person_outline));

        expect(icon.size, AppSizes.iconLg);

        expect(icon.color, theme.colorScheme.onPrimaryContainer);

        expect(tester.takeException(), isNull);
      }
    });
  });

  group('DashboardNotificationsButton', () {
    testWidgets('opens and closes its availability dialog independently', (
      tester,
    ) async {
      await pumpComponent(tester, const DashboardNotificationsButton());

      expect(find.byTooltip('Notifications'), findsOneWidget);

      await tester.tap(find.byTooltip('Notifications'));

      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsOneWidget);

      expect(find.text('Notifications'), findsOneWidget);

      expect(
        find.text(
          'Medication reminders will be available '
          'when notifications are implemented.',
        ),
        findsOneWidget,
      );

      await tester.tap(find.text('Close'));

      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsNothing);

      expect(find.byType(DashboardNotificationsButton), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports an independent notification callback', (
      tester,
    ) async {
      var notificationActions = 0;

      await pumpComponent(
        tester,
        DashboardNotificationsButton(
          onPressed: () {
            notificationActions++;
          },
        ),
      );

      await tester.tap(find.byTooltip('Notifications'));

      await tester.pumpAndSettle();

      expect(notificationActions, 1);

      expect(find.byType(AlertDialog), findsNothing);

      expect(tester.takeException(), isNull);
    });
  });
}
