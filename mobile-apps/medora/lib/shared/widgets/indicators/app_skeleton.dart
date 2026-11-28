import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora skeleton loading placeholder.
///
/// Remains static in all appearance and motion modes.
/// Decorative placeholders are excluded from accessibility
/// semantics.
class AppSkeleton extends StatelessWidget {
  const AppSkeleton({
    super.key,
    required this.height,
    this.width = double.infinity,
    this.borderRadius = AppShapes.radiusMd,
  }) : assert(height > 0),
       assert(width > 0);

  final double height;
  final double width;

  final BorderRadiusGeometry borderRadius;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        width: width,
        height: height,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: context.appColors.surfaceContainerHighest,
            borderRadius: borderRadius,
          ),
        ),
      ),
    );
  }
}
