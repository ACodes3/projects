import 'package:material_ui/material_ui.dart';

import 'package:medora/shared/widgets/cards/app_overview_card.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

/// Dashboard overview of scheduled medication doses.
///
/// Independently receives scheduled treatment information
/// and its corresponding action.
class DashboardScheduledCard extends StatelessWidget {
  const DashboardScheduledCard({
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
      title: 'Scheduled',
      description: description,
      icon: const AppPillIcon(),
      actionLabel: actionLabel,
      onTap: onTap,
    );
  }
}
