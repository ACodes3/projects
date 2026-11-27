import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/errors/app_error_handler.dart';
import '../core/services/app_logger.dart';
import 'app.dart';

/// Initializes the application environment and launches Medora.
///
/// Application-wide initialization services will be
/// introduced here during their respective development phases.
void bootstrap({bool installErrorHandlers = true}) {
  WidgetsFlutterBinding.ensureInitialized();

  final logger = AppLogger();

  if (installErrorHandlers) {
    AppErrorHandler(logger: logger).install();
  }

  runApp(const ProviderScope(child: MedoraApp()));

  logger.log(AppLogEvent.applicationStarted);
}
