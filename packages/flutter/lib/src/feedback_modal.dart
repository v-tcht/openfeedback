import 'dart:convert';
import 'package:flutter/material.dart';
import 'client.dart';
import 'environment.dart';
import 'form_schema.dart';

class OpenFeedbackModal extends StatefulWidget {
  final OpenFeedbackClient client;
  final Color? primaryColor;
  final String? userName;
  final String? userEmail;
  final String modalTitle;
  final List<FeedbackField>? fields;

  const OpenFeedbackModal({
    super.key,
    required this.client,
    this.primaryColor,
    this.userName,
    this.userEmail,
    this.modalTitle = 'Send Feedback',
    this.fields,
  });

  @override
  State<OpenFeedbackModal> createState() => _OpenFeedbackModalState();
}

class _OpenFeedbackModalState extends State<OpenFeedbackModal> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final Map<String, TextEditingController> _textControllers = {};
  final Map<String, int?> _numericValues = {};
  bool _submitting = false;
  String? _error;

  bool get _useCustomFields => widget.fields != null && widget.fields!.isNotEmpty;

  @override
  void initState() {
    super.initState();
    if (_useCustomFields) {
      for (final field in widget.fields!) {
        if (field.type == FeedbackFieldType.text || field.type == FeedbackFieldType.textarea) {
          _textControllers[field.id] = TextEditingController();
        }
      }
    }
  }

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    for (final c in _textControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    if (_useCustomFields) {
      for (final field in widget.fields!) {
        if (field.required &&
            (field.type == FeedbackFieldType.rating || field.type == FeedbackFieldType.nps) &&
            _numericValues[field.id] == null) {
          setState(() => _error = '${field.label} is required');
          return;
        }
      }
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final env = await DeviceEnvironment.collect();

      if (_useCustomFields) {
        final formData = <String, dynamic>{};
        for (final field in widget.fields!) {
          switch (field.type) {
            case FeedbackFieldType.text:
            case FeedbackFieldType.textarea:
              formData[field.id] = _textControllers[field.id]?.text.trim() ?? '';
            case FeedbackFieldType.rating:
            case FeedbackFieldType.nps:
              formData[field.id] = _numericValues[field.id];
          }
        }

        final firstTextField = widget.fields!
            .where((f) => f.type == FeedbackFieldType.text || f.type == FeedbackFieldType.textarea)
            .firstOrNull;
        final title = firstTextField != null
            ? (_textControllers[firstTextField.id]?.text.trim() ?? widget.modalTitle)
            : widget.modalTitle;

        await widget.client.submitFeedback(
          title: title,
          description: jsonEncode(formData),
          userName: widget.userName,
          userEmail: widget.userEmail,
          environment: env,
          formData: formData,
        );
      } else {
        await widget.client.submitFeedback(
          title: _titleController.text.trim(),
          description: _descriptionController.text.trim(),
          userName: widget.userName,
          userEmail: widget.userEmail,
          environment: env,
        );
      }

      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Feedback sent. Thank you!')),
      );
    } on OpenFeedbackException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = 'Failed to send feedback. Please try again.');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.primaryColor ?? Theme.of(context).colorScheme.primary;

    return Padding(
      padding: EdgeInsets.only(
        left: 24,
        right: 24,
        top: 24,
        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.feedback_outlined, color: color),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      widget.modalTitle,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              if (_useCustomFields)
                ..._buildCustomFields(color)
              else
                ..._buildDefaultFields(),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              ],
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                style: FilledButton.styleFrom(backgroundColor: color),
                child: _submitting
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Text('Submit'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _buildDefaultFields() {
    return [
      TextFormField(
        controller: _titleController,
        decoration: const InputDecoration(
          labelText: 'Title',
          border: OutlineInputBorder(),
        ),
        textInputAction: TextInputAction.next,
        maxLength: 255,
        validator: (v) => (v == null || v.trim().isEmpty) ? 'Title is required' : null,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _descriptionController,
        decoration: const InputDecoration(
          labelText: 'Description',
          border: OutlineInputBorder(),
          alignLabelWithHint: true,
        ),
        maxLines: 4,
        maxLength: 10000,
        validator: (v) => (v == null || v.trim().isEmpty) ? 'Description is required' : null,
      ),
    ];
  }

  List<Widget> _buildCustomFields(Color color) {
    final widgets = <Widget>[];
    for (final field in widget.fields!) {
      switch (field.type) {
        case FeedbackFieldType.text:
          widgets.add(TextFormField(
            controller: _textControllers[field.id],
            decoration: InputDecoration(
              labelText: field.label,
              border: const OutlineInputBorder(),
            ),
            textInputAction: TextInputAction.next,
            validator: field.required
                ? (v) => (v == null || v.trim().isEmpty) ? '${field.label} is required' : null
                : null,
          ));
          widgets.add(const SizedBox(height: 12));
        case FeedbackFieldType.textarea:
          widgets.add(TextFormField(
            controller: _textControllers[field.id],
            decoration: InputDecoration(
              labelText: field.label,
              border: const OutlineInputBorder(),
              alignLabelWithHint: true,
            ),
            maxLines: 4,
            validator: field.required
                ? (v) => (v == null || v.trim().isEmpty) ? '${field.label} is required' : null
                : null,
          ));
          widgets.add(const SizedBox(height: 12));
        case FeedbackFieldType.rating:
          widgets.add(_RatingField(
            label: field.label,
            min: field.min,
            max: field.max,
            value: _numericValues[field.id],
            color: color,
            onChanged: (v) => setState(() => _numericValues[field.id] = v),
          ));
          widgets.add(const SizedBox(height: 12));
        case FeedbackFieldType.nps:
          widgets.add(_NpsField(
            label: field.label,
            min: field.min,
            max: field.max,
            value: _numericValues[field.id],
            color: color,
            onChanged: (v) => setState(() => _numericValues[field.id] = v),
          ));
          widgets.add(const SizedBox(height: 12));
      }
    }
    return widgets;
  }
}

class _RatingField extends StatelessWidget {
  final String label;
  final int min;
  final int max;
  final int? value;
  final Color color;
  final ValueChanged<int> onChanged;

  const _RatingField({
    required this.label,
    required this.min,
    required this.max,
    required this.value,
    required this.color,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: Theme.of(context).textTheme.bodyMedium),
        const SizedBox(height: 8),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: List.generate(max - min + 1, (i) {
            final starValue = min + i;
            final selected = value != null && starValue <= value!;
            return GestureDetector(
              onTap: () => onChanged(starValue),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 2),
                child: Icon(
                  selected ? Icons.star_rounded : Icons.star_outline_rounded,
                  color: selected ? color : Colors.grey.shade400,
                  size: 36,
                ),
              ),
            );
          }),
        ),
      ],
    );
  }
}

class _NpsField extends StatelessWidget {
  final String label;
  final int min;
  final int max;
  final int? value;
  final Color color;
  final ValueChanged<int> onChanged;

  const _NpsField({
    required this.label,
    required this.min,
    required this.max,
    required this.value,
    required this.color,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: Theme.of(context).textTheme.bodyMedium),
        const SizedBox(height: 8),
        Wrap(
          spacing: 4,
          runSpacing: 4,
          children: List.generate(max - min + 1, (i) {
            final score = min + i;
            final selected = value == score;
            return SizedBox(
              width: 36,
              height: 36,
              child: Material(
                color: selected ? color : Colors.grey.shade200,
                borderRadius: BorderRadius.circular(6),
                child: InkWell(
                  borderRadius: BorderRadius.circular(6),
                  onTap: () => onChanged(score),
                  child: Center(
                    child: Text(
                      '$score',
                      style: TextStyle(
                        color: selected ? Colors.white : Colors.black87,
                        fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                      ),
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
      ],
    );
  }
}
