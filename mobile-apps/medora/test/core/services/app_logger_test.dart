import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/services/app_logger.dart';

void main() {
  group('AppLogger', () {
    test('logs an approved diagnostic event', () {
      final messages = <String>[];

      final logger = AppLogger(sink: messages.add);

      logger.log(AppLogEvent.applicationStarted);

      expect(messages, ['[Medora] applicationStarted']);
    });

    test('preserves the order of diagnostic events', () {
      final messages = <String>[];

      final logger = AppLogger(sink: messages.add);

      logger.log(AppLogEvent.applicationStarted);
      logger.log(AppLogEvent.frameworkError);
      logger.log(AppLogEvent.unhandledError);

      expect(messages, [
        '[Medora] applicationStarted',
        '[Medora] frameworkError',
        '[Medora] unhandledError',
      ]);
    });
  });
}
