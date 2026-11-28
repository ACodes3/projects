/// Centralized Medora route paths and route names.
///
/// Route paths must not be duplicated throughout
/// individual feature screens.
abstract final class AppRoutes {
  // Primary route paths.
  static const String home = '/';
  static const String medications = '/medications';
  static const String schedule = '/schedule';
  static const String records = '/records';
  static const String profile = '/profile';

  // Primary route names.
  static const String homeName = 'home';
  static const String medicationsName = 'medications';
  static const String scheduleName = 'schedule';
  static const String recordsName = 'records';
  static const String profileName = 'profile';
}
