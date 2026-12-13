import 'package:flutter/material.dart';
import '../services/api.dart';
import 'admin_utils.dart';

class FinesPage extends StatefulWidget {
  const FinesPage({super.key});
  @override
  State<FinesPage> createState() => _FinesPageState();
}

class _FinesPageState extends State<FinesPage> {
  String status = 'semua';
  late Future<List> data = load();

  Future<List> load() => fetchAll(
      '/api/admin/fines${status == 'semua' ? '' : '?status=$status'}', 'fines');

  void reload() => setState(() {
        data = load();
      });

  Future<void> pay(Map fine) async {
    if (!await confirm(context,
        'Tandai denda ${fine['borrower']} Rp${fine['amount']} lunas?')) {
      return;
    }
    try {
      await Api.send('/api/admin/fines/${fine['id']}/pay', method: 'PUT');
      if (mounted) reload();
    } catch (e) {
      if (mounted) notify(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        Wrap(spacing: 8, children: [
          for (final s in const {
            'semua': 'Semua',
            'belum_bayar': 'Belum dibayar',
            'lunas': 'Lunas'
          }.entries)
            ChoiceChip(
                label: Text(s.value),
                selected: status == s.key,
                onSelected: (_) {
                  status = s.key;
                  reload();
                }),
        ]),
        Expanded(
          child: FutureBuilder(
            future: data,
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snap.hasError) return Center(child: Text('${snap.error}'));
              if (snap.data!.isEmpty) {
                return const Center(child: Text('Belum ada data denda.'));
              }
              return ListView(children: [
                for (final f in snap.data!)
                  ListTile(
                    title: Text('${f['borrower']} · Rp${f['amount']}'),
                    subtitle: Text(
                        '${'${f['bookTitle']}'.replaceAll('\n', ' ')}\nTerlambat ${f['daysLate']} hari${f['paidAt'] == null ? '' : ' · dibayar ${f['paidAt']}'}'),
                    trailing: f['status'] == 'lunas'
                        ? const Text('Lunas')
                        : FilledButton(
                            onPressed: () => pay(f),
                            child: const Text('Lunasi')),
                  ),
              ]);
            },
          ),
        ),
      ]);
}