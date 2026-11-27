import 'package:material_ui/material_ui.dart';

import 'app_semantic_colors.dart';
import 'app_shadows.dart';

/// Convenient access to the active Medora theme.
extension AppThemeContext on BuildContext {
  ThemeData get appTheme => Theme.of(this);

  ColorScheme get appColors => appTheme.colorScheme;

  TextTheme get appText => appTheme.textTheme;

  AppSemanticColors get appSemanticColors {
    final colors = appTheme.extension<AppSemanticColors>();

    if (colors == null) {
      throw StateError('Medora semantic colors are not registered.');
    }

    return colors;
  }

  AppShadows get appShadows {
    final shadows = appTheme.extension<AppShadows>();

    if (shadows == null) {
      throw StateError('Medora shadows are not registered.');
    }

    return shadows;
  }

  bool get isDarkMode {
    return appTheme.brightness == Brightness.dark;
  }
}
