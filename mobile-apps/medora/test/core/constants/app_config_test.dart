import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/constants/app_config.dart';

void main() {
  group('AppConfig', () {
    test('disables the application debug banner', () {
      expect(AppConfig.showDebugBanner, isFalse);
    });

    test('defines English as the default language', () {
      expect(AppConfig.defaultLanguageCode, 'en');
    });

    test('defines positive network timeouts', () {
      expect(AppConfig.networkTimeout.inMilliseconds, greaterThan(0));

      expect(AppConfig.connectionTimeout.inMilliseconds, greaterThan(0));
    });

    test('connection timeout does not exceed network timeout', () {
      expect(
        AppConfig.connectionTimeout.inMilliseconds,
        lessThanOrEqualTo(AppConfig.networkTimeout.inMilliseconds),
      );
    });
  });
}
