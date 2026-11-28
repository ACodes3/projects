import 'package:material_ui/material_ui.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/feedback/app_state_views.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Main profile and application preferences destination.
class ProfilePage extends StatelessWidget {
  const ProfilePage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AppDestinationPage(
      header: AppPageHeader(
        title: 'Profile',
        subtitle: 'Manage your profiles and preferences',
      ),

      child: AppCard(
        variant: AppSurfaceVariant.tinted,

        child: AppEmptyState(
          icon: Icons.person_outline,
          title: 'Your personal space',
          description:
              'Personal information, family profiles and '
              'application preferences will appear here.',
        ),
      ),
    );
  }
}
