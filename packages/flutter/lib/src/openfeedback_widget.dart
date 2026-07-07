import 'package:flutter/material.dart';
import 'client.dart';
import 'feedback_button.dart';
import 'form_schema.dart';

enum ButtonShape { circle, pill, square }

class OpenFeedbackConfig {
  final String endpoint;
  final String projectKey;
  final String? userName;
  final String? userEmail;
  final Color? primaryColor;
  final Alignment buttonPosition;
  final IconData buttonIcon;
  final ButtonShape buttonShape;
  final String? buttonText;
  final String modalTitle;
  final List<FeedbackField>? fields;

  const OpenFeedbackConfig({
    required this.endpoint,
    required this.projectKey,
    this.userName,
    this.userEmail,
    this.primaryColor,
    this.buttonPosition = Alignment.bottomRight,
    this.buttonIcon = Icons.feedback_outlined,
    this.buttonShape = ButtonShape.circle,
    this.buttonText,
    this.modalTitle = 'Send Feedback',
    this.fields,
  });
}

class OpenFeedback extends StatefulWidget {
  final Widget child;
  final OpenFeedbackConfig config;

  const OpenFeedback({
    super.key,
    required this.child,
    required this.config,
  });

  @override
  State<OpenFeedback> createState() => _OpenFeedbackState();
}

class _OpenFeedbackState extends State<OpenFeedback> {
  late OpenFeedbackClient _client;

  @override
  void initState() {
    super.initState();
    _client = OpenFeedbackClient(
      endpoint: widget.config.endpoint,
      projectKey: widget.config.projectKey,
    );
  }

  @override
  void didUpdateWidget(OpenFeedback oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.config.endpoint != widget.config.endpoint ||
        oldWidget.config.projectKey != widget.config.projectKey) {
      _client.dispose();
      _client = OpenFeedbackClient(
        endpoint: widget.config.endpoint,
        projectKey: widget.config.projectKey,
      );
    }
  }

  @override
  void dispose() {
    _client.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        widget.child,
        Positioned.fill(
          child: Align(
            alignment: widget.config.buttonPosition,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: OpenFeedbackButton(
                client: _client,
                primaryColor: widget.config.primaryColor,
                userName: widget.config.userName,
                userEmail: widget.config.userEmail,
                buttonIcon: widget.config.buttonIcon,
                buttonShape: widget.config.buttonShape,
                buttonText: widget.config.buttonText,
                modalTitle: widget.config.modalTitle,
                fields: widget.config.fields,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
