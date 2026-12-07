/// Treatment categories displayed by medication cards.
enum MedicationCardTreatmentType {
  scheduled('Scheduled'),
  asNeeded('PRN');

  const MedicationCardTreatmentType(this.label);

  final String label;
}

/// Presentation states for medication inventory.
enum MedicationCardStockStatus {
  unavailable,
  notTracked,
  available,
  lowStock,
  outOfStock,
}

/// Read-only presentation data for a medication card.
///
/// This is not a database entity or a treatment-plan model.
/// Values will be mapped from the medication domain
/// when repository integration is implemented.
class MedicationCardData {
  const MedicationCardData({
    required this.id,
    required this.name,
    required this.treatmentType,
    this.genericIngredient,
    this.strength,
    this.dosageForm,
    this.nextAdministrationLabel,
    this.stockLabel,
    this.stockStatus = MedicationCardStockStatus.unavailable,
    this.isArchived = false,
  }) : assert(id != ''),
       assert(name != '');

  final String id;
  final String name;
  final String? genericIngredient;
  final String? strength;
  final String? dosageForm;

  final MedicationCardTreatmentType treatmentType;

  final String? nextAdministrationLabel;

  final String? stockLabel;
  final MedicationCardStockStatus stockStatus;

  final bool isArchived;
}
