import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/constants/app_config.dart';
import '../core/constants/app_constants.dart';
import 'router/app_router.dart';

class MedoraApp extends ConsumerWidget {
  const MedoraApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: AppConfig.showDebugBanner,
      routerConfig: router,
    );
  }
}
