import 'package:material_ui/material_ui.dart';

import 'package:medora/shared/widgets/buttons/app_circular_icon_button.dart';
import 'package:medora/shared/widgets/layout/app_page_header.dart';

/// Independent header for the Schedule destination.
class ScheduleHeader extends StatelessWidget {
  const ScheduleHeader({
    super.key,
    required this.onTodayTap,
    this.onMonthViewTap,
  });

  final VoidCallback onTodayTap;
  final VoidCallback? onMonthViewTap;

  @override
  Widget build(BuildContext context) {
    return AppPageHeader(
      title: 'Schedule',
      centered: true,
      leading: AppCircularIconButton(
        icon: Icons.calendar_month_outlined,
        tooltip: 'Open month view',
        onPressed: onMonthViewTap,
      ),
      trailing: AppCircularIconButton(
        icon: Icons.today_outlined,
        tooltip: 'Go to today',
        onPressed: onTodayTap,
      ),
    );
  }
}
