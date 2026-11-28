import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_elevation.dart';
import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Supported visual surface variants.
enum AppSurfaceVariant { standard, tinted, outlined, primary }

/// Supported surface dimensions.
enum AppSurfaceSize { compact, standard, large }

/// Centralized visual foundation for Medora containers.
///
/// Handles background colors, foreground colors, geometry,
/// borders, shadows and optional interaction.
class AppSurface extends StatelessWidget {
  const AppSurface({
    super.key,
    required this.child,
    this.variant = AppSurfaceVariant.standard,
    this.size = AppSurfaceSize.standard,
    this.elevated = false,
    this.onTap,
  });

  final Widget child;

  final AppSurfaceVariant variant;

  final AppSurfaceSize size;

  final bool elevated;

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final backgroundColor = switch (variant) {
      AppSurfaceVariant.standard => colors.surface,
      AppSurfaceVariant.tinted => colors.surfaceContainerHighest,
      AppSurfaceVariant.outlined => colors.surface,
      AppSurfaceVariant.primary => colors.primary,
    };

    final foregroundColor = switch (variant) {
      AppSurfaceVariant.primary => colors.onPrimary,
      _ => colors.onSurface,
    };

    final baseShape = switch (size) {
      AppSurfaceSize.compact => AppShapes.compactCard,
      AppSurfaceSize.standard => AppShapes.card,
      AppSurfaceSize.large => AppShapes.largeCard,
    };

    final shape = baseShape.copyWith(
      side: variant == AppSurfaceVariant.outlined
          ? BorderSide(
              color: colors.outlineVariant,
              width: AppSizes.borderWidth,
            )
          : BorderSide.none,
    );

    Widget content = IconTheme.merge(
      data: IconThemeData(color: foregroundColor),
      child: child,
    );

    if (onTap != null) {
      content = Semantics(
        button: true,
        child: InkWell(
          onTap: onTap,
          customBorder: shape,
          overlayColor: WidgetStateProperty.resolveWith<Color?>((states) {
            if (states.contains(WidgetState.pressed) ||
                states.contains(WidgetState.focused)) {
              return foregroundColor.withValues(alpha: 0.10);
            }

            if (states.contains(WidgetState.hovered)) {
              return foregroundColor.withValues(alpha: 0.08);
            }

            return null;
          }),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minWidth: AppSizes.minTouchTarget,
              minHeight: AppSizes.minTouchTarget,
            ),
            child: content,
          ),
        ),
      );
    }

    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: shape.borderRadius,
        boxShadow: elevated ? context.appShadows.card : null,
      ),
      child: Material(
        color: backgroundColor,
        elevation: AppElevation.none,
        surfaceTintColor: Colors.transparent,
        shape: shape,
        clipBehavior: Clip.antiAlias,
        textStyle: context.appText.bodyMedium?.copyWith(color: foregroundColor),
        child: content,
      ),
    );
  }
}
