import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_theme_extensions.dart';
import 'app_icon_button.dart';

/// Circular action button using Medora's existing design system.
class AppCircularIconButton extends StatelessWidget {
  const AppCircularIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return Material(
      color: colors.surface,
      shape: CircleBorder(
        side: BorderSide(
          color: colors.outlineVariant,
          width: AppSizes.borderWidth,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: AppIconButton(icon: icon, tooltip: tooltip, onPressed: onPressed),
    );
  }
}
