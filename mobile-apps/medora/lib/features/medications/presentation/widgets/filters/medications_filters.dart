import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_spacing.dart';

/// Medication list categories defined in the blueprint.
enum MedicationListFilter {
  all('All'),
  scheduled('Scheduled'),
  asNeeded('As-needed'),
  archived('Archived');

  const MedicationListFilter(this.label);

  final String label;
}

/// Independent medication filter selector.
///
/// Selection is controlled by the parent.
class MedicationsFilters extends StatelessWidget {
  const MedicationsFilters({
    super.key,
    required this.selected,
    required this.onChanged,
  });

  final MedicationListFilter selected;
  final ValueChanged<MedicationListFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: AppSpacing.sm,
      runSpacing: AppSpacing.xs,
      children: [
        for (final filter in MedicationListFilter.values)
          ChoiceChip(
            label: Text(filter.label),
            selected: selected == filter,
            showCheckmark: false,
            shape: AppShapes.stadium,
            onSelected: (isSelected) {
              if (isSelected && selected != filter) {
                onChanged(filter);
              }
            },
          ),
      ],
    );
  }
}
