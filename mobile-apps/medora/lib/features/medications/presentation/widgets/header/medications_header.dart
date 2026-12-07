import 'package:material_ui/material_ui.dart';

import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Independent header for medication management.
///
/// Filtering and medication creation have independent callbacks.
class MedicationsHeader extends StatelessWidget {
  const MedicationsHeader({super.key, this.onFilterTap, this.onAddTap});

  final VoidCallback? onFilterTap;
  final VoidCallback? onAddTap;

  @override
  Widget build(BuildContext context) {
    return AppPageHeader(
      title: 'Medications',
      centered: true,

      leading: AppCircularIconButton(
        icon: Icons.tune,
        tooltip: 'Filter medications',
        onPressed: onFilterTap,
      ),

      trailing: AppCircularIconButton(
        icon: Icons.add,
        tooltip: 'Add medication',
        onPressed: onAddTap,
      ),
    );
  }
}
