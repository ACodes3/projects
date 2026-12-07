import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

import '../../models/medication_card_data.dart';
import '../filters/medications_filters.dart';
import '../medication_card/medication_card.dart';
import 'medication_list_empty_state.dart';

/// Independent medication collection.
///
/// Receives presentation records that have already been
/// filtered and ordered by the parent or feature controller.
///
/// Does not retrieve, modify or delete medication records.
class MedicationsList extends StatelessWidget {
  const MedicationsList({
    super.key,
    required List<MedicationCardData> this.items,
    required this.searchQuery,
    required this.filter,
    required ValueChanged<MedicationCardData> this.onDetailsTap,
    required ValueChanged<MedicationCardData> this.onOptionsTap,
  });

  /// Used when medication data is not available.
  ///
  /// Does not require unfinished medication actions.
  const MedicationsList.unavailable({
    super.key,
    required this.searchQuery,
    required this.filter,
  }) : items = null,
       onDetailsTap = null,
       onOptionsTap = null;

  final List<MedicationCardData>? items;

  final String searchQuery;
  final MedicationListFilter filter;

  final ValueChanged<MedicationCardData>? onDetailsTap;
  final ValueChanged<MedicationCardData>? onOptionsTap;

  @override
  Widget build(BuildContext context) {
    final records = items;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text('Your medications', style: context.appText.titleMedium),
        ),

        const SizedBox(height: AppSpacing.md),

        if (records == null || records.isEmpty)
          MedicationListEmptyState(
            dataAvailable: records != null,
            searchQuery: searchQuery,
            filter: filter,
          )
        else
          for (var index = 0; index < records.length; index++) ...[
            if (index > 0) const SizedBox(height: AppSpacing.sm),

            MedicationCard(
              key: ValueKey(records[index].id),
              data: records[index],

              onDetailsTap: () {
                onDetailsTap!(records[index]);
              },

              onOptionsTap: () {
                onOptionsTap!(records[index]);
              },
            ),
          ],
      ],
    );
  }
}
