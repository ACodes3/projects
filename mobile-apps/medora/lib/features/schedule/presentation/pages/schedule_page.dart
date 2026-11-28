import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Main medication scheduling destination.
class SchedulePage extends StatelessWidget {
  const SchedulePage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AppDestinationPage(
      header: AppPageHeader(
        title: 'Schedule',
        subtitle: 'Organize your daily treatment',
      ),

      child: AppCard(
        variant: AppSurfaceVariant.tinted,

        child: AppEmptyState(
          icon: Icons.calendar_month_outlined,
          title: 'Your treatment schedule',
          description:
              'Upcoming doses and medication reminders '
              'will appear here.',
        ),
      ),
    );
  }
}
