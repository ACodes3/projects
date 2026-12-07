import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_icon_button.dart';

/// Compact, outlined medication search field.
class MedicationsSearch extends StatelessWidget {
  const MedicationsSearch({
    super.key,
    required this.controller,
    required this.onChanged,
  });

  final TextEditingController controller;
  final ValueChanged<String> onChanged;

  void _clearSearch() {
    controller.clear();
    onChanged('');
  }

  @override
  Widget build(BuildContext context) {
    final theme = context.appTheme;
    final colors = context.appColors;
    final typography = context.appText;

    return Theme(
      data: theme.copyWith(
        inputDecorationTheme: theme.inputDecorationTheme.copyWith(
          constraints: const BoxConstraints(),
          filled: false,
        ),
      ),

      child: ValueListenableBuilder<TextEditingValue>(
        valueListenable: controller,

        builder: (context, value, child) {
          return SearchBar(
            controller: controller,
            hintText: 'Search medications',
            textInputAction: TextInputAction.search,
            onChanged: onChanged,

            constraints: const BoxConstraints(
              minHeight: AppSizes.minTouchTarget,
            ),

            elevation: const WidgetStatePropertyAll(0.0),

            shadowColor: const WidgetStatePropertyAll(Colors.transparent),

            surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),

            backgroundColor: WidgetStatePropertyAll(colors.surface),

            shape: const WidgetStatePropertyAll(AppShapes.stadium),

            side: WidgetStateProperty.resolveWith((states) {
              final focused = states.contains(WidgetState.focused);

              return BorderSide(
                color: focused ? colors.primary : colors.outlineVariant,
                width: AppSizes.borderWidth,
              );
            }),

            padding: const WidgetStatePropertyAll(
              EdgeInsets.symmetric(horizontal: AppSpacing.md),
            ),

            textStyle: WidgetStatePropertyAll(
              typography.bodyMedium?.copyWith(color: colors.onSurface),
            ),

            hintStyle: WidgetStatePropertyAll(
              typography.bodyMedium?.copyWith(color: colors.onSurfaceVariant),
            ),

            leading: ExcludeSemantics(
              child: Icon(
                Icons.search,
                size: AppSizes.iconMd,
                color: colors.onSurfaceVariant,
              ),
            ),

            trailing: [
              if (value.text.isNotEmpty)
                AppIconButton(
                  icon: Icons.close,
                  tooltip: 'Clear search',
                  onPressed: _clearSearch,
                ),
            ],
          );
        },
      ),
    );
  }
}
