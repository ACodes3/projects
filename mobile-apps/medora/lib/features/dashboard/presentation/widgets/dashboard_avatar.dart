import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

/// Avatar displayed inside the dashboard profile capsule.
class DashboardAvatar extends StatelessWidget {
  const DashboardAvatar({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    return CircleAvatar(
      radius: AppSizes.avatarMd / 2,
      backgroundColor: colors.primaryContainer,
      child: ExcludeSemantics(
        child: Icon(
          Icons.person_outline,
          color: colors.onPrimaryContainer,
          size: AppSizes.iconLg,
        ),
      ),
    );
  }
}
