import 'package:material_ui/material_ui.dart';

import '../../models/medication_card_data.dart';
import 'medication_card_status_capsule.dart';

/// Independent presentation of medication scheduling status.
class MedicationCardScheduleStatus extends StatelessWidget {
  const MedicationCardScheduleStatus({super.key, required this.data});

  final MedicationCardData data;

  String get _label {
    if (data.isArchived) {
      return 'Archived';
    }

    if (data.treatmentType == MedicationCardTreatmentType.asNeeded) {
      return 'As needed';
    }

    final nextAdministration = data.nextAdministrationLabel?.trim();

    if (nextAdministration == null || nextAdministration.isEmpty) {
      return 'Next dose unavailable';
    }

    return nextAdministration;
  }

  @override
  Widget build(BuildContext context) {
    return MedicationCardStatusCapsule(
      icon: data.isArchived ? Icons.archive_outlined : Icons.schedule_outlined,
      label: _label,
    );
  }
}
