import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

/// Compact status capsule used inside medication cards.
class MedicationCardStatusCapsule extends StatelessWidget {
  const MedicationCardStatusCapsule({
    super.key,
    required this.icon,
    required this.label,
    this.isCritical = false,
  });

  final IconData icon;
  final String label;
  final bool isCritical;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final foreground = isCritical ? colors.error : colors.onSurface;

    return DecoratedBox(
      decoration: ShapeDecoration(
        shape: AppShapes.stadium.copyWith(
          side: BorderSide(color: colors.surface, width: AppSizes.borderWidth),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.sm,
        ),
        child: Row(
          children: [
            ExcludeSemantics(
              child: Icon(icon, size: AppSizes.iconSm, color: foreground),
            ),

            const SizedBox(width: AppSpacing.xs),

            Expanded(
              child: Text(
                label,
                style: context.appText.labelSmall?.copyWith(color: foreground),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
