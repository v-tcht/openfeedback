import 'package:flutter/material.dart';
import 'client.dart';
import 'feedback_modal.dart';
import 'form_schema.dart';
import 'openfeedback_widget.dart' show ButtonShape;

class OpenFeedbackButton extends StatelessWidget {
  final OpenFeedbackClient client;
  final Color? primaryColor;
  final String? userName;
  final String? userEmail;
  final IconData buttonIcon;
  final ButtonShape buttonShape;
  final String? buttonText;
  final String modalTitle;
  final List<FeedbackField>? fields;

  const OpenFeedbackButton({
    super.key,
    required this.client,
    this.primaryColor,
    this.userName,
    this.userEmail,
    this.buttonIcon = Icons.feedback_outlined,
    this.buttonShape = ButtonShape.circle,
    this.buttonText,
    this.modalTitle = 'Send Feedback',
    this.fields,
  });

  @override
  Widget build(BuildContext context) {
    final color = primaryColor ?? Theme.of(context).colorScheme.primary;

    switch (buttonShape) {
      case ButtonShape.pill:
        return FloatingActionButton.extended(
          backgroundColor: color,
          onPressed: () => _showFeedbackModal(context),
          icon: Icon(buttonIcon, color: Colors.white, size: 20),
          label: Text(
            buttonText ?? 'Feedback',
            style: const TextStyle(color: Colors.white),
          ),
        );
      case ButtonShape.square:
        return Material(
          color: color,
          borderRadius: BorderRadius.circular(8),
          child: InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: () => _showFeedbackModal(context),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Icon(buttonIcon, color: Colors.white, size: 20),
            ),
          ),
        );
      case ButtonShape.circle:
        return FloatingActionButton.small(
          backgroundColor: color,
          onPressed: () => _showFeedbackModal(context),
          child: Icon(buttonIcon, color: Colors.white, size: 20),
        );
    }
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
        modalTitle: modalTitle,
        fields: fields,
      ),
    );
  }
}
