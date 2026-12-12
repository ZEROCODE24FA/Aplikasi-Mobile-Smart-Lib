import 'package:flutter/material.dart';

import '../services/api.dart';
import '../config/library_config.dart';

String clean(Object? title) => '$title'.replaceAll('\n', ' ');

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key});
  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  late Future<List<Map<String, dynamic>>> data = load();

  Future<List<Map<String, dynamic>>> load() => Future.wait([
    Api.send('/api/user/me'),
    Api.send('/api/user/loans'),
    Api.send('/api/user/saved-books'),
  ]);

  void reload() => setState(() {
    data = load();
  });

  Future<void> removeSaved(int id) async {
    try {
      await Api.send('/api/user/saved-books/$id', method: 'DELETE');
      if (mounted) reload();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('$e')));
      }
    }
  }

  Future<void> logout() async {
    await Api.storage.delete(key: 'token');
    await Api.storage.delete(key: 'search_history');
    if (mounted) Navigator.pop(context);
  }

  Widget loanTile(Map loan) {
    final waiting = loan['status'] == 'menunggu_pengambilan';
    final info = waiting
        ? 'Kode ambil: ${loan['code']}\nBatas: ${DateTime.tryParse('${loan['pickupExpiresAt']}')?.toLocal().toString().substring(0, 16) ?? '-'}'
        : loan['status'] == 'dipinjam'
        ? 'Jatuh tempo ${loan['dueAt']} · ${loan['dueLabel']}'
        : 'Dikembalikan ${loan['returnedAt'] ?? '-'}';
    final fine = loan['fine'];
    final amount = unpaidFine(loan);
    final note = fine?['status'] == 'lunas'
        ? '\nDenda Rp${fine['amount']} (lunas)'
        : amount > 0
        ? '\n${fine == null ? 'Estimasi denda' : 'Denda belum dibayar'} Rp$amount'
        : '';
    return ListTile(
      title: Text(clean(loan['book']['title'])),
      subtitle: Text('$info$note'),
    );
  }

  Widget list(List<Widget> items, String empty) =>
      items.isEmpty ? Center(child: Text(empty)) : ListView(children: items);

  @override
  Widget build(BuildContext context) => DefaultTabController(
    length: 4,
    child: Scaffold(
      appBar: AppBar(
        title: const Text('Akun Saya'),
        actions: [
          IconButton(onPressed: reload, icon: const Icon(Icons.refresh)),
          IconButton(onPressed: logout, icon: const Icon(Icons.logout)),
        ],
        bottom: const TabBar(
          tabs: [
            Tab(text: 'Ringkasan'),
            Tab(text: 'Rak'),
            Tab(text: 'Pinjaman'),
            Tab(text: 'Profil'),
          ],
        ),
      ),
      body: FutureBuilder(
        future: data,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) return Center(child: Text('${snap.error}'));
          final user = snap.data![0]['user'];
          final loans = snap.data![1]['loans'] as List;
          final saved = snap.data![2]['books'] as List;
          return TabBarView(
            children: [
              list([
                ListTile(title: Text('Halo, ${user['fullName']}')),
                ListTile(
                  title: const Text('Sedang dipinjam'),
                  trailing: Text('${user['stats']['activeLoans']}'),
                ),
                ListTile(
                  title: const Text('Sudah dikembalikan'),
                  trailing: Text('${user['stats']['returnedLoans']}'),
                ),
                ListTile(
                  title: const Text('Buku di rak'),
                  trailing: Text('${saved.length}'),
                ),
                ListTile(
                  title: const Text('Denda belum dibayar'),
                  trailing: Text(
                    'Rp${loans.fold<int>(0, (sum, l) => sum + unpaidFine(l))}',
                  ),
                ),
              ], ''),
              list([
                for (final b in saved)
                  ListTile(
                    title: Text(clean(b['title'])),
                    subtitle: Text('${b['author']} · ${b['type']}'),
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () => removeSaved(b['id']),
                    ),
                  ),
              ], 'Rak masih kosong.'),
              list([for (final l in loans) loanTile(l)], 'Belum ada pinjaman.'),
              list([
                for (final row in [
                  ['Nama', user['fullName']],
                  ['Email', user['email']],
                  ['Telepon', user['phone']],
                  ['Kartu perpustakaan', user['libraryCard']],
                  ['Anggota sejak', user['memberSince']],
                ])
                  ListTile(
                    title: Text(row[0]),
                    subtitle: Text('${row[1] ?? '-'}'),
                  ),
              ], ''),
            ],
          );
        },
      ),
    ),
  );
}
