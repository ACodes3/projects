import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_spacing.dart';
import 'app_content.dart';
import 'app_page.dart';
import 'app_page_header.dart';

/// Shared layout for Medora's primary destinations.
class AppDestinationPage extends StatelessWidget {
  const AppDestinationPage({
    super.key,
    required this.header,
    required this.child,
    this.headerGap = AppSpacing.sectionGap,
  });

  final AppPageHeader header;
  final Widget child;
  final double headerGap;

  @override
  Widget build(BuildContext context) {
    return AppPage(
      body: AppContent(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            header,
            SizedBox(height: headerGap),
            child,
          ],
        ),
      ),
    );
  }
}
