import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

import '../filters/medications_filters.dart';

/// Compact empty state for the medication collection.
///
/// Distinguishes unavailable data from an actual empty
/// collection and empty search or filter results.
class MedicationListEmptyState extends StatelessWidget {
  const MedicationListEmptyState({
    super.key,
    required this.dataAvailable,
    required this.searchQuery,
    required this.filter,
  });

  final bool dataAvailable;
  final String searchQuery;
  final MedicationListFilter filter;

  bool get _hasSearch => searchQuery.trim().isNotEmpty;

  bool get _hasFilter => filter != MedicationListFilter.all;

  String get _title {
    if (!dataAvailable) {
      return 'Medication data unavailable';
    }

    if (_hasSearch) {
      return 'No matching medications';
    }

    if (_hasFilter) {
      return 'No ${filter.label.toLowerCase()} medications';
    }

    return 'No medications yet';
  }

  String get _description {
    if (!dataAvailable) {
      if (_hasSearch) {
        return 'No medication records are available '
            'to search yet.';
      }

      if (_hasFilter) {
        return 'No medication records are available '
            'for this filter yet.';
      }

      return 'Your medication list and treatment information '
          'will appear here.';
    }

    if (_hasSearch) {
      return 'Try another search or change your filters.';
    }

    if (_hasFilter) {
      return 'There are no medications in this category.';
    }

    return 'Add your first medication using the plus button.';
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    return AppCard(
      variant: AppSurfaceVariant.tinted,
      elevated: false,

      padding: const EdgeInsets.all(AppSpacing.md),

      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,

        children: [
          CircleAvatar(
            radius: AppSizes.avatarMd / 2,
            backgroundColor: colors.surface,

            child: ExcludeSemantics(
              child: IconTheme.merge(
                data: IconThemeData(
                  color: colors.onSurface,
                  size: AppSizes.iconMd,
                ),

                child: const AppPillIcon(),
              ),
            ),
          ),

          const SizedBox(width: AppSpacing.iconTextGap),

          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,

              children: [
                Text(_title, style: typography.titleSmall),

                const SizedBox(height: AppSpacing.xs),

                Text(
                  _description,
                  style: typography.bodySmall?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
