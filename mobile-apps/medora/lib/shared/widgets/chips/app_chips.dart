import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora informational category chip.
///
/// Displays classifications without creating
/// an interactive selection control.
class AppCategoryChip extends StatelessWidget {
  const AppCategoryChip({super.key, required this.label, this.icon})
    : assert(label != '');

  final String label;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return Chip(
      label: Text(label),
      labelStyle: context.appText.labelMedium?.copyWith(
        color: colors.onSurface,
      ),
      backgroundColor: colors.surfaceContainerHighest,
      shape: AppShapes.chip,
      side: BorderSide.none,
      avatar: icon == null
          ? null
          : ExcludeSemantics(
              child: Icon(icon, size: AppSizes.iconSm, color: colors.onSurface),
            ),
    );
  }
}

/// Centralized Medora selectable filter chip.
///
/// The calling widget owns the selected state.
class AppFilterChip extends StatelessWidget {
  const AppFilterChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onSelected,
    this.tooltip,
  }) : assert(label != '');

  final String label;

  final bool selected;

  final ValueChanged<bool>? onSelected;

  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return ConstrainedBox(
      constraints: const BoxConstraints(
        minWidth: AppSizes.minTouchTarget,
        minHeight: AppSizes.minTouchTarget,
      ),
      child: FilterChip(
        label: Text(label),
        selected: selected,
        onSelected: onSelected,
        tooltip: tooltip,
        shape: AppShapes.chip,
        backgroundColor: colors.surface,
        selectedColor: colors.primaryContainer,
        checkmarkColor: colors.onPrimaryContainer,
        showCheckmark: true,
        materialTapTargetSize: MaterialTapTargetSize.padded,
      ),
    );
  }
}
