import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme_extensions.dart';

/// Persistent layout foundation for Medora's main destinations.
///
/// Maintains a stable page hierarchy when navigation
/// visibility changes, including during keyboard interactions.
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.child, this.bottomNavigation});

  final Widget child;

  final Widget? bottomNavigation;

  @override
  Widget build(BuildContext context) {
    final navigation = bottomNavigation;

    final keyboardVisible = MediaQuery.viewInsetsOf(context).bottom > 0;

    final showNavigation = navigation != null && !keyboardVisible;

    return ColoredBox(
      color: context.appTheme.scaffoldBackgroundColor,

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,

        children: [
          Expanded(
            child: MediaQuery.removePadding(
              context: context,
              removeBottom: showNavigation,
              child: child,
            ),
          ),

          if (showNavigation) SafeArea(top: false, child: navigation),
        ],
      ),
    );
  }
}
