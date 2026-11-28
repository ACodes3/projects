import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../features/dashboard/presentation/pages/dashboard_page.dart';
import '../../features/medications/presentation/pages/medications_page.dart';
import '../../features/profile/presentation/pages/profile_page.dart';
import '../../features/records/presentation/pages/records_page.dart';
import '../../features/schedule/presentation/pages/schedule_page.dart';
import '../../shared/widgets/navigation/app_bottom_navigation.dart';
import '../shell/app_shell.dart';
import 'app_destination.dart';
import 'app_routes.dart';
import 'route_error_page.dart';

/// Centralized Medora application router.
///
/// Navigation branches and navigation items are generated
/// from the same AppDestination definitions.
final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: AppRoutes.home,
    debugLogDiagnostics: false,

    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(
            bottomNavigation: AppBottomNavigation(
              selectedIndex: navigationShell.currentIndex,

              destinations: AppDestination.navigationItems,

              onDestinationSelected: (index) {
                if (index == navigationShell.currentIndex) {
                  return;
                }

                navigationShell.goBranch(index);
              },
            ),

            child: navigationShell,
          );
        },

        branches: [
          for (final destination in AppDestination.values)
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: destination.path,
                  name: destination.routeName,
                  builder: (context, state) {
                    return _buildDestinationPage(destination);
                  },
                ),
              ],
            ),
        ],
      ),
    ],

    errorBuilder: (context, state) {
      return const RouteErrorPage();
    },
  );

  ref.onDispose(router.dispose);

  return router;
});

/// Resolves each primary destination to its feature page.
///
/// The exhaustive switch ensures that every AppDestination
/// has a corresponding page implementation.
Widget _buildDestinationPage(AppDestination destination) {
  return switch (destination) {
    AppDestination.home => const DashboardPage(),

    AppDestination.medications => const MedicationsPage(),

    AppDestination.schedule => const SchedulePage(),

    AppDestination.records => const RecordsPage(),

    AppDestination.profile => const ProfilePage(),
  };
}
