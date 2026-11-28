import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

import 'dashboard_quick_action.dart';

/// Dashboard quick-access section.
///
/// Each action receives an independent callback.
class DashboardQuickActions extends StatelessWidget {
  const DashboardQuickActions({
    super.key,
    required this.onDocumentsTap,
    required this.onPlansTap,
    this.onDownloadTap,
  });

  final VoidCallback onDocumentsTap;
  final VoidCallback onPlansTap;
  final VoidCallback? onDownloadTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;

    final actions = [
      DashboardQuickAction(
        label: 'Documents',
        icon: Icons.description_outlined,
        onTap: onDocumentsTap,
      ),

      DashboardQuickAction(
        label: 'Plans',
        icon: Icons.event_note_outlined,
        onTap: onPlansTap,
      ),

      DashboardQuickAction(
        label: 'Download',
        icon: Icons.file_download_outlined,
        onTap: onDownloadTap,
        disabledTooltip: 'Download is not available yet',
      ),
    ];

    final fontSize = context.appText.bodyMedium!.fontSize!;

    final enlargedText =
        MediaQuery.textScalerOf(context).scale(fontSize) > fontSize * 1.5;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.surfaceContainer,
        borderRadius: AppShapes.cardRadius,
      ),

      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.sm),

        child: enlargedText
            ? Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var index = 0; index < actions.length; index++) ...[
                    if (index > 0) const SizedBox(height: AppSpacing.sm),

                    actions[index],
                  ],
                ],
              )
            : IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (var index = 0; index < actions.length; index++) ...[
                      if (index > 0) const SizedBox(width: AppSpacing.sm),

                      Expanded(child: actions[index]),
                    ],
                  ],
                ),
              ),
      ),
    );
  }
}
