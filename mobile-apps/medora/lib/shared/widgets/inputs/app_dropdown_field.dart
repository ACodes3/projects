import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_elevation.dart';
import '../../../core/theme/app_shapes.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_theme_extensions.dart';

/// Centralized Medora dropdown form field.
class AppDropdownField<T extends Object> extends StatelessWidget {
  const AppDropdownField({
    super.key,
    required this.label,
    required this.options,
    required this.onChanged,
    this.initialValue,
    this.hint,
    this.helperText,
    this.isRequired = false,
    this.requiredMessage = 'This field is required.',
    this.validator,
    this.autovalidateMode = AutovalidateMode.disabled,
  }) : assert(label != '');

  final String label;
  final Map<T, String> options;
  final T? initialValue;

  final String? hint;
  final String? helperText;

  final bool isRequired;
  final String requiredMessage;

  final ValueChanged<T?>? onChanged;
  final FormFieldValidator<T>? validator;
  final AutovalidateMode autovalidateMode;

  String? _validate(T? value) {
    if (onChanged == null) {
      return null;
    }

    if (isRequired && value == null) {
      return requiredMessage;
    }

    return validator?.call(value);
  }

  @override
  Widget build(BuildContext context) {
    assert(
      initialValue == null || options.containsKey(initialValue),
      'The initial dropdown value must exist in the options.',
    );

    final fieldLabel = '$label (${isRequired ? 'required' : 'optional'})';

    return DropdownButtonFormField<T>(
      initialValue: initialValue,

      isExpanded: true,
      isDense: false,
      itemHeight: null,

      elevation: AppElevation.dropdown.toInt(),
      borderRadius: AppShapes.dropdownRadius,
      dropdownColor: context.appColors.surface,

      iconSize: AppSizes.defaultIcon,
      style: context.appText.bodyLarge,

      items: options.entries.map((entry) {
        return DropdownMenuItem<T>(
          value: entry.key,
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: AppSizes.minTouchTarget,
            ),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(entry.value),
            ),
          ),
        );
      }).toList(),

      onChanged: options.isEmpty ? null : onChanged,

      validator: _validate,
      autovalidateMode: autovalidateMode,

      decoration: InputDecoration(
        labelText: fieldLabel,
        hintText: hint,
        helperText: helperText,
        helperMaxLines: 3,
        errorMaxLines: 4,
      ),
    );
  }
}
