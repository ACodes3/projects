import 'package:material_ui/material_ui.dart';

import 'package:medora/shared/widgets/cards/app_overview_card.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

/// Dashboard overview of as-needed medications.
///
/// Independently receives as-needed treatment information
/// and its corresponding action.
class DashboardAsNeededCard extends StatelessWidget {
  const DashboardAsNeededCard({
    super.key,
    required this.onTap,
    this.description = 'No dose data',
    this.actionLabel = 'Not set',
  });

  final VoidCallback onTap;
  final String description;
  final String actionLabel;

  @override
  Widget build(BuildContext context) {
    return AppOverviewCard(
      title: 'As needed',
      description: description,
      icon: const AppPillIcon(),
      actionLabel: actionLabel,
      onTap: onTap,
    );
  }
}
