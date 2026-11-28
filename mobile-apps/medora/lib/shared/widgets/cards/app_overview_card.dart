import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import 'app_card.dart';
import 'app_surface.dart';

/// Compact medication-style overview card.
class AppOverviewCard extends StatelessWidget {
  const AppOverviewCard({
    super.key,
    required this.title,
    required this.description,
    required this.icon,
    required this.onTap,
    this.actionLabel = 'Not set',
  });

  static const double _minimumContentHeight = 104;

  final String title;
  final String description;
  final Widget icon;
  final VoidCallback onTap;
  final String actionLabel;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    return AppCard(
      variant: AppSurfaceVariant.tinted,
      elevated: false,
      padding: const EdgeInsets.all(AppSpacing.md),
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minimumContentHeight),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _CircleIcon(child: icon),

                const SizedBox(width: AppSpacing.sm),

                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: typography.labelLarge),
                      const SizedBox(height: AppSpacing.xxs),
                      Text(
                        description,
                        style: typography.labelSmall?.copyWith(
                          color: colors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),

            const SizedBox(height: AppSpacing.lg),

            Row(
              children: [
                Expanded(
                  child: DecoratedBox(
                    decoration: ShapeDecoration(
                      shape: AppShapes.stadium.copyWith(
                        side: BorderSide(
                          color: colors.surface,
                          width: AppSizes.borderWidth,
                        ),
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.xs,
                        vertical: AppSpacing.sm,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          ExcludeSemantics(
                            child: Icon(
                              Icons.schedule_outlined,
                              size: AppSizes.iconSm,
                              color: colors.onSurface,
                            ),
                          ),
                          const SizedBox(width: AppSpacing.xs),
                          Flexible(
                            child: Text(
                              actionLabel,
                              textAlign: TextAlign.center,
                              style: typography.labelSmall,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                const SizedBox(width: AppSpacing.sm),

                const _CircleIcon(child: Icon(Icons.north_east)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _CircleIcon extends StatelessWidget {
  const _CircleIcon({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return SizedBox.square(
      dimension: AppSizes.avatarSm,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: colors.surface,
          shape: BoxShape.circle,
        ),
        child: Center(
          child: ExcludeSemantics(
            child: IconTheme.merge(
              data: IconThemeData(
                color: colors.onSurface,
                size: AppSizes.iconMd,
              ),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}
