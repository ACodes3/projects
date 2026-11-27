import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/errors/app_error_handler.dart';
import 'package:medora/core/services/app_logger.dart';

void main() {
  group('AppErrorHandler', () {
    late List<String> messages;
    late AppErrorHandler handler;

    setUp(() {
      messages = <String>[];

      handler = AppErrorHandler(logger: AppLogger(sink: messages.add));
    });

    test('reports framework errors without sensitive data', () {
      handler.handleFlutterError(
        FlutterErrorDetails(
          exception: StateError('Synthetic sensitive test information'),
        ),
      );

      expect(messages, ['[Medora] frameworkError']);

      expect(
        messages.join(),
        isNot(contains('Synthetic sensitive test information')),
      );
    });

    test('reports and handles unhandled root-isolate errors', () {
      final handled = handler.handlePlatformError(
        StateError('Synthetic secret token'),
        StackTrace.current,
      );

      expect(handled, isTrue);

      expect(messages, ['[Medora] unhandledError']);

      expect(messages.join(), isNot(contains('Synthetic secret token')));
    });
  });
}
