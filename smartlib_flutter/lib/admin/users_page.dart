import 'package:flutter/material.dart';
import 'admin_utils.dart';

class UsersPage extends StatefulWidget {
  const UsersPage({super.key});
  @override
  State<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends State<UsersPage> {
  late Future<List> users = fetchAll('/api/admin/users', 'users');
  String query = '';

  @override
  Widget build(BuildContext context) => Column(children: [
        TextField(
            decoration: const InputDecoration(
                hintText: 'Cari nama, email, atau kartu',
                prefixIcon: Icon(Icons.search)),
            onChanged: (v) => setState(() => query = v.toLowerCase())),
        Expanded(
          child: FutureBuilder(
            future: users,
            builder: (context, snap) {
              if (snap.hasError) return Center(child: Text('${snap.error}'));
              if (!snap.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              final list = snap.data!
                  .where((u) =>
                      '${u['fullName']} ${u['email']} ${u['libraryCard']}'
                          .toLowerCase()
                          .contains(query))
                  .toList();
              return ListView(children: [
                ListTile(title: Text('Total: ${list.length} anggota')),
                for (final u in list)
                  ListTile(
                    title: Text('${u['fullName']}'),
                    subtitle: Text(
                        '${u['email']}\nKartu: ${u['libraryCard'] ?? '-'} · Telp: ${u['phone'] ?? '-'}\nTerdaftar: ${u['createdAt'] ?? '-'}'),
                    trailing: Text('${u['activeLoans']} pinjaman'),
                  ),
              ]);
            },
          ),
        ),
      ]);
}