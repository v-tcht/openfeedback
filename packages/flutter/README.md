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
  buttonIcon: Icons.chat_bubble_outline,   // optional (default: feedback icon)
  buttonShape: ButtonShape.pill,           // circle, pill, or square
  buttonText: 'Help',                      // shown for pill shape
  modalTitle: 'Report a bug',             // modal header text
  fields: [...],                           // custom form fields (see below)
)
```

## Button Shapes

| Shape    | Description                             |
|----------|-----------------------------------------|
| `circle` | Small round FAB (default)               |
| `pill`   | Extended FAB with icon + text           |
| `square` | Rounded square button                   |

## Custom Form Fields

By default the modal shows a **title** and **description** text field. Override with the `fields` parameter to define your own schema:

```dart
OpenFeedbackConfig(
  endpoint: 'https://...',
  projectKey: '...',
  fields: [
    FeedbackField.text(id: 'summary', label: 'Summary', required: true),
    FeedbackField.textarea(id: 'steps', label: 'Steps to reproduce'),
    FeedbackField.rating(id: 'severity', label: 'Severity', max: 5),
    FeedbackField.nps(id: 'score', label: 'How likely to recommend?'),
  ],
)
```

### Field Types

| Factory                | Widget                         | Options           |
|------------------------|--------------------------------|-------------------|
| `FeedbackField.text`   | Single-line text input         | `required`        |
| `FeedbackField.textarea` | Multi-line text input       | `required`        |
| `FeedbackField.rating` | Row of star icons (tap 1-N)   | `min`, `max`      |
| `FeedbackField.nps`    | Row of numbered buttons 0-10  | `min`, `max`      |

Field values are serialized to JSON and sent as the `form_data` multipart field alongside the standard title/description.

## License

MIT
