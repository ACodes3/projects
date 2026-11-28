import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme_extensions.dart';
import '../buttons/app_icon_button.dart';

/// Centralized Medora modal bottom sheet.
///
/// Supports typed results, scrollable content,
/// keyboard insets and accessible transitions.
abstract final class AppBottomSheet {
  static Future<T?> show<T>(
    BuildContext context, {
    required String title,
    required WidgetBuilder contentBuilder,
    bool dismissible = true,
  }) {
    assert(title.isNotEmpty);

    return showModalBottomSheet<T>(
      context: context,

      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,

      isDismissible: dismissible,
      enableDrag: dismissible,
      showDragHandle: dismissible,

      constraints: const BoxConstraints(maxWidth: AppSizes.maxContentWidth),

      sheetAnimationStyle: AnimationStyle(
        duration: AppMotion.durationFor(context, AppMotion.bottomSheetEnter),
        reverseDuration: AppMotion.durationFor(
          context,
          AppMotion.bottomSheetExit,
        ),
      ),

      builder: (sheetContext) {
        final keyboardInset = MediaQuery.viewInsetsOf(sheetContext).bottom;

        return SafeArea(
          top: false,
          child: Padding(
            padding: EdgeInsets.only(bottom: keyboardInset),
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,

              padding: const EdgeInsets.all(AppSpacing.bottomSheetPadding),

              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,

                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Semantics(
                          header: true,
                          child: Text(
                            title,
                            style: sheetContext.appText.titleLarge,
                          ),
                        ),
                      ),

                      const SizedBox(width: AppSpacing.componentGap),

                      AppIconButton(
                        icon: Icons.close,
                        tooltip: 'Close sheet',
                        onPressed: () {
                          Navigator.of(sheetContext).pop();
                        },
                      ),
                    ],
                  ),

                  const SizedBox(height: AppSpacing.headingContentGap),

                  contentBuilder(sheetContext),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
