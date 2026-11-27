/// Standardized application error categories.
enum AppErrorCode {
  unexpected,
  validation,
  notFound,
  storage,
  database,
  network,
  authentication,
  authorization,
  permissionDenied,
  encryption,
  backup,
  restore,
  notification,
  unavailable,
}

/// Represents a classified application error without
/// exposing sensitive underlying information.
final class AppException implements Exception {
  const AppException(this.code);

  final AppErrorCode code;

  @override
  String toString() {
    return 'AppException(${code.name})';
  }
}
