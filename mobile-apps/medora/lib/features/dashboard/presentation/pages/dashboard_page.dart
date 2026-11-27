import 'package:material_ui/material_ui.dart';
import 'package:medora/core/constants/app_constants.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

/// Main dashboard page.
///
/// Dashboard functionality and styling will be introduced
/// during their respective development phases.
class DashboardPage extends StatelessWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AppPage(body: Center(child: Text(AppConstants.appName)));
  }
}
