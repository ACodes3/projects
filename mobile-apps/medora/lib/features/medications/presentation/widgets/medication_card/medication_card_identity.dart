import 'package:material_ui/material_ui.dart';

import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/icons/app_pill_icon.dart';

import '../../models/medication_card_data.dart';

/// Medication identity and independent options action.
class MedicationCardIdentity extends StatelessWidget {
  const MedicationCardIdentity({
    super.key,
    required this.data,
    required this.onOptionsTap,
  });

  final MedicationCardData data;
  final VoidCallback onOptionsTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final typography = context.appText;

    final ingredient = data.genericIngredient?.trim();

    final identityDetails = [data.strength, data.dosageForm]
        .whereType<String>()
        .map((value) => value.trim())
        .where((value) => value.isNotEmpty)
        .join(' · ');

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: AppSizes.avatarMd / 2,
          backgroundColor: colors.surface,

          child: ExcludeSemantics(
            child: IconTheme.merge(
              data: IconThemeData(
                color: colors.onSurface,
                size: AppSizes.iconMd,
              ),

              child: const AppPillIcon(),
            ),
          ),
        ),

        const SizedBox(width: AppSpacing.sm),

        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(data.name, style: typography.titleSmall),

              if (ingredient != null && ingredient.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xxs),

                Text(
                  ingredient,
                  style: typography.bodySmall?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
              ],

              if (identityDetails.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xxs),

                Text(
                  identityDetails,
                  style: typography.bodySmall?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
              ],
            ],
          ),
        ),

        const SizedBox(width: AppSpacing.sm),

        AppCircularIconButton(
          icon: Icons.more_vert,
          tooltip: 'Options for ${data.name}',
          onPressed: onOptionsTap,
        ),
      ],
    );
  }
}
