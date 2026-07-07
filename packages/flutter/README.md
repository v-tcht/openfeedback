# OpenFeedback Flutter SDK

In-app feedback widget for Flutter. Collects user feedback with optional screenshots and sends it to your OpenFeedback relay server.

## Install

```bash
flutter pub add openfeedback
```

## Usage

Wrap your app with the `OpenFeedback` widget:

```dart
import 'package:openfeedback/openfeedback.dart';

void main() {
  runApp(
    OpenFeedback(
      config: OpenFeedbackConfig(
        endpoint: 'https://your-relay.run.app',
        projectKey: 'your-project-key',
      ),
      child: MyApp(),
    ),
  );
}
```

## Configuration

```dart
OpenFeedbackConfig(
  endpoint: 'https://your-relay.run.app',  // required
  projectKey: 'your-project-key',          // required
  userName: 'Ada Lovelace',                // optional
  userEmail: 'ada@example.com',            // optional
  primaryColor: Colors.indigo,             // optional
  buttonPosition: Alignment.bottomRight,   // optional
)
```

## License

MIT
