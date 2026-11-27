import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';

void main() {
  group('AppThemeContext', () {
    testWidgets('provides access to the active light theme', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          themeMode: ThemeMode.light,
          home: Builder(
            builder: (context) {
              expect(context.isDarkMode, isFalse);

              expect(context.appColors, AppTheme.light.colorScheme);

              expect(
                context.appText.bodyLarge?.fontSize,
                AppTheme.light.textTheme.bodyLarge?.fontSize,
              );

              expect(context.appSemanticColors.success, isNotNull);

              expect(context.appShadows.card, isNotEmpty);

              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('provides access to the active dark theme', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: ThemeMode.dark,
          home: Builder(
            builder: (context) {
              expect(context.isDarkMode, isTrue);

              expect(context.appColors, AppTheme.dark.colorScheme);

              expect(context.appShadows.floating, isNotEmpty);

              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(tester.takeException(), isNull);
    });
  });
}
