import 'package:flutter/material.dart';

import '../services/api.dart';
import 'overview_page.dart';
import 'books_page.dart';
import 'loans_page.dart';
import 'fines_page.dart';
import 'users_page.dart';
import 'logs_page.dart';
import '../theme.dart';

class AdminHomePage extends StatefulWidget {
  const AdminHomePage({super.key, required this.admin});
  final Map admin;
  @override
  State<AdminHomePage> createState() => _AdminHomePageState();
}

class _AdminHomePageState extends State<AdminHomePage> {
  static const pages = [
    'Ringkasan',
    'Buku',
    'Peminjaman',
    'Terlambat',
    'Denda',
    'Pengguna',
    'Log',
  ];
  String page = 'Ringkasan';

  Future<void> logout() async {
    await Api.storage.delete(key: 'admin_token');
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(page)),
    drawer: Drawer(
      child: ListView(
        children: [
          DrawerHeader(
            decoration: const BoxDecoration(gradient: brandGradient),
            child: Text(
              '${widget.admin['name']}\n${widget.admin['email']}',
              style: const TextStyle(color: Colors.white, fontSize: 16),
            ),
          ),
          for (final p in pages)
            ListTile(
              title: Text(p),
              selected: p == page,
              onTap: () {
                setState(() => page = p);
                Navigator.pop(context);
              },
            ),
          ListTile(
            leading: const Icon(Icons.logout),
            title: const Text('Keluar'),
            onTap: () {
              Navigator.pop(context);
              logout();
            },
          ),
        ],
      ),
    ),
    body: switch (page) {
      'Ringkasan' => OverviewPage(go: (next) => setState(() => page = next)),
      'Buku' => const BooksPage(),
      'Peminjaman' => const LoansPage(key: ValueKey('loans')),
      'Terlambat' => const LoansPage(key: ValueKey('late'), overdueOnly: true),
      'Denda' => const FinesPage(),
      'Pengguna' => const UsersPage(),
      _ => const LogsPage(),
    },
  );
}
