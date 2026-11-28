import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:medora/app/router/app_routes.dart';
import 'package:medora/core/constants/app_constants.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/calendar/app_week_strip.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

import '../widgets/dashboard_avatar.dart';
import '../widgets/dashboard_medication_cards.dart';
import '../widgets/dashboard_notifications_button.dart';
import '../widgets/dashboard_quick_actions.dart';
import '../widgets/dashboard_treatment_overview.dart';

/// Medora's main health dashboard.
///
/// Composes independent dashboard components and
/// coordinates their application navigation.
class DashboardPage extends StatelessWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context) {
    return AppDestinationPage(
      headerGap: AppSpacing.lg,

      header: AppPageHeader(
        title: AppConstants.appName,
        compact: true,
        leading: const DashboardAvatar(),
        trailing: const DashboardNotificationsButton(),

        onTitleTap: () {
          context.goNamed(AppRoutes.profileName);
        },
      ),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,

        children: [
          Semantics(
            header: true,

            child: Text('Your schedule', style: context.appText.titleMedium),
          ),

          const SizedBox(height: AppSpacing.md),

          AppWeekStrip(today: DateTime.now()),

          const SizedBox(height: AppSpacing.md),

          DashboardMedicationCards(
            onScheduledTap: () {
              context.goNamed(AppRoutes.scheduleName);
            },

            onAsNeededTap: () {
              context.goNamed(AppRoutes.medicationsName);
            },
          ),

          const SizedBox(height: AppSpacing.sm),

          DashboardQuickActions(
            onDocumentsTap: () {
              context.goNamed(AppRoutes.recordsName);
            },

            onPlansTap: () {
              context.goNamed(AppRoutes.scheduleName);
            },
          ),

          const SizedBox(height: AppSpacing.sm),

          DashboardTreatmentOverview(
            onOpenRecords: () {
              context.goNamed(AppRoutes.recordsName);
            },
          ),
        ],
      ),
    );
  }
}
