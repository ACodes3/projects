import 'package:flutter/foundation.dart';

import '../services/app_logger.dart';

/// Handles otherwise unhandled application errors.
final class AppErrorHandler {
  const AppErrorHandler({required this._logger});

  final AppLogger _logger;

  /// Registers the global application error handlers.
  void install() {
    FlutterError.onError = handleFlutterError;

    PlatformDispatcher.instance.onError = handlePlatformError;
  }

  /// Handles errors reported by the Flutter framework.
  void handleFlutterError(FlutterErrorDetails details) {
    _logger.log(AppLogEvent.frameworkError);
  }

  /// Handles otherwise unhandled root-isolate errors.
  bool handlePlatformError(Object error, StackTrace stackTrace) {
    _logger.log(AppLogEvent.unhandledError);

    return true;
  }
}
