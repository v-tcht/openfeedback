enum FeedbackFieldType { text, textarea, rating, nps }

class FeedbackField {
  final String id;
  final String label;
  final FeedbackFieldType type;
  final bool required;
  final int min;
  final int max;

  const FeedbackField._({
    required this.id,
    required this.label,
    required this.type,
    this.required = false,
    this.min = 0,
    this.max = 0,
  });

  factory FeedbackField.text({
    required String id,
    required String label,
    bool required = false,
  }) =>
      FeedbackField._(id: id, label: label, type: FeedbackFieldType.text, required: required);

  factory FeedbackField.textarea({
    required String id,
    required String label,
    bool required = false,
  }) =>
      FeedbackField._(id: id, label: label, type: FeedbackFieldType.textarea, required: required);

  factory FeedbackField.rating({
    required String id,
    required String label,
    bool required = false,
    int min = 1,
    int max = 5,
  }) =>
      FeedbackField._(id: id, label: label, type: FeedbackFieldType.rating, required: required, min: min, max: max);

  factory FeedbackField.nps({
    required String id,
    required String label,
    bool required = false,
    int min = 0,
    int max = 10,
  }) =>
      FeedbackField._(id: id, label: label, type: FeedbackFieldType.nps, required: required, min: min, max: max);
}
