import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Main destination for accessing health records.
class RecordsPage extends StatelessWidget {
  const RecordsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AppDestinationPage(
      header: AppPageHeader(
        title: 'Records',
        subtitle: 'Your health information in one place',
      ),

      child: AppCard(
        variant: AppSurfaceVariant.tinted,

        child: AppEmptyState(
          icon: Icons.assignment_outlined,
          title: 'Your health records',
          description:
              'Treatment history, prescriptions, journal entries '
              'and measurements will appear here.',
        ),
      ),
    );
  }
}
