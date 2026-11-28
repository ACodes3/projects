import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_spacing.dart';
import 'app_surface.dart';

/// Centralized Medora content card.
///
/// Builds upon AppSurface and adds consistent content
/// padding and default elevation behavior.
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.variant = AppSurfaceVariant.standard,
    this.size = AppSurfaceSize.standard,
    this.padding,
    this.elevated,
    this.onTap,
  });

  final Widget child;

  final AppSurfaceVariant variant;

  final AppSurfaceSize size;

  final EdgeInsetsGeometry? padding;

  final bool? elevated;

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final defaultPadding = switch (size) {
      AppSurfaceSize.compact => AppSpacing.compactCardPadding,
      AppSurfaceSize.standard => AppSpacing.cardPadding,
      AppSurfaceSize.large => AppSpacing.largeCardPadding,
    };

    final resolvedElevation =
        elevated ?? (variant == AppSurfaceVariant.standard);

    return AppSurface(
      variant: variant,
      size: size,
      elevated: resolvedElevation,
      onTap: onTap,
      child: Padding(
        padding: padding ?? EdgeInsets.all(defaultPadding),
        child: child,
      ),
    );
  }
}
