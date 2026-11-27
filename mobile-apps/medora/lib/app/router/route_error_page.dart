import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

import 'app_routes.dart';

/// Safe fallback for invalid or unavailable routes.
class RouteErrorPage extends StatelessWidget {
  const RouteErrorPage({super.key});

  @override
  Widget build(BuildContext context) {
    return AppPage(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Page unavailable'),
            TextButton(
              onPressed: () {
                context.go(AppRoutes.home);
              },
              child: const Text('Return to home'),
            ),
          ],
        ),
      ),
    );
  }
}
