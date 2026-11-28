import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_spacing.dart';

/// Centralized Medora checkbox with a descriptive label.
class AppCheckbox extends StatelessWidget {
  const AppCheckbox({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.description,
  }) : assert(label != '');

  final String label;
  final String? description;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    return CheckboxListTile(
      value: value,
      onChanged: onChanged == null
          ? null
          : (selected) {
              if (selected != null) {
                onChanged?.call(selected);
              }
            },
      title: Text(label),
      subtitle: description == null ? null : Text(description!),
      controlAffinity: ListTileControlAffinity.leading,
      contentPadding: EdgeInsets.zero,
    );
  }
}

/// Centralized Medora switch for binary preferences.
class AppSwitch extends StatelessWidget {
  const AppSwitch({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.description,
  }) : assert(label != '');

  final String label;
  final String? description;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    return SwitchListTile(
      value: value,
      onChanged: onChanged,
      title: Text(label),
      subtitle: description == null ? null : Text(description!),
      contentPadding: EdgeInsets.zero,
    );
  }
}

/// Centralized Medora single-selection radio group.
class AppRadioGroup<T extends Object> extends StatelessWidget {
  const AppRadioGroup({
    super.key,
    required this.label,
    required this.options,
    required this.value,
    required this.onChanged,
  }) : assert(label != '');

  final String label;
  final Map<T, String> options;
  final T? value;
  final ValueChanged<T>? onChanged;

  @override
  Widget build(BuildContext context) {
    assert(
      value == null || options.containsKey(value),
      'The selected radio value must exist in the options.',
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(label, style: Theme.of(context).textTheme.titleSmall),
        ),

        const SizedBox(height: AppSpacing.componentGap),

        RadioGroup<T>(
          groupValue: value,
          onChanged: (selected) {
            if (selected != null) {
              onChanged?.call(selected);
            }
          },
          child: Column(
            children: options.entries.map((entry) {
              return RadioListTile<T>(
                value: entry.key,
                title: Text(entry.value),
                enabled: onChanged != null,
                controlAffinity: ListTileControlAffinity.leading,
                contentPadding: EdgeInsets.zero,
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}
