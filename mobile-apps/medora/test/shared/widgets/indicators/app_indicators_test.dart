import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_shapes.dart';
import 'package:medora/core/theme/app_sizes.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_motion.dart';
import 'package:medora/shared/widgets/indicators/app_loading_indicator.dart';
import 'package:medora/shared/widgets/indicators/app_progress_indicators.dart';
import 'package:medora/shared/widgets/indicators/app_skeleton.dart';

void main() {
  Future<void> pumpIndicator(
    WidgetTester tester,
    Widget child, {
    ThemeMode themeMode = ThemeMode.light,
    bool reducedMotion = false,
    double textScale = 1,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context).copyWith(
              disableAnimations: reducedMotion,
              textScaler: TextScaler.linear(textScale),
            ),
            child: child!,
          );
        },
        home: Scaffold(
          body: Center(
            child: SizedBox(width: 280, child: Align(child: child)),
          ),
        ),
      ),
    );

    await tester.pump();
    await tester.pump(AppMotion.themeTransition);
    await tester.pump();
  }

  group('AppLoadingIndicator', () {
    testWidgets('renders indeterminate loading at all sizes', (tester) async {
      const expectedSizes = {
        AppLoadingSize.small: AppSizes.loadingIndicatorSm,
        AppLoadingSize.medium: AppSizes.loadingIndicatorMd,
        AppLoadingSize.large: AppSizes.loadingIndicatorLg,
      };

      for (final entry in expectedSizes.entries) {
        await pumpIndicator(
          tester,
          AppLoadingIndicator(label: 'Loading medications…', size: entry.key),
        );

        final finder = find.byType(CircularProgressIndicator);

        final indicator = tester.widget<CircularProgressIndicator>(finder);

        expect(indicator.value, isNull);

        expect(tester.getSize(finder), Size.square(entry.value));

        expect(find.text('Loading medications…'), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('uses static feedback for reduced motion', (tester) async {
      await pumpIndicator(
        tester,
        const AppLoadingIndicator(label: 'Loading records…', showLabel: false),
        reducedMotion: true,
        themeMode: ThemeMode.dark,
      );

      expect(find.byType(CircularProgressIndicator), findsNothing);

      expect(find.byIcon(Icons.hourglass_empty), findsOneWidget);

      expect(find.text('Loading records…'), findsNothing);

      final semanticsFinder = find.descendant(
        of: find.byType(AppLoadingIndicator),
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is Semantics &&
              widget.properties.label == 'Loading records…',
        ),
      );

      expect(semanticsFinder, findsOneWidget);

      expect(tester.takeException(), isNull);
    });
  });

  group('AppLinearProgress', () {
    testWidgets('renders normalized progress values', (tester) async {
      for (final value in [0.0, 0.25, 0.50, 0.75, 1.0]) {
        await pumpIndicator(
          tester,
          AppLinearProgress(value: value, label: 'Backup progress'),
        );

        final indicator = tester.widget<LinearProgressIndicator>(
          find.byType(LinearProgressIndicator),
        );

        expect(indicator.value, value);

        expect(find.text('${(value * 100).round()}%'), findsOneWidget);

        expect(find.text('Backup progress'), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('does not report premature completion', (tester) async {
      await pumpIndicator(
        tester,
        const AppLinearProgress(value: 0.999, label: 'Importing records'),
      );

      expect(find.text('99%'), findsOneWidget);
      expect(find.text('100%'), findsNothing);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses theme colors and global progress height', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpIndicator(
          tester,
          const AppLinearProgress(
            value: 0.75,
            label: 'Treatment progress',
            showPercentage: false,
          ),
          themeMode: mode,
          textScale: 2,
        );

        final indicator = tester.widget<LinearProgressIndicator>(
          find.byType(LinearProgressIndicator),
        );

        expect(indicator.color, theme.colorScheme.primary);

        expect(
          indicator.backgroundColor,
          theme.colorScheme.surfaceContainerHighest,
        );

        expect(indicator.minHeight, AppSizes.progressBarHeight);

        expect(find.text('75%'), findsNothing);

        expect(tester.takeException(), isNull);
      }
    });
  });

  group('AppCircularProgress', () {
    testWidgets('renders a determinate statistical gauge', (tester) async {
      await pumpIndicator(
        tester,
        const AppCircularProgress(
          value: 0.75,
          label: 'Recorded doses',
          size: 120,
        ),
      );

      expect(find.text('75%'), findsOneWidget);
      expect(find.text('Recorded doses'), findsOneWidget);

      final finder = find.byType(CircularProgressIndicator);

      final indicator = tester.widget<CircularProgressIndicator>(finder);

      expect(indicator.value, 0.75);

      expect(indicator.strokeWidth, AppSizes.progressBarHeight);

      expect(tester.getSize(finder), const Size.square(120));

      expect(tester.takeException(), isNull);
    });

    testWidgets('supports enlarged text in both themes', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        await pumpIndicator(
          tester,
          const AppCircularProgress(
            value: 1,
            label: 'Treatment progress',
            size: 120,
          ),
          themeMode: mode,
          textScale: 2,
        );

        await tester.pumpAndSettle();

        expect(find.text('100%'), findsOneWidget);

        expect(find.text('Treatment progress'), findsOneWidget);

        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('provides accessible progress descriptions', (tester) async {
      await pumpIndicator(
        tester,
        const AppCircularProgress(
          value: 0.5,
          label: 'Treatment progress',
          size: 120,
          showPercentage: false,
          announceChanges: true,
        ),
      );

      expect(find.text('50%'), findsNothing);

      final semanticsFinder = find.descendant(
        of: find.byType(AppCircularProgress),
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is Semantics &&
              widget.properties.label == 'Treatment progress' &&
              widget.properties.value == '50%' &&
              widget.properties.liveRegion == true,
        ),
      );

      expect(semanticsFinder, findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('AppSkeleton', () {
    testWidgets('renders the requested dimensions and shape', (tester) async {
      await pumpIndicator(tester, const AppSkeleton(width: 160, height: 24));

      expect(tester.getSize(find.byType(AppSkeleton)), const Size(160, 24));

      final decorationFinder = find.descendant(
        of: find.byType(AppSkeleton),
        matching: find.byType(DecoratedBox),
      );

      final decoratedBox = tester.widget<DecoratedBox>(decorationFinder);

      final decoration = decoratedBox.decoration as BoxDecoration;

      expect(decoration.borderRadius, AppShapes.radiusMd);

      expect(tester.takeException(), isNull);
    });

    testWidgets('uses theme-aware static placeholders', (tester) async {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        final theme = mode == ThemeMode.dark ? AppTheme.dark : AppTheme.light;

        await pumpIndicator(
          tester,
          const AppSkeleton(height: 16),
          themeMode: mode,
          reducedMotion: true,
        );

        await tester.pumpAndSettle();

        final decorationFinder = find.descendant(
          of: find.byType(AppSkeleton),
          matching: find.byType(DecoratedBox),
        );

        final decoratedBox = tester.widget<DecoratedBox>(decorationFinder);

        final decoration = decoratedBox.decoration as BoxDecoration;

        expect(decoration.color, theme.colorScheme.surfaceContainerHighest);

        expect(
          find.descendant(
            of: find.byType(AppSkeleton),
            matching: find.byType(ExcludeSemantics),
          ),
          findsOneWidget,
        );

        expect(tester.takeException(), isNull);
      }
    });
  });
}
