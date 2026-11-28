import 'package:material_ui/material_ui.dart';

/// Shared foundation for Medora application pages.
///
/// Provides a themed Scaffold, safe-area protection
/// and optional standard page components.
///
/// Content layout and scrolling are handled separately
/// by AppContent when required.
class AppPage extends StatelessWidget {
  const AppPage({
    super.key,
    required this.body,
    this.appBar,
    this.floatingActionButton,
    this.resizeToAvoidBottomInset = true,
  });

  final Widget body;

  final PreferredSizeWidget? appBar;

  final Widget? floatingActionButton;

  final bool resizeToAvoidBottomInset;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: appBar,
      floatingActionButton: floatingActionButton,
      resizeToAvoidBottomInset: resizeToAvoidBottomInset,
      body: SafeArea(child: body),
    );
  }
}
