import 'package:material_ui/material_ui.dart';

import '../../models/medication_card_data.dart';
import 'medication_card_status_capsule.dart';

/// Independent presentation of medication inventory status.
class MedicationCardStockStatusView extends StatelessWidget {
  const MedicationCardStockStatusView({super.key, required this.data});

  final MedicationCardData data;

  String get _label {
    final statusLabel = switch (data.stockStatus) {
      MedicationCardStockStatus.unavailable => 'Stock unavailable',
      MedicationCardStockStatus.notTracked => 'Stock not tracked',
      MedicationCardStockStatus.available => 'In stock',
      MedicationCardStockStatus.lowStock => 'Low stock',
      MedicationCardStockStatus.outOfStock => 'Out of stock',
    };

    if (data.stockStatus == MedicationCardStockStatus.unavailable ||
        data.stockStatus == MedicationCardStockStatus.notTracked) {
      return statusLabel;
    }

    final quantity = data.stockLabel?.trim();

    if (quantity == null || quantity.isEmpty) {
      return statusLabel;
    }

    return '$statusLabel · $quantity';
  }

  bool get _isCritical =>
      data.stockStatus == MedicationCardStockStatus.outOfStock;

  @override
  Widget build(BuildContext context) {
    return MedicationCardStatusCapsule(
      icon: Icons.inventory_2_outlined,
      label: _label,
      isCritical: _isCritical,
    );
  }
}
