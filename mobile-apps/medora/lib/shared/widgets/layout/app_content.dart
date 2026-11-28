import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';

/// Responsive content container for Medora pages.
///
/// Provides centralized page spacing, optional scrolling
/// and a maximum content width for larger displays.
///
/// Does not create its own Scaffold or SafeArea.
class AppContent extends StatelessWidget {
  const AppContent({
    super.key,
    required this.child,
    this.scrollable = true,
    this.padding,
    this.maxWidth = AppSizes.maxContentWidth,
  }) : assert(maxWidth > 0);

  final Widget child;

  final bool scrollable;

  final EdgeInsetsGeometry? padding;

  final double maxWidth;

  /// Resolves horizontal page spacing based on
  /// the available layout width.
  static double horizontalPaddingFor(double width) {
    if (width < AppSizes.compactBreakpoint) {
      return AppSpacing.compactPageHorizontal;
    }

    if (width < AppSizes.mediumBreakpoint) {
      return AppSpacing.pageHorizontal;
    }

    return AppSpacing.expandedPageHorizontal;
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final horizontalPadding = horizontalPaddingFor(constraints.maxWidth);

        final resolvedPadding =
            padding ??
            EdgeInsets.symmetric(
              horizontal: horizontalPadding,
              vertical: AppSpacing.pageVertical,
            );

        final content = Padding(
          padding: resolvedPadding,
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: maxWidth),
              child: SizedBox(width: double.infinity, child: child),
            ),
          ),
        );

        if (!scrollable) {
          return content;
        }

        return SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          child: content,
        );
      },
    );
  }
}
