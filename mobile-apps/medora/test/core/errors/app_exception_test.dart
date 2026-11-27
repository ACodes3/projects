import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/errors/app_exception.dart';

void main() {
  group('AppException', () {
    test('preserves the assigned error code', () {
      const exception = AppException(AppErrorCode.database);

      expect(exception.code, AppErrorCode.database);
      expect(exception, isA<Exception>());
    });

    test('returns a standardized error representation', () {
      const exception = AppException(AppErrorCode.encryption);

      expect(exception.toString(), 'AppException(encryption)');
    });
  });
}
