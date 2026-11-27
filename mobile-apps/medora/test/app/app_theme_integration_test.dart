import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/app/app.dart';
import 'package:medora/core/theme/app_colors.dart';

void main() {
  group('Medora application theme', () {
    testWidgets('follows the system appearance preference', (tester) async {
      final dispatcher = tester.binding.platformDispatcher;

      addTearDown(dispatcher.clearPlatformBrightnessTestValue);

      dispatcher.platformBrightnessTestValue = Brightness.light;

      await tester.pumpWidget(const ProviderScope(child: MedoraApp()));

      await tester.pumpAndSettle();

      var context = tester.element(find.byType(Scaffold));

      expect(Theme.of(context).brightness, Brightness.light);

      expect(
        Theme.of(context).scaffoldBackgroundColor,
        AppColors.lightBackground,
      );

      dispatcher.platformBrightnessTestValue = Brightness.dark;

      await tester.pumpAndSettle();

      context = tester.element(find.byType(Scaffold));

      expect(Theme.of(context).brightness, Brightness.dark);

      expect(
        Theme.of(context).scaffoldBackgroundColor,
        AppColors.darkBackground,
      );

      expect(find.text('Medora'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('respects reduced motion for theme transitions', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MediaQuery(
          data: MediaQueryData(size: Size(800, 600), disableAnimations: true),
          child: ProviderScope(child: MedoraApp()),
        ),
      );

      await tester.pumpAndSettle();

      final app = tester.widget<MaterialApp>(find.byType(MaterialApp));

      expect(app.themeAnimationDuration, Duration.zero);

      expect(tester.takeException(), isNull);
    });
  });
}
