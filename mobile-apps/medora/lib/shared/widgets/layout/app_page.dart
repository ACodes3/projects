import 'package:material_ui/material_ui.dart';

/// Provides a consistent foundation for standalone application pages.
///
/// Visual styling is inherited from the global application theme.
class AppPage extends StatelessWidget {
  const AppPage({super.key, required this.body});

  final Widget body;

  @override
  Widget build(BuildContext context) {
    return Scaffold(body: SafeArea(child: body));
  }
}
