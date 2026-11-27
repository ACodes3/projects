import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/constants/app_constants.dart';

void main() {
  group('AppConstants', () {
    test('defines the correct application identity', () {
      expect(AppConstants.appName, 'Medora');

      expect(AppConstants.appSubtitle, 'Intelligent Medication Manager');
    });

    test('defines the Android package identifier', () {
      expect(AppConstants.androidPackageName, 'com.medora.medora');
    });

    test('defines non-empty application metadata', () {
      expect(AppConstants.appDescription.trim(), isNotEmpty);
      expect(AppConstants.appTagline.trim(), isNotEmpty);
    });
  });
}
