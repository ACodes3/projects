import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora icon-only action button.
///
/// Inherits icon sizing, touch targets and geometry
/// from the global application theme.
class AppIconButton extends StatelessWidget {
  const AppIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.isDestructive = false,
  }) : assert(tooltip != '');

  final IconData icon;

  final String tooltip;

  final VoidCallback? onPressed;

  final bool isDestructive;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return IconButton(
      onPressed: onPressed,
      tooltip: tooltip,
      style: isDestructive
          ? IconButton.styleFrom(foregroundColor: colors.error)
          : null,
      icon: Icon(icon),
    );
  }
}
