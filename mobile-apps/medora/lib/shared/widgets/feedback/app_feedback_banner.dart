import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../buttons/app_icon_button.dart';
import '../cards/app_card.dart';
import '../cards/app_surface.dart';
import '../chips/app_status_badge.dart';

/// Persistent inline application feedback.
///
/// The calling feature controls its visibility and dismissal.
class AppFeedbackBanner extends StatelessWidget {
  const AppFeedbackBanner({
    super.key,
    required this.title,
    required this.message,
    required this.type,
    this.onDismiss,
    this.announceChanges = false,
  }) : assert(title != ''),
       assert(message != '');

  final String title;
  final String message;

  final AppStatusType type;

  final VoidCallback? onDismiss;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      variant: AppSurfaceVariant.outlined,
      size: AppSurfaceSize.compact,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Semantics(
              liveRegion: announceChanges,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AppStatusBadge(label: title, type: type),

                  const SizedBox(height: AppSpacing.componentGap),

                  Text(
                    message,
                    style: context.appText.bodyMedium?.copyWith(
                      color: context.appColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ),

          if (onDismiss != null) ...[
            const SizedBox(width: AppSpacing.componentGap),

            AppIconButton(
              icon: Icons.close,
              tooltip: 'Dismiss message',
              onPressed: onDismiss,
            ),
          ],
        ],
      ),
    );
  }
}
