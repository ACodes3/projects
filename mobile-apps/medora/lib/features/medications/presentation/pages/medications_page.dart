import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/shared/widgets/layout/app_destination_page.dart';

import '../widgets/filters/medications_filter_dialog.dart';
import '../widgets/filters/medications_filters.dart';
import '../widgets/header/medications_header.dart';
import '../widgets/medication_list/medications_list.dart';
import '../widgets/overview/medications_overview.dart';
import '../widgets/search/medications_search.dart';

/// Main medication management destination.
///
/// Coordinates independent medication management
/// components and their presentation state.
class MedicationsPage extends StatefulWidget {
  const MedicationsPage({super.key});

  @override
  State<MedicationsPage> createState() => _MedicationsPageState();
}

class _MedicationsPageState extends State<MedicationsPage> {
  final TextEditingController _searchController = TextEditingController();

  MedicationListFilter _selectedFilter = MedicationListFilter.all;

  String get _searchQuery => _searchController.text.trim();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _onSearchChanged(String value) {
    setState(() {});
  }

  void _onFilterChanged(MedicationListFilter filter) {
    if (_selectedFilter == filter) {
      return;
    }

    setState(() {
      _selectedFilter = filter;
    });
  }

  Future<void> _openFilters() async {
    FocusScope.of(context).unfocus();

    final selected = await MedicationsFilterDialog.show(
      context,
      selected: _selectedFilter,
    );

    if (!mounted || selected == null) {
      return;
    }

    _onFilterChanged(selected);
  }

  @override
  Widget build(BuildContext context) {
    return AppDestinationPage(
      headerGap: AppSpacing.lg,

      header: MedicationsHeader(onFilterTap: _openFilters),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,

        children: [
          MedicationsSearch(
            controller: _searchController,
            onChanged: _onSearchChanged,
          ),

          const SizedBox(height: AppSpacing.md),

          MedicationsFilters(
            selected: _selectedFilter,
            onChanged: _onFilterChanged,
          ),

          const SizedBox(height: AppSpacing.md),

          const MedicationsOverview(),

          const SizedBox(height: AppSpacing.lg),

          MedicationsList.unavailable(
            searchQuery: _searchQuery,
            filter: _selectedFilter,
          ),
        ],
      ),
    );
  }
}
