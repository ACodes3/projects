import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/icons/app_pill_icon.dart';
import 'app_routes.dart';

/// Centralized definitions of Medora's primary destinations.
///
/// The declaration order determines both the navigation
/// branch index and the bottom navigation item order.
enum AppDestination {
  home(
    path: AppRoutes.home,
    routeName: AppRoutes.homeName,
    navigationItem: NavigationDestination(
      icon: Icon(Icons.home_outlined),
      selectedIcon: Icon(Icons.home),
      label: 'Home',
    ),
  ),

  medications(
    path: AppRoutes.medications,
    routeName: AppRoutes.medicationsName,
    navigationItem: NavigationDestination(
      icon: AppPillIcon(),
      selectedIcon: AppPillIcon(filled: true),
      label: 'Meds',
    ),
  ),

  schedule(
    path: AppRoutes.schedule,
    routeName: AppRoutes.scheduleName,
    navigationItem: NavigationDestination(
      icon: Icon(Icons.calendar_month_outlined),
      selectedIcon: Icon(Icons.calendar_month),
      label: 'Schedule',
    ),
  ),

  records(
    path: AppRoutes.records,
    routeName: AppRoutes.recordsName,
    navigationItem: NavigationDestination(
      icon: Icon(Icons.assignment_outlined),
      selectedIcon: Icon(Icons.assignment),
      label: 'Records',
    ),
  ),

  profile(
    path: AppRoutes.profile,
    routeName: AppRoutes.profileName,
    navigationItem: NavigationDestination(
      icon: Icon(Icons.person_outline),
      selectedIcon: Icon(Icons.person),
      label: 'Profile',
    ),
  );

  const AppDestination({
    required this.path,
    required this.routeName,
    required this.navigationItem,
  });

  final String path;

  final String routeName;

  final NavigationDestination navigationItem;

  /// User-facing navigation label.
  String get label => navigationItem.label;

  /// Returns all navigation items in branch order.
  static final List<NavigationDestination> navigationItems =
      List<NavigationDestination>.unmodifiable(
        values.map((destination) => destination.navigationItem),
      );
}
