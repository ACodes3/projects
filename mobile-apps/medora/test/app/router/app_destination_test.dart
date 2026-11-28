import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_destination.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';
import 'package:medora/shared/widgets/navigation/app_bottom_navigation.dart';

void main() {
  group('AppDestination', () {
    test('preserves primary destination order and route metadata', () {
      const expected = [
        (
          destination: AppDestination.home,
          label: 'Home',
          path: '/',
          routeName: 'home',
        ),
        (
          destination: AppDestination.medications,
          label: 'Meds',
          path: '/medications',
          routeName: 'medications',
        ),
        (
          destination: AppDestination.schedule,
          label: 'Schedule',
          path: '/schedule',
          routeName: 'schedule',
        ),
        (
          destination: AppDestination.records,
          label: 'Records',
          path: '/records',
          routeName: 'records',
        ),
        (
          destination: AppDestination.profile,
          label: 'Profile',
          path: '/profile',
          routeName: 'profile',
        ),
      ];

      expect(AppDestination.values.length, expected.length);

      for (var index = 0; index < expected.length; index++) {
        final destination = AppDestination.values[index];
        final metadata = expected[index];

        expect(destination, metadata.destination);
        expect(destination.index, index);
        expect(destination.label, metadata.label);
        expect(destination.path, metadata.path);
        expect(destination.routeName, metadata.routeName);
      }

      expect(
        AppDestination.values.map((item) => item.path).toSet().length,
        AppDestination.values.length,
      );

      expect(
        AppDestination.values.map((item) => item.routeName).toSet().length,
        AppDestination.values.length,
      );

      expect(
        () => AppDestination.navigationItems.clear(),
        throwsUnsupportedError,
      );
    });

    test('preserves the approved navigation icons', () {
      const expectedIcons = {
        AppDestination.home: (
          icon: Icons.home_outlined,
          selectedIcon: Icons.home,
        ),

        AppDestination.schedule: (
          icon: Icons.calendar_month_outlined,
          selectedIcon: Icons.calendar_month,
        ),

        AppDestination.records: (
          icon: Icons.assignment_outlined,
          selectedIcon: Icons.assignment,
        ),

        AppDestination.profile: (
          icon: Icons.person_outline,
          selectedIcon: Icons.person,
        ),
      };

      for (final entry in expectedIcons.entries) {
        final item = entry.key.navigationItem;

        final icon = item.icon as Icon;
        final selectedIcon = item.selectedIcon as Icon;

        expect(icon.icon, entry.value.icon);

        expect(selectedIcon.icon, entry.value.selectedIcon);
      }

      final medications = AppDestination.medications.navigationItem;

      expect(medications.icon, isA<AppPillIcon>());

      expect(medications.selectedIcon, isA<AppPillIcon>());

      final outlinedPill = medications.icon as AppPillIcon;

      final filledPill = medications.selectedIcon as AppPillIcon;

      expect(outlinedPill.filled, isFalse);
      expect(filledPill.filled, isTrue);
    });

    testWidgets('application navigation uses centralized destinations', (
      tester,
    ) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final navigation = tester.widget<AppBottomNavigation>(
        find.byType(AppBottomNavigation),
      );

      expect(navigation.destinations, same(AppDestination.navigationItems));

      expect(navigation.destinations.length, AppDestination.values.length);

      for (final destination in AppDestination.values) {
        final navigationItem = navigation.destinations[destination.index];

        expect(navigationItem, same(destination.navigationItem));

        expect(navigationItem.label, destination.label);
      }

      expect(navigation.selectedIndex, AppDestination.home.index);

      expect(tester.takeException(), isNull);
    });
  });
}
