import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../buttons/app_button.dart';

/// Displays an empty collection or unavailable content
/// that is not caused by an application error.
class AppEmptyState extends StatelessWidget {
  const AppEmptyState({
    super.key,
    required this.title,
    required this.description,
    this.icon = Icons.inbox_outlined,
    this.actionLabel,
    this.actionIcon,
    this.onAction,
  }) : assert(title != ''),
       assert(description != ''),
       assert((actionLabel == null) == (onAction == null));

  final String title;
  final String description;
  final IconData icon;

  final String? actionLabel;
  final IconData? actionIcon;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return _AppStateContent(
      title: title,
      description: description,
      icon: icon,
      iconColor: context.appColors.primary,
      actionLabel: actionLabel,
      actionIcon: actionIcon,
      onAction: onAction,
      actionVariant: AppButtonVariant.primary,
    );
  }
}

/// Displays a recoverable application error.
///
/// Only user-facing, privacy-safe error messages
/// should be supplied to this component.
class AppErrorState extends StatelessWidget {
  const AppErrorState({
    super.key,
    this.title = 'Something went wrong',
    this.description = 'Please try again.',
    this.retryLabel = 'Try again',
    this.onRetry,
    this.announceChanges = true,
  }) : assert(title != ''),
       assert(description != '');

  final String title;
  final String description;
  final String retryLabel;

  final VoidCallback? onRetry;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    return _AppStateContent(
      title: title,
      description: description,
      icon: Icons.error_outline,
      iconColor: context.appColors.error,
      actionLabel: onRetry == null ? null : retryLabel,
      actionIcon: Icons.refresh,
      onAction: onRetry,
      actionVariant: AppButtonVariant.outlined,
      announceChanges: announceChanges,
    );
  }
}

/// Shared layout for empty and error states.
class _AppStateContent extends StatelessWidget {
  const _AppStateContent({
    required this.title,
    required this.description,
    required this.icon,
    required this.iconColor,
    required this.actionLabel,
    required this.actionIcon,
    required this.onAction,
    required this.actionVariant,
    this.announceChanges = false,
  });

  final String title;
  final String description;

  final IconData icon;
  final Color iconColor;

  final String? actionLabel;
  final IconData? actionIcon;
  final VoidCallback? onAction;

  final AppButtonVariant actionVariant;
  final bool announceChanges;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: AppSizes.maxDialogWidth),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.largeCardPadding),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ExcludeSemantics(
                child: Icon(
                  icon,
                  size: AppSizes.emptyStateIconSize,
                  color: iconColor,
                ),
              ),

              const SizedBox(height: AppSpacing.sectionGap),

              Semantics(
                liveRegion: announceChanges,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        title,
                        textAlign: TextAlign.center,
                        style: context.appText.titleLarge,
                      ),
                    ),

                    const SizedBox(height: AppSpacing.componentGap),

                    Text(
                      description,
                      textAlign: TextAlign.center,
                      style: context.appText.bodyMedium?.copyWith(
                        color: context.appColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),

              if (actionLabel != null && onAction != null) ...[
                const SizedBox(height: AppSpacing.sectionGap),

                AppButton(
                  label: actionLabel!,
                  icon: actionIcon,
                  variant: actionVariant,
                  onPressed: onAction,
                  fullWidth: true,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
