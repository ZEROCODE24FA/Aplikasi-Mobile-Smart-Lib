import 'dart:convert';

import 'package:flutter/material.dart';

import '../config/library_config.dart';
import '../services/api.dart';
import 'auth_page.dart';
import 'dashboard_page.dart';
import 'reader_page.dart';
import '../theme.dart';
import '../services/location_service.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late Future<Map<String, dynamic>> books = Api.send('/api/books');
  final search = TextEditingController();
  List<String> history = [];
  String genre = 'Semua';
  String type = 'Semua';
  bool loggedIn = false;

  @override
  void initState() {
    super.initState();
    checkLogin();
    WidgetsBinding.instance.addPostFrameCallback((_) => askLocation());
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> checkLogin() async {
    final token = await Api.storage.read(key: 'token');
    final saved = await Api.storage.read(key: 'search_history');
    if (!mounted) return;
    setState(() {
      loggedIn = token != null;
      history = saved == null ? [] : List<String>.from(jsonDecode(saved));
    });
  }

  Future<void> askLocation() async {
    final message = await saveCurrentLocation();
    if (mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    }
  }

  Future<void> showLocation() async {
    final text = await savedLocationText();
    if (!mounted) return;
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Lokasi tersimpan'),
        content: SelectableText(text),
        actions: [
          TextButton(
            onPressed: () async {
              await deleteLocation();
              if (context.mounted) Navigator.pop(context);
            },
            child: const Text('Hapus'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              askLocation();
            },
            child: const Text('Perbarui'),
          ),
        ],
      ),
    );
  }

  Future<void> remember(String value) async {
    final term = value.trim();
    if (term.isEmpty) return;
    setState(() {
      history = [term, ...history.where((h) => h != term)].take(5).toList();
    });
    await Api.storage.write(key: 'search_history', value: jsonEncode(history));
  }

  Future<void> clearHistory() async {
    setState(() => history = []);
    await Api.storage.delete(key: 'search_history');
  }

  void reload() => setState(() {
    books = Api.send('/api/books');
  });

  Future<void> openAccount() async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => loggedIn ? const DashboardPage() : const AuthPage(),
      ),
    );
    await checkLogin();
  }

  void showBook(Map book) {
    final messenger = ScaffoldMessenger.of(context);
    Future<void> act(String path) async {
      Navigator.pop(context);
      try {
        final data = await Api.send(path, body: {'bookId': book['id']});
        final code = data['code'] == null ? '' : ' Kode: ${data['code']}';
        messenger.showSnackBar(
          SnackBar(content: Text('${data['message']}$code')),
        );
        if (mounted) reload();
      } catch (e) {
        messenger.showSnackBar(SnackBar(content: Text('$e')));
        await checkLogin();
      }
    }

    showModalBottomSheet(
      context: context,
      builder: (_) => ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            clean(book['title']),
            style: Theme.of(context).textTheme.titleLarge,
          ),
          Text('${book['author']} · ${book['genre']}'),
          const SizedBox(height: 12),
          Text('${book['synopsis']}'),
          if (book['type'] == 'Fisik') Text('Tersedia: ${book['available']}'),
          const SizedBox(height: 12),
          if (!loggedIn) const Text('Masuk untuk menyimpan atau meminjam.'),
          if (loggedIn && book['type'] == 'E-Book' && book['hasPdf'] == true)
            FilledButton(
              onPressed: () {
                Navigator.pop(context);
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) =>
                        ReaderPage(id: book['id'], title: clean(book['title'])),
                  ),
                );
              },
              child: const Text('Baca E-Book'),
            ),
          if (loggedIn)
            OutlinedButton(
              onPressed: () => act('/api/user/saved-books'),
              child: const Text('Simpan ke rak'),
            ),
          if (loggedIn && book['type'] == 'Fisik')
            FilledButton(
              onPressed: book['available'] == 0
                  ? null
                  : () => act('/api/user/pickup-requests'),
              child: const Text('Ajukan pengambilan'),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final status = openStatus();
    return Scaffold(
      appBar: AppBar(
        title: const Text('SmartLib UNS'),
        actions: [
          IconButton(
            onPressed: showLocation,
            icon: const Icon(Icons.location_on),
          ),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: yellow),
            onPressed: openAccount,
            child: Text(loggedIn ? 'Akun saya' : 'Masuk'),
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(gradient: brandGradient),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Temukan bacaan berikutnya',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${status.detail} · $serviceHours',
                  style: TextStyle(
                    color: status.open ? yellow : Colors.white70,
                  ),
                ),
              ],
            ),
          ),
          TextField(
            controller: search,
            textInputAction: TextInputAction.search,
            decoration: const InputDecoration(
              hintText: 'Cari judul atau penulis, lalu tekan Enter',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (_) => setState(() {}),
            onSubmitted: remember,
          ),
          if (history.isNotEmpty)
            Wrap(
              spacing: 8,
              children: [
                for (final term in history)
                  ActionChip(
                    label: Text(term),
                    onPressed: () => setState(() => search.text = term),
                  ),
                TextButton(
                  onPressed: clearHistory,
                  child: const Text('Hapus riwayat'),
                ),
              ],
            ),
          Expanded(
            child: FutureBuilder(
              future: books,
              builder: (context, snap) {
                if (snap.hasError) {
                  return Center(
                    child: TextButton(
                      onPressed: reload,
                      child: const Text('Gagal memuat buku. Coba lagi'),
                    ),
                  );
                }
                if (!snap.hasData) {
                  return const Center(child: CircularProgressIndicator());
                }
                final all = snap.data!['books'] as List;
                final genres = {'Semua', for (final b in all) '${b['genre']}'};
                final query = search.text.trim().toLowerCase();
                final list = all
                    .where(
                      (b) =>
                          (type == 'Semua' || b['type'] == type) &&
                          (genre == 'Semua' || b['genre'] == genre) &&
                          clean('${b['title']} ${b['author']}')
                              .toLowerCase()
                              .contains(query),
                    )
                    .toList();
                return Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: SegmentedButton<String>(
                        segments: const [
                          ButtonSegment(value: 'Semua', label: Text('Semua')),
                          ButtonSegment(
                            value: 'Fisik',
                            label: Text('Buku Fisik'),
                          ),
                          ButtonSegment(value: 'E-Book', label: Text('E-Book')),
                        ],
                        selected: {type},
                        onSelectionChanged: (value) =>
                            setState(() => type = value.first),
                      ),
                    ),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.all(8),
                      child: Row(
                        children: [
                          for (final g in genres)
                            Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: ChoiceChip(
                                label: Text(g),
                                selected: genre == g,
                                onSelected: (_) => setState(() => genre = g),
                              ),
                            ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: list.isEmpty
                          ? const Center(child: Text('Buku tidak ditemukan.'))
                          : ListView.builder(
                              itemCount: list.length,
                              itemBuilder: (context, i) => Card(
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 4,
                                ),
                                child: ListTile(
                                  leading: Container(
                                    width: 40,
                                    height: 56,
                                    color: coverColor(list[i]['className']),
                                    child: const Icon(
                                      Icons.book,
                                      color: Colors.white,
                                    ),
                                  ),
                                  title: Text(clean(list[i]['title'])),
                                  subtitle: Text(
                                    '${list[i]['author']} · ${list[i]['type']}',
                                  ),
                                  trailing: Text('★ ${list[i]['rating']}'),
                                  onTap: () => showBook(list[i]),
                                ),
                              ),
                            ),
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
