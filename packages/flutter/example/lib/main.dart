import 'package:flutter/material.dart';
import 'package:openfeedback/openfeedback.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'OpenFeedback Example',
      home: OpenFeedback(
        config: const OpenFeedbackConfig(
          endpoint: 'https://your-relay.run.app',
          projectKey: 'your-project-key',
          userName: 'Test User',
          userEmail: 'test@example.com',
        ),
        child: Scaffold(
          appBar: AppBar(title: const Text('OpenFeedback Demo')),
          body: const Center(
            child: Text('Tap the feedback button in the bottom-right corner'),
          ),
        ),
      ),
    );
  }
}
