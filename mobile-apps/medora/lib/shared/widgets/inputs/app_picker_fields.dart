import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../buttons/app_button.dart';
import '../buttons/app_icon_button.dart';

/// Centralized Medora date selection field.
///
/// The calling widget owns the selected date.
class AppDateField extends StatelessWidget {
  const AppDateField({
    super.key,
    required this.label,
    required this.value,
    required this.firstDate,
    required this.lastDate,
    required this.onChanged,
    this.isRequired = false,
    this.errorText,
  }) : assert(label != '');

  final String label;
  final DateTime? value;

  final DateTime firstDate;
  final DateTime lastDate;

  final ValueChanged<DateTime?>? onChanged;

  final bool isRequired;
  final String? errorText;

  Future<void> _selectDate(BuildContext context) async {
    final first = DateUtils.dateOnly(firstDate);
    final last = DateUtils.dateOnly(lastDate);

    var initial = DateUtils.dateOnly(value ?? DateTime.now());

    if (initial.isBefore(first)) {
      initial = first;
    }

    if (initial.isAfter(last)) {
      initial = last;
    }

    final selected = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: first,
      lastDate: last,
      helpText: label,
      cancelText: 'Cancel',
      confirmText: 'Select',
    );

    if (!context.mounted || selected == null) {
      return;
    }

    onChanged?.call(DateUtils.dateOnly(selected));
  }

  @override
  Widget build(BuildContext context) {
    assert(
      !DateUtils.dateOnly(lastDate).isBefore(DateUtils.dateOnly(firstDate)),
      'The last date must not precede the first date.',
    );

    final selectedDate = value;

    final displayValue = selectedDate == null
        ? 'Select date'
        : MaterialLocalizations.of(context).formatMediumDate(selectedDate);

    return _AppPickerField(
      label: label,
      displayValue: displayValue,
      icon: Icons.calendar_today_outlined,
      isRequired: isRequired,
      errorText: errorText,
      onPressed: onChanged == null ? null : () => _selectDate(context),
      onClear: !isRequired && selectedDate != null && onChanged != null
          ? () => onChanged?.call(null)
          : null,
    );
  }
}

/// Centralized Medora time selection field.
///
/// The calling widget owns the selected time.
class AppTimeField extends StatelessWidget {
  const AppTimeField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.isRequired = false,
    this.errorText,
  }) : assert(label != '');

  final String label;
  final TimeOfDay? value;

  final ValueChanged<TimeOfDay?>? onChanged;

  final bool isRequired;
  final String? errorText;

  Future<void> _selectTime(BuildContext context) async {
    final selected = await showTimePicker(
      context: context,
      initialTime: value ?? TimeOfDay.now(),
      helpText: label,
      cancelText: 'Cancel',
      confirmText: 'Select',
    );

    if (!context.mounted || selected == null) {
      return;
    }

    onChanged?.call(selected);
  }

  @override
  Widget build(BuildContext context) {
    return _AppPickerField(
      label: label,
      displayValue: value?.format(context) ?? 'Select time',
      icon: Icons.access_time,
      isRequired: isRequired,
      errorText: errorText,
      onPressed: onChanged == null ? null : () => _selectTime(context),
      onClear: !isRequired && value != null && onChanged != null
          ? () => onChanged?.call(null)
          : null,
    );
  }
}

/// Shared presentation for date and time selection fields.
///
/// Reuses AppButton and AppIconButton rather than introducing
/// another independent button style.
class _AppPickerField extends StatelessWidget {
  const _AppPickerField({
    required this.label,
    required this.displayValue,
    required this.icon,
    required this.isRequired,
    required this.onPressed,
    required this.onClear,
    required this.errorText,
  });

  final String label;
  final String displayValue;
  final IconData icon;

  final bool isRequired;

  final VoidCallback? onPressed;
  final VoidCallback? onClear;

  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final fieldLabel = '$label (${isRequired ? 'required' : 'optional'})';

    final error = errorText;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: AppButton(
                label: '$fieldLabel\n$displayValue',
                icon: icon,
                variant: AppButtonVariant.outlined,
                fullWidth: true,
                onPressed: onPressed,
              ),
            ),

            if (onClear != null) ...[
              const SizedBox(width: AppSpacing.componentGap),
              AppIconButton(
                icon: Icons.close,
                tooltip: 'Clear $label',
                onPressed: onClear,
              ),
            ],
          ],
        ),

        if (error != null) ...[
          const SizedBox(height: AppSpacing.xs),

          Semantics(
            liveRegion: true,
            child: Text(
              error,
              style: context.appText.bodySmall?.copyWith(
                color: context.appColors.error,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
