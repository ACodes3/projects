import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_shapes.dart';
import '../buttons/app_icon_button.dart';

/// Centralized Medora search input.
///
/// Provides reactive clear-button visibility, a rounded
/// search appearance and query-change callbacks.
///
/// The calling widget owns the text controller.
class AppSearchField extends StatelessWidget {
  const AppSearchField({
    super.key,
    required this.controller,
    this.focusNode,
    this.label = 'Search',
    this.onChanged,
    this.onSubmitted,
    this.enabled = true,
  }) : assert(label != '');

  final TextEditingController controller;

  final FocusNode? focusNode;

  final String label;

  final ValueChanged<String>? onChanged;

  final ValueChanged<String>? onSubmitted;

  final bool enabled;

  /// Preserves the existing theme border configuration
  /// while applying the centralized rounded search shape.
  InputBorder? _searchBorder(InputBorder? border) {
    if (border is OutlineInputBorder) {
      return border.copyWith(borderRadius: AppShapes.radiusXxxl);
    }

    return border;
  }

  void _clearSearch() {
    controller.clear();
    onChanged?.call('');
  }

  @override
  Widget build(BuildContext context) {
    final inputTheme = Theme.of(context).inputDecorationTheme;

    return TextField(
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,

      keyboardType: TextInputType.text,
      textInputAction: TextInputAction.search,

      onChanged: onChanged,
      onSubmitted: onSubmitted,

      decoration: InputDecoration(
        labelText: label,

        prefixIcon: const Icon(Icons.search),

        border: _searchBorder(inputTheme.border),

        enabledBorder: _searchBorder(inputTheme.enabledBorder),

        focusedBorder: _searchBorder(inputTheme.focusedBorder),

        disabledBorder: _searchBorder(inputTheme.disabledBorder),

        errorBorder: _searchBorder(inputTheme.errorBorder),

        focusedErrorBorder: _searchBorder(inputTheme.focusedErrorBorder),

        suffixIcon: ValueListenableBuilder<TextEditingValue>(
          valueListenable: controller,
          builder: (context, value, child) {
            if (value.text.isEmpty) {
              return const SizedBox.shrink();
            }

            return AppIconButton(
              icon: Icons.close,
              tooltip: 'Clear search',
              onPressed: enabled ? _clearSearch : null,
            );
          },
        ),
      ),
    );
  }
}
