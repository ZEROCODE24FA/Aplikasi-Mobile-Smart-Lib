import 'package:flutter/material.dart';
import '../config/library_config.dart';
import '../services/api.dart';

class OverviewPage extends StatefulWidget {
  const OverviewPage({super.key, required this.go});
  final ValueChanged<String> go;
  @override
  State<OverviewPage> createState() => _OverviewPageState();
}

class _OverviewPageState extends State<OverviewPage> {
  late Future<Map<String, dynamic>> data = Api.send('/api/admin/dashboard');

  Future<void> reload() async {
    setState(() {
      data = Api.send('/api/admin/dashboard');
    });
    await data;
  }

  Widget stat(String label, Object value, IconData icon, [String? page]) => Card(
        child: ListTile(
          leading: Icon(icon),
          title: Text(label),
          trailing:
              Text('$value', style: Theme.of(context).textTheme.titleLarge),
          onTap: page == null ? null : () => widget.go(page),
        ),
      );

  @override
  Widget build(BuildContext context) => FutureBuilder(
        future: data,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) {
            return Center(
                child: TextButton(
                    onPressed: reload,
                    child: Text('${snap.error}\nCoba lagi')));
          }
          final d = snap.data!;
          final recent = d['recentLoans'] as List;
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.all(12), children: [
              stat('Judul buku', d['totalBooks'], Icons.book, 'Buku'),
              stat('Anggota', d['totalUsers'], Icons.people, 'Pengguna'),
              stat('Sedang dipinjam', d['activeLoans'], Icons.swap_horiz,
                  'Peminjaman'),
              stat('Menunggu pengambilan', d['pendingPickups'],
                  Icons.inventory_2, 'Peminjaman'),
              stat('Terlambat', d['overdueLoans'], Icons.warning, 'Terlambat'),
              stat('Denda belum dibayar (${d['unpaidFines']})',
                  'Rp${d['totalUnpaidAmount']}', Icons.payments, 'Denda'),
              const Padding(
                  padding: EdgeInsets.all(8),
                  child: Text('Peminjaman terakhir')),
              if (recent.isEmpty)
                const ListTile(title: Text('Belum ada peminjaman.')),
              for (final loan in recent)
                ListTile(
                  title: Text('${loan['borrower']}'),
                  subtitle: Text('${loan['bookTitle']}'.replaceAll('\n', ' ')),
                  trailing: Text(loan['status'] == 'dikembalikan'
                      ? 'Dikembalikan'
                      : overdueDays(loan['dueAt']) > 0
                          ? 'Terlambat ${overdueDays(loan['dueAt'])} hari'
                          : 'Dipinjam'),
                ),
            ]),
          );
        },
      );
}