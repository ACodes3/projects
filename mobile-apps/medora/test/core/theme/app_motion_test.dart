import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:medora/core/theme/app_motion.dart';

void main() {
  group('AppMotion', () {
    test('defines an ascending animation duration scale', () {
      const durations = [
        AppMotion.instant,
        AppMotion.fast,
        AppMotion.normal,
        AppMotion.medium,
        AppMotion.slow,
        AppMotion.extended,
      ];

      expect(durations.first, Duration.zero);

      for (var index = 1; index < durations.length; index++) {
        expect(
          durations[index].inMilliseconds,
          greaterThan(durations[index - 1].inMilliseconds),
        );
      }
    });

    test('preserves the intended component animation timings', () {
      expect(AppMotion.buttonFeedback, AppMotion.fast);

      expect(AppMotion.switchTransition, AppMotion.normal);

      expect(AppMotion.cardExpansion, AppMotion.medium);

      expect(AppMotion.pageTransition, AppMotion.medium);

      expect(AppMotion.themeTransition, AppMotion.medium);

      expect(
        AppMotion.bottomSheetEnter.inMilliseconds,
        greaterThan(AppMotion.bottomSheetExit.inMilliseconds),
      );

      expect(
        AppMotion.dialogEnter.inMilliseconds,
        greaterThan(AppMotion.dialogExit.inMilliseconds),
      );
    });

    test('animation curves preserve valid transition endpoints', () {
      const curves = [
        AppMotion.linear,
        AppMotion.standard,
        AppMotion.enter,
        AppMotion.exit,
        AppMotion.emphasized,
      ];

      for (final curve in curves) {
        expect(curve.transform(0), closeTo(0, 0.000001));
        expect(curve.transform(1), closeTo(1, 0.000001));

        expect(curve.transform(0.5), inInclusiveRange(0.0, 1.0));
      }
    });

    testWidgets('preserves duration when reduced motion is disabled', (
      tester,
    ) async {
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: false),
          child: Builder(
            builder: (context) {
              expect(AppMotion.prefersReducedMotion(context), isFalse);

              expect(
                AppMotion.durationFor(context, AppMotion.cardExpansion),
                AppMotion.cardExpansion,
              );

              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('removes nonessential motion when requested', (tester) async {
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: Builder(
            builder: (context) {
              expect(AppMotion.prefersReducedMotion(context), isTrue);

              expect(
                AppMotion.durationFor(context, AppMotion.pageTransition),
                Duration.zero,
              );

              expect(
                AppMotion.durationFor(context, AppMotion.themeTransition),
                Duration.zero,
              );

              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(tester.takeException(), isNull);
    });

    testWidgets('handles missing MediaQuery without throwing', (tester) async {
      await tester.pumpWidget(
        Builder(
          builder: (context) {
            expect(AppMotion.prefersReducedMotion(context), isFalse);

            expect(
              AppMotion.durationFor(context, AppMotion.normal),
              AppMotion.normal,
            );

            return const SizedBox.shrink();
          },
        ),
      );

      expect(tester.takeException(), isNull);
    });
  });
}
