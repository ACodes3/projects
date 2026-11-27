/// Application-wide build configuration.
abstract final class AppConfig {
  static const bool showDebugBanner = false;

  static const String defaultLanguageCode = 'en';

  static const Duration networkTimeout = Duration(seconds: 30);

  static const Duration connectionTimeout = Duration(seconds: 15);
}
