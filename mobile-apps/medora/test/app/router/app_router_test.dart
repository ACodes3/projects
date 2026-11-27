import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/app/router/app_routes.dart';
import 'package:medora/app/router/route_error_page.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';

void main() {
  group('Application routing', () {
    testWidgets('opens the dashboard as the initial route', (tester) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      expect(find.byType(DashboardPage), findsOneWidget);
      expect(find.text('Medora'), findsOneWidget);
      expect(find.byType(RouteErrorPage), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('handles unknown routes safely', (tester) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final context = tester.element(find.byType(MedoraApp));

      final container = ProviderScope.containerOf(context, listen: false);

      final router = container.read(appRouterProvider);

      router.go('/invalid-test-route');

      await tester.pumpAndSettle();

      expect(find.byType(RouteErrorPage), findsOneWidget);
      expect(find.text('Page unavailable'), findsOneWidget);
      expect(find.text('/invalid-test-route'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('returns to home from an unknown route', (tester) async {
      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      final context = tester.element(find.byType(MedoraApp));

      final container = ProviderScope.containerOf(context, listen: false);

      final router = container.read(appRouterProvider);

      router.go('/invalid-test-route');

      await tester.pumpAndSettle();

      await tester.tap(find.text('Return to home'));

      await tester.pumpAndSettle();

      expect(find.byType(DashboardPage), findsOneWidget);
      expect(find.byType(RouteErrorPage), findsNothing);

      expect(router.routeInformationProvider.value.uri.path, AppRoutes.home);

      expect(tester.takeException(), isNull);
    });
  });
}
