import 'package:flutter/material.dart';
import '../services/api.dart';

class BookFormPage extends StatefulWidget {
  const BookFormPage({super.key});
  @override
  State<BookFormPage> createState() => _BookFormPageState();
}

class _BookFormPageState extends State<BookFormPage> {
  final values = <String, String>{'rating': '4.5', 'stock': '1'};
  String genre = 'Fiksi', format = 'Fisik', cover = 'cover-blue', error = '';
  bool busy = false;

  Future<void> save() async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await Api.send('/api/admin/books', body: {
        ...values,
        'genre': genre,
        'format': format,
        'coverClass': cover,
      });
      if (mounted) Navigator.pop(context);
      return;
    } catch (e) {
      error = '$e';
    }
    if (mounted) setState(() => busy = false);
  }

  Widget input(String key, String label, {int lines = 1}) => TextFormField(
      initialValue: values[key],
      maxLines: lines,
      decoration: InputDecoration(labelText: label),
      onChanged: (v) => values[key] = v);

  Widget pick(String label, String value, List<String> items,
          ValueChanged<String> set) =>
      DropdownButtonFormField<String>(
        initialValue: value,
        decoration: InputDecoration(labelText: label),
        items: [
          for (final i in items) DropdownMenuItem(value: i, child: Text(i))
        ],
        onChanged: (v) => setState(() => set(v!)),
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Tambah Buku')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          input('title', 'Judul'),
          input('author', 'Penulis'),
          pick('Genre', genre, const [
            'Fiksi', 'Non-Fiksi', 'Teknologi', 'Pendidikan',
            'Sejarah', 'Sains', 'Sastra', 'Lainnya'
          ], (v) => genre = v),
          pick('Format', format, const ['Fisik', 'Buku Elektronik'],
              (v) => format = v),
          pick('Sampul', cover, const [
            'cover-blue', 'cover-green', 'cover-purple',
            'cover-orange', 'cover-red', 'cover-dark'
          ], (v) => cover = v),
          input('rating', 'Rating (0–5)'),
          if (format == 'Fisik') input('stock', 'Stok'),
          input('synopsis', 'Sinopsis', lines: 4),
          const SizedBox(height: 16),
          if (error.isNotEmpty)
            Text(error, style: const TextStyle(color: Colors.red)),
          FilledButton(
              onPressed: busy ? null : save, child: const Text('Simpan')),
        ]),
      );
}