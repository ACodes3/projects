import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/constants/app_config.dart';
import '../core/constants/app_constants.dart';
import '../core/theme/app_motion.dart';
import '../core/theme/app_theme.dart';
import '../core/theme/app_theme_controller.dart';
import 'router/app_router.dart';

class MedoraApp extends ConsumerWidget {
  const MedoraApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    final themeMode = ref.watch(appThemeModeProvider);

    return MaterialApp.router(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: AppConfig.showDebugBanner,

      // Global application themes.
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      themeMode: themeMode,

      // Accessibility-aware theme animation.
      themeAnimationDuration: AppMotion.durationFor(
        context,
        AppMotion.themeTransition,
      ),
      themeAnimationCurve: AppMotion.standard,

      // Centralized application routing.
      routerConfig: router,
    );
  }
}
