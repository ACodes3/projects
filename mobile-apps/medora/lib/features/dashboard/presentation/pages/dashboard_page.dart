import 'package:material_ui/material_ui.dart';

import '../../../../core/constants/app_constants.dart';

/// Main dashboard page.
///
/// Dashboard functionality and styling will be introduced
/// during their respective development phases.
class DashboardPage extends StatelessWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(body: Center(child: Text(AppConstants.appName)));
  }
}
