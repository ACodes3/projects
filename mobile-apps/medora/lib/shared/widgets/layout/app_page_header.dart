import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Shared conventional, centered and compact page headers.
class AppPageHeader extends StatelessWidget {
  const AppPageHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.trailing,
    this.compact = false,
    this.centered = false,
    this.onTitleTap,
  }) : assert(title != ''),
       assert(compact || onTitleTap == null),
       assert(!compact || !centered);

  final String title;
  final String? subtitle;
  final Widget? leading;
  final Widget? trailing;
  final bool compact;
  final bool centered;
  final VoidCallback? onTitleTap;

  @override
  Widget build(BuildContext context) {
    if (compact) {
      return _buildCompactHeader(context);
    }

    if (centered) {
      return _buildCenteredHeader(context);
    }

    final colors = context.appColors;
    final typography = context.appText;
    final subtitleText = subtitle;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (leading != null) ...[
          leading!,
          const SizedBox(width: AppSpacing.iconTextGap),
        ],
        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                header: true,
                child: Text(title, style: typography.titleLarge),
              ),
              if (subtitleText != null && subtitleText.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xs),
                Text(
                  subtitleText,
                  style: typography.bodyMedium?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
              ],
            ],
          ),
        ),
        if (trailing != null) ...[
          const SizedBox(width: AppSpacing.iconTextGap),
          trailing!,
        ],
      ],
    );
  }

  /// Balanced header with equally sized action slots.
  Widget _buildCenteredHeader(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;
    final subtitleText = subtitle;

    final hasActions = leading != null || trailing != null;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (hasActions) ...[
          SizedBox(width: AppSizes.minTouchTarget, child: leading),
          const SizedBox(width: AppSpacing.sm),
        ],

        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Semantics(
                header: true,
                child: Text(
                  title,
                  textAlign: TextAlign.center,
                  style: typography.titleMedium,
                ),
              ),

              if (subtitleText != null && subtitleText.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xs),
                Text(
                  subtitleText,
                  textAlign: TextAlign.center,
                  style: typography.bodyMedium?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
              ],
            ],
          ),
        ),

        if (hasActions) ...[
          const SizedBox(width: AppSpacing.sm),
          SizedBox(width: AppSizes.minTouchTarget, child: trailing),
        ],
      ],
    );
  }

  Widget _buildCompactHeader(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;
    final subtitleText = subtitle;

    final shape = AppShapes.stadium.copyWith(
      side: BorderSide(
        color: colors.outlineVariant,
        width: AppSizes.borderWidth,
      ),
    );

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: Material(
              color: colors.surface,
              shape: shape,
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: onTitleTap,
                customBorder: shape,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    minHeight: AppSizes.minTouchTarget,
                  ),
                  child: Padding(
                    padding: const EdgeInsetsDirectional.fromSTEB(
                      AppSpacing.xs,
                      AppSpacing.xs,
                      AppSpacing.md,
                      AppSpacing.xs,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (leading != null) ...[
                          leading!,
                          const SizedBox(width: AppSpacing.sm),
                        ],
                        Flexible(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Semantics(
                                header: true,
                                child: Text(
                                  title,
                                  style: typography.labelLarge,
                                ),
                              ),
                              if (subtitleText != null &&
                                  subtitleText.trim().isNotEmpty)
                                Text(
                                  subtitleText,
                                  style: typography.labelSmall?.copyWith(
                                    color: colors.onSurfaceVariant,
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        if (trailing != null) ...[
          const SizedBox(width: AppSpacing.md),
          trailing!,
        ],
      ],
    );
  }
}
