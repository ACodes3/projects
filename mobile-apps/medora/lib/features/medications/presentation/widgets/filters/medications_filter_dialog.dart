import 'package:material_ui/material_ui.dart';

import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/dialogs/app_dialog.dart';

import 'medications_filters.dart';

/// Medication filter-selection dialog.
///
/// Reuses the same filter component as the medication page.
class MedicationsFilterDialog {
  const MedicationsFilterDialog._();

  static Future<MedicationListFilter?> show(
    BuildContext context, {
    required MedicationListFilter selected,
  }) {
    return AppDialog.show<MedicationListFilter>(
      context,
      title: 'Filter medications',
      contentBuilder: (dialogContext) {
        return MedicationsFilters(
          selected: selected,
          onChanged: (filter) {
            Navigator.of(dialogContext).pop(filter);
          },
        );
      },
      actionsBuilder: (dialogContext) {
        return [
          AppButton(
            label: 'Close',
            onPressed: () {
              Navigator.of(dialogContext).pop();
            },
          ),
        ];
      },
    );
  }
}
