import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';

/// Individual dashboard quick-access tile.
///
/// Supports independent actions and unavailable features.
class DashboardQuickAction extends StatelessWidget {
  const DashboardQuickAction({
    super.key,
    required this.label,
    required this.icon,
    this.onTap,
    this.disabledTooltip,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final String? disabledTooltip;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final enabled = onTap != null;

    final foreground = enabled ? colors.onSurface : colors.onSurfaceVariant;

    final card = AppCard(
      variant: AppSurfaceVariant.tinted,
      size: AppSurfaceSize.compact,
      elevated: false,
      onTap: onTap,
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.xs,
        vertical: AppSpacing.md,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          ExcludeSemantics(
            child: Icon(icon, size: AppSizes.iconLg, color: foreground),
          ),

          const SizedBox(height: AppSpacing.sm),

          Text(
            label,
            textAlign: TextAlign.center,
            style: context.appText.labelSmall?.copyWith(color: foreground),
          ),
        ],
      ),
    );

    if (enabled) {
      return card;
    }

    return Semantics(
      button: true,
      enabled: false,
      child: Tooltip(
        message: disabledTooltip ?? '$label is not available yet',
        child: card,
      ),
    );
  }
}
