import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_elevation.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../../../core/theme/app_typography.dart';

/// Centralized Medora floating bottom navigation.
///
/// Uses a custom layout while preserving Material
/// interaction feedback and accessible selection.
class AppBottomNavigation extends StatelessWidget {
  const AppBottomNavigation({
    super.key,
    required this.selectedIndex,
    required this.destinations,
    required this.onDestinationSelected,
  }) : assert(destinations.length >= 2),
       assert(selectedIndex >= 0),
       assert(selectedIndex < destinations.length);

  final int selectedIndex;
  final List<NavigationDestination> destinations;
  final ValueChanged<int> onDestinationSelected;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final shape = AppShapes.largeCard.copyWith(
      side: BorderSide(
        color: colors.outlineVariant,
        width: AppSizes.borderWidth,
      ),
    );

    return Padding(
      padding: const EdgeInsets.only(
        left: AppSpacing.navigationHorizontalMargin,
        right: AppSpacing.navigationHorizontalMargin,
        bottom: AppSpacing.navigationBottomMargin,
      ),

      child: Align(
        alignment: Alignment.bottomCenter,
        heightFactor: 1,

        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: AppSizes.maxContentWidth),

          child: DecoratedBox(
            decoration: ShapeDecoration(
              shape: shape,
              shadows: context.appShadows.card,
            ),

            child: Material(
              key: const ValueKey('app-bottom-navigation-surface'),

              color: colors.surface,
              shape: shape,
              elevation: AppElevation.none,
              surfaceTintColor: Colors.transparent,
              clipBehavior: Clip.antiAlias,

              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minHeight: AppSizes.bottomNavigationMinHeight,
                ),

                child: Padding(
                  padding: const EdgeInsets.all(AppSpacing.xs),

                  child: Row(
                    children: [
                      for (var index = 0; index < destinations.length; index++)
                        Expanded(
                          child: _AppNavigationItem(
                            index: index,
                            destination: destinations[index],
                            selected: selectedIndex == index,
                            onTap: () {
                              onDestinationSelected(index);
                            },
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Individual navigation destination.
class _AppNavigationItem extends StatelessWidget {
  const _AppNavigationItem({
    required this.index,
    required this.destination,
    required this.selected,
    required this.onTap,
  });

  final int index;
  final NavigationDestination destination;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final enabled = destination.enabled;

    final foregroundColor = !enabled
        ? context.appTheme.disabledColor
        : selected
        ? colors.primary
        : colors.onSurfaceVariant;

    final icon = selected
        ? destination.selectedIcon ?? destination.icon
        : destination.icon;

    return Semantics(
      button: true,
      selected: selected,
      enabled: enabled,

      child: Tooltip(
        message: destination.tooltip ?? destination.label,
        excludeFromSemantics: true,

        child: InkWell(
          onTap: enabled ? onTap : null,
          customBorder: AppShapes.navigation,

          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: AppSizes.navigationItemMinSize,
            ),

            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),

              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,

                children: [
                  AnimatedContainer(
                    key: ValueKey('app-navigation-indicator-$index'),

                    duration: AppMotion.durationFor(
                      context,
                      AppMotion.navigationTransition,
                    ),

                    curve: AppMotion.standard,

                    width: AppSizes.minTouchTarget,
                    height: AppSizes.iconXl,

                    decoration: ShapeDecoration(
                      color: selected
                          ? colors.primaryContainer
                          : Colors.transparent,

                      shape: AppShapes.navigation,
                    ),

                    alignment: Alignment.center,

                    child: ExcludeSemantics(
                      child: IconTheme.merge(
                        data: IconThemeData(
                          size: AppSizes.navigationIconSize,
                          color: foregroundColor,
                        ),
                        child: icon,
                      ),
                    ),
                  ),

                  const SizedBox(height: AppSpacing.xs),

                  Text(
                    destination.label,
                    textAlign: TextAlign.center,

                    style: context.appText.labelSmall?.copyWith(
                      color: foregroundColor,
                      fontWeight: selected
                          ? AppTypography.semibold
                          : AppTypography.medium,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
