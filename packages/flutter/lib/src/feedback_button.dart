import 'package:flutter/material.dart';
import 'client.dart';
import 'feedback_modal.dart';

class OpenFeedbackButton extends StatelessWidget {
  final OpenFeedbackClient client;
  final Color? primaryColor;
  final String? userName;
  final String? userEmail;

  const OpenFeedbackButton({
    super.key,
    required this.client,
    this.primaryColor,
    this.userName,
    this.userEmail,
  });

  @override
  Widget build(BuildContext context) {
    final color = primaryColor ?? Theme.of(context).colorScheme.primary;

    return FloatingActionButton.small(
      backgroundColor: color,
      onPressed: () => _showFeedbackModal(context),
      child: const Icon(Icons.feedback_outlined, color: Colors.white, size: 20),
    );
  }

  void _showFeedbackModal(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (_) => OpenFeedbackModal(
        client: client,
        primaryColor: primaryColor,
        userName: userName,
        userEmail: userEmail,
      ),
    );
  }
}
