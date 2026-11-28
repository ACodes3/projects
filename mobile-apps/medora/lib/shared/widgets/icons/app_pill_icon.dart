import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_sizes.dart';

/// Medora's reusable medication capsule icon.
///
/// Inherits its size and color from the surrounding IconTheme.
class AppPillIcon extends StatelessWidget {
  const AppPillIcon({super.key, this.filled = false, this.size, this.color});

  final bool filled;
  final double? size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final iconTheme = IconTheme.of(context);

    final resolvedSize = size ?? iconTheme.size ?? AppSizes.defaultIcon;

    final resolvedColor =
        color ?? iconTheme.color ?? Theme.of(context).colorScheme.onSurface;

    return CustomPaint(
      size: Size.square(resolvedSize),
      painter: _PillIconPainter(color: resolvedColor, filled: filled),
    );
  }
}

class _PillIconPainter extends CustomPainter {
  const _PillIconPainter({required this.color, required this.filled});

  final Color color;
  final bool filled;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();

    canvas.scale(size.width / 24, size.height / 24);

    canvas.translate(12, 12);
    canvas.rotate(math.pi / 4);

    final capsule = RRect.fromRectAndRadius(
      const Rect.fromLTRB(-4.5, -10, 4.5, 10),
      const Radius.circular(4.5),
    );

    final outlinePaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..isAntiAlias = true;

    if (filled) {
      canvas.save();

      canvas.clipRRect(capsule);

      canvas.drawRect(
        const Rect.fromLTRB(-4.5, 0, 4.5, 10),
        Paint()
          ..color = color
          ..style = PaintingStyle.fill,
      );

      canvas.restore();
    }

    canvas.drawRRect(capsule, outlinePaint);

    canvas.drawLine(const Offset(-4.5, 0), const Offset(4.5, 0), outlinePaint);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _PillIconPainter oldDelegate) {
    return oldDelegate.color != color || oldDelegate.filled != filled;
  }
}
