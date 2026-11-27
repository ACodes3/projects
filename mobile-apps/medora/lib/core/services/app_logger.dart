import 'package:flutter/foundation.dart';

import '../constants/app_constants.dart';

/// Approved application diagnostic events.
enum AppLogEvent { applicationStarted, frameworkError, unhandledError }

/// Privacy-conscious application logger.
///
/// Only predefined diagnostic events are accepted.
/// Raw exceptions, medical records, credentials and
/// other sensitive information must never be logged.
final class AppLogger {
  AppLogger({void Function(String)? sink}) : _sink = sink ?? _debugSink;

  final void Function(String) _sink;

  void log(AppLogEvent event) {
    _sink('[${AppConstants.appName}] ${event.name}');
  }

  static void _debugSink(String message) {
    if (kDebugMode) {
      debugPrint(message);
    }
  }
}
