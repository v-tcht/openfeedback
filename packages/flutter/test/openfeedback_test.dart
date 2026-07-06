import 'package:flutter_test/flutter_test.dart';
import 'package:openfeedback/openfeedback.dart';

void main() {
  group('OpenFeedbackClient', () {
    test('creates with required parameters', () {
      final client = OpenFeedbackClient(
        endpoint: 'https://example.com',
        projectKey: 'test-key',
      );
      expect(client.endpoint, 'https://example.com');
      expect(client.projectKey, 'test-key');
      client.dispose();
    });
  });

  group('OpenFeedbackConfig', () {
    test('creates with required parameters', () {
      const config = OpenFeedbackConfig(
        endpoint: 'https://example.com',
        projectKey: 'test-key',
      );
      expect(config.endpoint, 'https://example.com');
      expect(config.projectKey, 'test-key');
      expect(config.userName, isNull);
      expect(config.userEmail, isNull);
    });
  });
}
