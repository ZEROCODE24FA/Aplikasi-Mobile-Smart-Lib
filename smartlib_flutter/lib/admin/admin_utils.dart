import 'package:flutter/material.dart';
import '../services/api.dart';

Future<List> fetchAll(String path, String key) async {
  final all = [];
  var page = 1, pages = 1;
  final join = path.contains('?') ? '&' : '?';
  do {
    final data = await Api.send('$path${join}page=$page&limit=50');
    all.addAll(data[key]);
    pages = data['pagination']['totalPages'];
  } while (page++ < pages);
  return all;
}

Future<bool> confirm(BuildContext context, String message) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(content: Text(message), actions: [
        TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Batal')),
        FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Ya')),
      ]),
    ) ??
    false;

void notify(BuildContext context, String message) => ScaffoldMessenger.of(context)
    .showSnackBar(SnackBar(content: Text(message)));