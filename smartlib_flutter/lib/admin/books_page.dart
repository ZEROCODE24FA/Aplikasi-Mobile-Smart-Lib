import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import '../services/api.dart';
import 'book_form_page.dart';

class BooksPage extends StatefulWidget {
  const BooksPage({super.key});
  @override
  State<BooksPage> createState() => _BooksPageState();
}

class _BooksPageState extends State<BooksPage> {
  late Future<List> books = load();
  String query = '';
  bool busy = false;

  Future<List> load() async {
    final all = [];
    var page = 1, pages = 1;
    do {
      final data = await Api.send('/api/admin/books?page=$page&limit=50');
      all.addAll(data['books']);
      pages = data['pagination']['totalPages'];
    } while (page++ < pages);
    return all;
  }

  void reload() => setState(() {
        books = load();
      });

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await action();
      if (mounted) reload();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('$e')));
      }
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> upload(int id) async {
    final file = await openFile(acceptedTypeGroups: const [
      XTypeGroup(
          label: 'PDF', extensions: ['pdf'], mimeTypes: ['application/pdf'])
    ]);
    if (file == null) return;
    await run(() async => Api.uploadPdf(id, await file.readAsBytes()));
  }

  Future<void> remove(Map book) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Hapus buku?'),
        content: Text('${book['title']}'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Batal')),
          FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Hapus')),
        ],
      ),
    );
    if (ok == true) {
      await run(() =>
          Api.send('/api/admin/books/${book['id']}', method: 'DELETE'));
    }
  }

  Widget tile(Map b) {
    final physical = b['format'] == 'Fisik';
    final id = b['id'] as int;
    return ListTile(
      title: Text('${b['title']}'.replaceAll('\n', ' ')),
      subtitle: Text(physical
          ? '${b['author']} · Stok ${b['stock']}, tersedia ${b['available']}'
          : '${b['author']} · E-Book · ${b['hasPdf'] == true ? 'ada PDF' : 'belum ada PDF'}'),
      trailing: PopupMenuButton<String>(
        enabled: !busy,
        onSelected: (value) {
          if (value == 'delete') {
            remove(b);
          } else if (value == 'upload') {
            upload(id);
          } else if (value == 'nopdf') {
            run(() => Api.send('/api/admin/books/$id/pdf', method: 'DELETE'));
          } else {
            run(() => Api.send('/api/admin/books/$id/stock',
                method: 'PATCH', body: {'delta': int.parse(value)}));
          }
        },
        itemBuilder: (_) => [
          if (physical) ...const [
            PopupMenuItem(value: '1', child: Text('Tambah stok')),
            PopupMenuItem(value: '-1', child: Text('Kurangi stok')),
          ] else
            const PopupMenuItem(value: 'upload', child: Text('Unggah PDF')),
          if (b['hasPdf'] == true)
            const PopupMenuItem(value: 'nopdf', child: Text('Hapus PDF')),
          const PopupMenuItem(value: 'delete', child: Text('Hapus buku')),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        floatingActionButton: FloatingActionButton(
          onPressed: () async {
            await Navigator.push(context,
                MaterialPageRoute(builder: (_) => const BookFormPage()));
            if (mounted) reload();
          },
          child: const Icon(Icons.add),
        ),
        body: Column(children: [
          TextField(
              decoration: const InputDecoration(
                  hintText: 'Cari judul atau penulis',
                  prefixIcon: Icon(Icons.search)),
              onChanged: (v) => setState(() => query = v.toLowerCase())),
          if (busy) const LinearProgressIndicator(),
          Expanded(
            child: FutureBuilder(
              future: books,
              builder: (context, snap) {
                if (snap.hasError) return Center(child: Text('${snap.error}'));
                if (!snap.hasData) {
                  return const Center(child: CircularProgressIndicator());
                }
                final list = snap.data!
                    .where((b) => '${b['title']} ${b['author']}'
                        .replaceAll('\n', ' ')
                        .toLowerCase()
                        .contains(query))
                    .toList();
                return ListView(
                    padding: const EdgeInsets.only(bottom: 80),
                    children: [for (final b in list) tile(b)]);
              },
            ),
          ),
        ]),
      );
}