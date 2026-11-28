import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/app/router/app_destination.dart';
import 'package:medora/app/router/app_router.dart';
import 'package:medora/app/router/app_routes.dart';
import 'package:medora/app/shell/app_shell.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/features/dashboard/presentation/pages/dashboard_page.dart';
import 'package:medora/features/medications/presentation/pages/medications_page.dart';
import 'package:medora/features/profile/presentation/pages/profile_page.dart';
import 'package:medora/features/records/presentation/pages/records_page.dart';
import 'package:medora/features/schedule/presentation/pages/schedule_page.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';
import 'package:medora/shared/widgets/navigation/app_bottom_navigation.dart';

void main() {
  const pageTypes = {
    AppDestination.home: DashboardPage,
    AppDestination.medications: MedicationsPage,
    AppDestination.schedule: SchedulePage,
    AppDestination.records: RecordsPage,
    AppDestination.profile: ProfilePage,
  };

  Future<GoRouter> pumpApp(WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

    await tester.pumpAndSettle();

    final container = ProviderScope.containerOf(
      tester.element(find.byType(MedoraApp)),
      listen: false,
    );

    return container.read(appRouterProvider);
  }

  Finder navigationLabel(String label) {
    return find.descendant(
      of: find.byType(AppBottomNavigation),
      matching: find.text(label),
    );
  }

  Future<void> selectDestination(WidgetTester tester, String label) async {
    await tester.tap(navigationLabel(label));
    await tester.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester tester, String label) async {
    await tester.tap(find.text(label));
    await tester.pumpAndSettle();
  }

  int selectedIndex(WidgetTester tester) {
    return tester
        .widget<AppBottomNavigation>(find.byType(AppBottomNavigation))
        .selectedIndex;
  }

  Future<void> pumpStatefulTestApp(WidgetTester tester) async {
    final router = _createStatefulTestRouter();

    addTearDown(router.dispose);

    await tester.pumpWidget(
      MaterialApp.router(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeAnimationDuration: Duration.zero,
        routerConfig: router,
      ),
    );

    await tester.pumpAndSettle();
  }

  group('Production navigation state', () {
    testWidgets('preserves all previously visited destination pages', (
      tester,
    ) async {
      await pumpApp(tester);

      final originalElements = <AppDestination, Element>{};

      // Visit all five primary destinations.
      for (final destination in AppDestination.values) {
        await selectDestination(tester, destination.label);

        final pageFinder = find.byType(pageTypes[destination]!);

        expect(pageFinder, findsOneWidget);

        originalElements[destination] = tester.element(pageFinder);

        expect(selectedIndex(tester), destination.index);
      }

      // Revisit each destination in reverse order.
      for (final destination in AppDestination.values.reversed) {
        await selectDestination(tester, destination.label);

        final pageFinder = find.byType(pageTypes[destination]!);

        expect(pageFinder, findsOneWidget);

        // The original page must still be mounted.
        expect(tester.element(pageFinder), same(originalElements[destination]));

        expect(selectedIndex(tester), destination.index);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('reselecting the active destination preserves its page', (
      tester,
    ) async {
      final router = await pumpApp(tester);

      await selectDestination(tester, 'Meds');

      final pageFinder = find.byType(MedicationsPage);

      final originalElement = tester.element(pageFinder);

      for (var index = 0; index < 3; index++) {
        await selectDestination(tester, 'Meds');

        expect(tester.element(pageFinder), same(originalElement));

        expect(
          router.routeInformationProvider.value.uri.path,
          AppRoutes.medications,
        );

        expect(selectedIndex(tester), AppDestination.medications.index);
      }

      expect(tester.takeException(), isNull);
    });
  });

  group('Stateful branch behavior', () {
    testWidgets('preserves independent nested navigation stacks', (
      tester,
    ) async {
      await pumpStatefulTestApp(tester);

      // Open a nested route in Home.
      await tapText(tester, 'Open Home details');

      expect(find.text('Home details'), findsOneWidget);

      // Switch to Meds and open another nested route.
      await selectDestination(tester, 'Meds');

      expect(find.text('Meds overview'), findsOneWidget);

      await tapText(tester, 'Open Meds details');

      expect(find.text('Meds details'), findsOneWidget);

      // Home must restore its previous nested route.
      await selectDestination(tester, 'Home');

      expect(find.text('Home details'), findsOneWidget);

      // Reselecting Home must not reset its stack.
      await selectDestination(tester, 'Home');

      expect(find.text('Home details'), findsOneWidget);

      // Meds must restore its own nested route.
      await selectDestination(tester, 'Meds');

      expect(find.text('Meds details'), findsOneWidget);

      // Return within the Meds branch.
      await tapText(tester, 'Back to overview');

      expect(find.text('Meds overview'), findsOneWidget);

      // Home's stack remains independent.
      await selectDestination(tester, 'Home');

      expect(find.text('Home details'), findsOneWidget);

      await tapText(tester, 'Back to overview');

      expect(find.text('Home overview'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('preserves unsaved input and local widget state', (
      tester,
    ) async {
      await pumpStatefulTestApp(tester);

      await selectDestination(tester, 'Meds');

      final fieldFinder = find.byKey(const ValueKey('probe-input-Meds'));

      await tester.enterText(fieldFinder, 'Example unsaved notes');

      FocusManager.instance.primaryFocus?.unfocus();

      await tester.pumpAndSettle();

      await tapText(tester, 'Increase Meds counter');
      await tapText(tester, 'Increase Meds counter');

      expect(find.text('Meds count: 2'), findsOneWidget);

      await selectDestination(tester, 'Home');

      expect(find.text('Home count: 0'), findsOneWidget);

      await tapText(tester, 'Increase Home counter');

      expect(find.text('Home count: 1'), findsOneWidget);

      await selectDestination(tester, 'Meds');

      final field = tester.widget<TextField>(fieldFinder);

      expect(field.controller!.text, 'Example unsaved notes');

      expect(find.text('Meds count: 2'), findsOneWidget);

      await selectDestination(tester, 'Home');

      expect(find.text('Home count: 1'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets('preserves independent scroll positions', (tester) async {
      await pumpStatefulTestApp(tester);

      Finder scrollList(String destination) {
        return find.byKey(ValueKey('probe-scroll-$destination'));
      }

      double scrollOffset(String destination) {
        final scrollable = find.descendant(
          of: scrollList(destination),
          matching: find.byType(Scrollable),
        );

        return tester.state<ScrollableState>(scrollable).position.pixels;
      }

      // Scroll Home to a different position.
      await tester.drag(scrollList('Home'), const Offset(0, -350));

      await tester.pumpAndSettle();

      final homeOffset = scrollOffset('Home');

      expect(homeOffset, greaterThan(0));

      // Meds starts with its own scroll position.
      await selectDestination(tester, 'Meds');

      expect(scrollOffset('Meds'), 0);

      await tester.drag(scrollList('Meds'), const Offset(0, -550));

      await tester.pumpAndSettle();

      final medsOffset = scrollOffset('Meds');

      expect(medsOffset, greaterThan(0));

      // Both destinations retain their previous positions.
      await selectDestination(tester, 'Home');

      expect(scrollOffset('Home'), closeTo(homeOffset, 0.1));

      await selectDestination(tester, 'Meds');

      expect(scrollOffset('Meds'), closeTo(medsOffset, 0.1));

      expect(tester.takeException(), isNull);
    });
  });
}

/// Creates an isolated router for testing stateful behavior.
///
/// Uses the existing application shell and navigation component.
/// Test routes are never registered in the production router.
GoRouter _createStatefulTestRouter() {
  return GoRouter(
    initialLocation: AppRoutes.home,

    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(
            bottomNavigation: AppBottomNavigation(
              selectedIndex: navigationShell.currentIndex,

              destinations: AppDestination.navigationItems
                  .take(2)
                  .toList(growable: false),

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
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.home,

                builder: (context, state) {
                  return const _StatefulProbePage(
                    label: 'Home',
                    detailsPath: '/details',
                  );
                },

                routes: [
                  GoRoute(
                    path: 'details',

                    builder: (context, state) {
                      return const _ProbeDetailsPage(label: 'Home');
                    },
                  ),
                ],
              ),
            ],
          ),

          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.medications,

                builder: (context, state) {
                  return const _StatefulProbePage(
                    label: 'Meds',
                    detailsPath: '/medications/details',
                  );
                },

                routes: [
                  GoRoute(
                    path: 'details',

                    builder: (context, state) {
                      return const _ProbeDetailsPage(label: 'Meds');
                    },
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  );
}

/// Test-only page containing independently managed local state.
class _StatefulProbePage extends StatefulWidget {
  const _StatefulProbePage({required this.label, required this.detailsPath});

  final String label;
  final String detailsPath;

  @override
  State<_StatefulProbePage> createState() => _StatefulProbePageState();
}

class _StatefulProbePageState extends State<_StatefulProbePage> {
  final _textController = TextEditingController();
  final _scrollController = ScrollController();

  int _counter = 0;

  @override
  void dispose() {
    _textController.dispose();
    _scrollController.dispose();

    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppPage(
      body: Padding(
        padding: const EdgeInsets.all(AppSpacing.pageHorizontal),

        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,

          children: [
            Text('${widget.label} overview'),

            Text('${widget.label} count: $_counter'),

            TextButton(
              onPressed: () {
                setState(() {
                  _counter++;
                });
              },

              child: Text('Increase ${widget.label} counter'),
            ),

            TextField(
              key: ValueKey('probe-input-${widget.label}'),

              controller: _textController,

              decoration: const InputDecoration(labelText: 'Example notes'),
            ),

            TextButton(
              onPressed: () {
                context.push<void>(widget.detailsPath);
              },

              child: Text('Open ${widget.label} details'),
            ),

            Expanded(
              child: ListView.builder(
                key: ValueKey('probe-scroll-${widget.label}'),

                controller: _scrollController,
                itemCount: 100,

                itemBuilder: (context, index) {
                  return ListTile(title: Text('${widget.label} item $index'));
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Test-only nested route.
class _ProbeDetailsPage extends StatelessWidget {
  const _ProbeDetailsPage({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return AppPage(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,

          children: [
            Text('$label details'),

            TextButton(
              onPressed: () {
                context.pop();
              },

              child: const Text('Back to overview'),
            ),
          ],
        ),
      ),
    );
  }
}
