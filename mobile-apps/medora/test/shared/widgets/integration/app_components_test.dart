import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:medora/core/theme/app_spacing.dart';
import 'package:medora/core/theme/app_theme.dart';
import 'package:medora/core/theme/app_theme_extensions.dart';
import 'package:medora/shared/widgets/buttons/app_button.dart';
import 'package:medora/shared/widgets/cards/app_card.dart';
import 'package:medora/shared/widgets/cards/app_surface.dart';
import 'package:medora/shared/widgets/chips/app_chips.dart';
import 'package:medora/shared/widgets/chips/app_status_badge.dart';
import 'package:medora/shared/widgets/dialogs/app_confirmation_dialog.dart';
import 'package:medora/shared/widgets/feedback/app_feedback_banner.dart';
import 'package:medora/shared/widgets/feedback/app_snackbar.dart';
import 'package:medora/shared/widgets/indicators/app_progress_indicators.dart';
import 'package:medora/shared/widgets/inputs/app_text_field.dart';
import 'package:medora/shared/widgets/layout/app_content.dart';
import 'package:medora/shared/widgets/layout/app_page.dart';

void main() {
  Future<void> pumpComponents(
    WidgetTester tester, {
    ThemeMode themeMode = ThemeMode.light,
    double textScale = 1,
    Size screenSize = const Size(400, 800),
  }) async {
    await tester.binding.setSurfaceSize(screenSize);

    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        themeAnimationDuration: Duration.zero,

        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          );
        },

        home: const _ComponentAcceptancePage(),
      ),
    );

    await tester.pumpAndSettle();
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();

    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('Medora reusable component integration', () {
    for (final mode in [ThemeMode.light, ThemeMode.dark]) {
      testWidgets('renders combined components in ${mode.name} mode '
          'with enlarged text', (tester) async {
        await pumpComponents(
          tester,
          themeMode: mode,
          textScale: 2,
          screenSize: const Size(320, 640),
        );

        final context = tester.element(find.byType(_ComponentAcceptancePage));

        final expectedBrightness = mode == ThemeMode.dark
            ? Brightness.dark
            : Brightness.light;

        expect(Theme.of(context).brightness, expectedBrightness);

        expect(MediaQuery.textScalerOf(context).scale(16), 32);

        expect(find.byType(AppPage), findsOneWidget);
        expect(find.byType(AppContent), findsOneWidget);
        expect(find.byType(AppTextField), findsOneWidget);
        expect(find.byType(AppFilterChip), findsOneWidget);
        expect(find.byType(AppCategoryChip), findsOneWidget);
        expect(find.byType(AppLinearProgress), findsOneWidget);
        expect(find.byType(AppFeedbackBanner), findsOneWidget);
        expect(find.byType(AppStatusBadge), findsOneWidget);

        expect(find.text('Medication details'), findsOneWidget);

        expect(find.text('75%'), findsOneWidget);

        await tester.ensureVisible(find.byType(AppFeedbackBanner));

        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('validates input and requires confirmation before saving', (
      tester,
    ) async {
      await pumpComponents(tester);

      final reviewButton = find.text('Review');

      // Empty required input must prevent confirmation.
      await tapVisible(tester, reviewButton);

      expect(find.text('This field is required.'), findsOneWidget);

      expect(find.byType(AlertDialog), findsNothing);

      expect(find.text('Example record saved.'), findsNothing);

      // Enter a valid example value.
      final field = find.byType(TextFormField);

      await tester.ensureVisible(field);

      await tester.enterText(field, 'Example medication');

      await tester.pumpAndSettle();

      // Canceling the confirmation must not save anything.
      await tapVisible(tester, reviewButton);

      expect(find.byType(AlertDialog), findsOneWidget);

      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsNothing);

      expect(find.text('Example record saved.'), findsNothing);

      // Only explicit confirmation produces success feedback.
      await tapVisible(tester, reviewButton);

      await tester.tap(find.text('Confirm'));
      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsNothing);

      expect(find.byType(SnackBar), findsOneWidget);

      expect(find.text('Example record saved.'), findsOneWidget);

      expect(tester.takeException(), isNull);

      // Dispose the snackbar and its timer.
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('supports controlled filtering and banner dismissal', (
      tester,
    ) async {
      await pumpComponents(tester);

      FilterChip activeFilter() {
        return tester.widget<FilterChip>(find.byType(FilterChip));
      }

      expect(activeFilter().selected, isFalse);

      await tapVisible(tester, find.text('Active'));

      expect(activeFilter().selected, isTrue);

      await tapVisible(tester, find.text('Active'));

      expect(activeFilter().selected, isFalse);

      expect(find.byType(AppFeedbackBanner), findsOneWidget);

      await tapVisible(tester, find.byTooltip('Dismiss message'));

      expect(find.byType(AppFeedbackBanner), findsNothing);

      expect(tester.takeException(), isNull);
    });
  });
}

/// Test-only page that verifies reusable Medora components
/// working together in a realistic layout.
///
/// This page is not part of the production application.
class _ComponentAcceptancePage extends StatefulWidget {
  const _ComponentAcceptancePage();

  @override
  State<_ComponentAcceptancePage> createState() =>
      _ComponentAcceptancePageState();
}

class _ComponentAcceptancePageState extends State<_ComponentAcceptancePage> {
  final _formKey = GlobalKey<FormState>();

  bool _active = false;
  bool _bannerVisible = true;

  Future<void> _review() async {
    FocusScope.of(context).unfocus();

    if (!_formKey.currentState!.validate()) {
      return;
    }

    final confirmed = await AppConfirmationDialog.show(
      context,
      title: 'Save example?',
      message: 'Confirm the example operation.',
      confirmLabel: 'Confirm',
    );

    if (!mounted || !confirmed) {
      return;
    }

    AppSnackbar.show(
      context,
      message: 'Example record saved.',
      icon: Icons.check_circle_outline,
    );
  }

  @override
  Widget build(BuildContext context) {
    return AppPage(
      body: AppContent(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Component acceptance', style: context.appText.headlineMedium),

            const SizedBox(height: AppSpacing.sectionGap),

            AppCard(
              variant: AppSurfaceVariant.outlined,
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Medication details',
                      style: context.appText.titleMedium,
                    ),

                    const SizedBox(height: AppSpacing.formFieldGap),

                    const AppTextField(label: 'Name', isRequired: true),

                    const SizedBox(height: AppSpacing.formFieldGap),

                    Wrap(
                      spacing: AppSpacing.componentGap,
                      runSpacing: AppSpacing.componentGap,
                      children: [
                        AppFilterChip(
                          label: 'Active',
                          selected: _active,
                          onSelected: (value) {
                            setState(() {
                              _active = value;
                            });
                          },
                        ),

                        const AppCategoryChip(label: 'Tablet'),
                      ],
                    ),

                    const SizedBox(height: AppSpacing.sectionGap),

                    const AppLinearProgress(value: 0.75, label: 'Progress'),

                    const SizedBox(height: AppSpacing.sectionGap),

                    AppButton(
                      label: 'Review',
                      fullWidth: true,
                      onPressed: _review,
                    ),
                  ],
                ),
              ),
            ),

            if (_bannerVisible) ...[
              const SizedBox(height: AppSpacing.sectionGap),

              AppFeedbackBanner(
                title: 'Information',
                message: 'Example feedback message.',
                type: AppStatusType.information,
                onDismiss: () {
                  setState(() {
                    _bannerVisible = false;
                  });
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}
