import 'package:material_ui/material_ui.dart';

import '../core/constants/app_config.dart';
import '../core/constants/app_constants.dart';

class MedoraApp extends StatelessWidget {
  const MedoraApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: AppConfig.showDebugBanner,
      home: Scaffold(body: Center(child: Text(AppConstants.appName))),
    );
  }
}
