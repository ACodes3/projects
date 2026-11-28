import 'package:material_ui/material_ui.dart';

import '../buttons/app_icon_button.dart';

/// Centralized Medora text input.
///
/// Supports form validation, required and optional labels,
/// helper messages, multiline content and password visibility.
///
/// Visual configuration is inherited from AppTheme.
class AppTextField extends StatefulWidget {
  const AppTextField({
    super.key,
    required this.label,
    this.controller,
    this.focusNode,
    this.initialValue,
    this.hint,
    this.helperText,
    this.prefixIcon,
    this.isRequired = false,
    this.requiredMessage = 'This field is required.',
    this.isPassword = false,
    this.enabled = true,
    this.readOnly = false,
    this.keyboardType,
    this.textInputAction,
    this.maxLines = 1,
    this.validator,
    this.onChanged,
    this.onSubmitted,
    this.autovalidateMode = AutovalidateMode.disabled,
  }) : assert(label != ''),
       assert(controller == null || initialValue == null),
       assert(maxLines > 0),
       assert(!isPassword || maxLines == 1);

  final String label;

  final TextEditingController? controller;

  final FocusNode? focusNode;

  final String? initialValue;

  final String? hint;

  final String? helperText;

  final IconData? prefixIcon;

  final bool isRequired;

  final String requiredMessage;

  final bool isPassword;

  final bool enabled;

  final bool readOnly;

  final TextInputType? keyboardType;

  final TextInputAction? textInputAction;

  final int maxLines;

  final FormFieldValidator<String>? validator;

  final ValueChanged<String>? onChanged;

  final ValueChanged<String>? onSubmitted;

  final AutovalidateMode autovalidateMode;

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  bool _passwordVisible = false;

  @override
  void didUpdateWidget(covariant AppTextField oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (oldWidget.isPassword != widget.isPassword) {
      _passwordVisible = false;
    }
  }

  String? _validate(String? value) {
    if (widget.isRequired && (value == null || value.trim().isEmpty)) {
      return widget.requiredMessage;
    }

    return widget.validator?.call(value);
  }

  void _togglePasswordVisibility() {
    setState(() {
      _passwordVisible = !_passwordVisible;
    });
  }

  @override
  Widget build(BuildContext context) {
    final fieldLabel = widget.isRequired
        ? '${widget.label} (required)'
        : '${widget.label} (optional)';

    return TextFormField(
      controller: widget.controller,
      focusNode: widget.focusNode,
      initialValue: widget.initialValue,

      enabled: widget.enabled,
      readOnly: widget.readOnly,

      obscureText: widget.isPassword && !_passwordVisible,

      autocorrect: !widget.isPassword,
      enableSuggestions: !widget.isPassword,

      keyboardType: widget.isPassword
          ? TextInputType.visiblePassword
          : widget.keyboardType,

      textInputAction: widget.textInputAction,
      maxLines: widget.maxLines,

      validator: _validate,
      autovalidateMode: widget.autovalidateMode,

      onChanged: widget.onChanged,
      onFieldSubmitted: widget.onSubmitted,

      decoration: InputDecoration(
        labelText: fieldLabel,
        hintText: widget.hint,
        helperText: widget.helperText,
        helperMaxLines: 3,
        errorMaxLines: 4,

        prefixIcon: widget.prefixIcon == null ? null : Icon(widget.prefixIcon),

        suffixIcon: widget.isPassword
            ? AppIconButton(
                icon: _passwordVisible
                    ? Icons.visibility_off_outlined
                    : Icons.visibility_outlined,
                tooltip: _passwordVisible ? 'Hide password' : 'Show password',
                onPressed: widget.enabled ? _togglePasswordVisibility : null,
              )
            : null,
      ),
    );
  }
}
