import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/dashboard/presentation/pages/dashboard_page.dart';
import 'app_routes.dart';
import 'route_error_page.dart';

/// Provides the centralized application router.
final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: AppRoutes.home,
    debugLogDiagnostics: false,
    routes: [
      GoRoute(
        path: AppRoutes.home,
        name: AppRoutes.homeName,
        builder: (context, state) {
          return const DashboardPage();
        },
      ),
    ],
    errorBuilder: (context, state) {
      return const RouteErrorPage();
    },
  );

  ref.onDispose(router.dispose);

  return router;
});
