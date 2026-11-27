import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

/// Provides the currently selected application appearance.
final appThemeModeProvider = NotifierProvider<AppThemeController, ThemeMode>(
  AppThemeController.new,
);

/// Controls Medora's global appearance preference.
///
/// The application follows the operating system by default.
/// The selected preference is currently stored in memory.
final class AppThemeController extends Notifier<ThemeMode> {
  @override
  ThemeMode build() {
    return ThemeMode.system;
  }

  /// Updates the application's appearance preference.
  void setThemeMode(ThemeMode mode) {
    if (state == mode) {
      return;
    }

    state = mode;
  }

  /// Forces the application to use its light theme.
  void useLightMode() {
    setThemeMode(ThemeMode.light);
  }

  /// Forces the application to use its dark theme.
  void useDarkMode() {
    setThemeMode(ThemeMode.dark);
  }

  /// Makes the application follow the operating system.
  void useSystemMode() {
    setThemeMode(ThemeMode.system);
  }
}
