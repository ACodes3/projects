import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Main medication management destination.
class MedicationsPage extends StatelessWidget {
  const MedicationsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AppDestinationPage(
      header: AppPageHeader(
        title: 'Medications',
        subtitle: 'Manage your medications and treatments',
      ),

      child: AppCard(
        variant: AppSurfaceVariant.tinted,

        child: AppEmptyState(
          icon: Icons.list_alt_outlined,
          title: 'Your medications',
          description:
              'Your medication list and treatment information '
              'will appear here.',
        ),
      ),
    );
  }
}
