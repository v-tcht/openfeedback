import 'dart:typed_data';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart' show MediaType;
import 'dart:convert';

class FeedbackResponse {
  final String id;
  final List<String> screenshots;

  const FeedbackResponse({required this.id, required this.screenshots});

  factory FeedbackResponse.fromJson(Map<String, dynamic> json) {
    return FeedbackResponse(
      id: json['id'] as String,
      screenshots: (json['screenshots'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );
  }
}

class OpenFeedbackClient {
  final String endpoint;
  final String projectKey;
  final http.Client _httpClient;

  OpenFeedbackClient({
    required this.endpoint,
    required this.projectKey,
    http.Client? httpClient,
  }) : _httpClient = httpClient ?? http.Client();

  Future<FeedbackResponse> submitFeedback({
    required String title,
    required String description,
    String? userName,
    String? userEmail,
    Map<String, dynamic>? environment,
    List<ScreenshotAttachment>? screenshots,
    Map<String, dynamic>? formData,
  }) async {
    final uri = Uri.parse('$endpoint/v1/feedback');
    final request = http.MultipartRequest('POST', uri);

    request.headers['X-Project-Key'] = projectKey;

    request.fields['title'] = title;
    request.fields['description'] = description;

    if (userName != null) request.fields['user_name'] = userName;
    if (userEmail != null) request.fields['user_email'] = userEmail;
    if (environment != null) {
      request.fields['environment'] = jsonEncode(environment);
    }
    if (formData != null) {
      request.fields['form_data'] = jsonEncode(formData);
    }

    if (screenshots != null) {
      for (final screenshot in screenshots) {
        request.files.add(http.MultipartFile.fromBytes(
          'screenshots',
          screenshot.bytes,
          filename: screenshot.filename,
          contentType: _parseMediaType(screenshot.mimeType),
        ));
      }
    }

    final streamedResponse = await _httpClient.send(request);
    final response = await http.Response.fromStream(streamedResponse);

    if (response.statusCode != 200) {
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      throw OpenFeedbackException(
        statusCode: response.statusCode,
        message: body['error'] as String? ?? 'Unknown error',
      );
    }

    return FeedbackResponse.fromJson(
      jsonDecode(response.body) as Map<String, dynamic>,
    );
  }

  void dispose() {
    _httpClient.close();
  }

  static MediaType _parseMediaType(String mimeType) {
    final parts = mimeType.split('/');
    return MediaType(parts[0], parts.length > 1 ? parts[1] : 'octet-stream');
  }
}

class ScreenshotAttachment {
  final Uint8List bytes;
  final String filename;
  final String mimeType;

  const ScreenshotAttachment({
    required this.bytes,
    required this.filename,
    this.mimeType = 'image/png',
  });
}

class OpenFeedbackException implements Exception {
  final int statusCode;
  final String message;

  const OpenFeedbackException({
    required this.statusCode,
    required this.message,
  });

  @override
  String toString() => 'OpenFeedbackException($statusCode): $message';
}
