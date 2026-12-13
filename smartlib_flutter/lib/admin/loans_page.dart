import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../config/library_config.dart';
import '../services/api.dart';
import 'admin_utils.dart';

class LoansPage extends StatefulWidget {
  const LoansPage({super.key, this.overdueOnly = false});
  final bool overdueOnly;
  @override
  State<LoansPage> createState() => _LoansPageState();
}

class _LoansPageState extends State<LoansPage> {
  late String filter = widget.overdueOnly ? 'Terlambat' : 'Semua';
  late Future<List> data = load();
  String query = '';
  bool busy = false;

  Future<List> load() => fetchAll(
      '/api/admin/loans?status=${filter == 'Menunggu diambil' ? 'menunggu_pengambilan' : 'dipinjam'}',
      'loans');

  void reload() => setState(() {
        data = load();
      });

  Future<void> update(Map loan, String action, String question) async {
    if (busy || !await confirm(context, question)) return;
    setState(() => busy = true);
    try {
      final result = await Api.send('/api/admin/loans/${loan['id']}/$action',
          method: 'PUT', body: {});
      if (mounted) {
        notify(context, '${result['message'] ?? 'Berhasil.'}');
        reload();
      }
    } catch (e) {
      if (mounted) notify(context, '$e');
    }
    if (mounted) setState(() => busy = false);
  }

  bool matches(Map l) {
    final late = overdueDays(l['dueAt']);
    final due = DateTime.tryParse('${l['dueAt']}');
    final now = DateTime.now();
    final soon = due != null &&
        late == 0 &&
        due.difference(DateTime(now.year, now.month, now.day)).inDays <= 3;
    if (filter == 'Terlambat' && late == 0) return false;
    if (filter == 'Segera' && !soon) return false;
    return '${l['borrower']} ${l['bookTitle']} ${l['libraryCard']} ${l['pickupCode'] ?? ''}'
        .replaceAll('\n', ' ')
        .toLowerCase()
        .contains(query);
  }

  Future<void> open(Uri uri) async {
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) &&
        mounted) {
      notify(context, 'Aplikasi tidak dapat dibuka.');
    }
  }

  Widget card(Map l) {
    final waiting = filter == 'Menunggu diambil';
    final title = '${l['bookTitle']}'.replaceAll('\n', ' ');
    final late = waiting ? 0 : overdueDays(l['dueAt']);
    final message =
        'Halo ${l['borrower']}, kami dari Perpustakaan SmartLib UNS mengingatkan bahwa buku "$title" telah terlambat $late hari. Mohon segera dikembalikan. Terima kasih.';
    var phone = '${l['phone'] ?? ''}'.replaceAll(RegExp(r'\D'), '');
    if (phone.startsWith('0')) phone = '62${phone.substring(1)}';
    return Card(
      child: Column(children: [
        ListTile(
          title: Text('${l['borrower']} · ${l['libraryCard'] ?? '-'}'),
          subtitle: Text(waiting
              ? '$title\nKode: ${l['pickupCode']}'
              : '$title\nJatuh tempo ${l['dueAt']}${late > 0 ? '\nTerlambat $late hari · estimasi Rp${late * finePerDay}' : ''}'),
        ),
        Wrap(spacing: 8, children: [
          if (widget.overdueOnly) ...[
            if (phone.isNotEmpty)
              TextButton(
                  onPressed: () => open(
                      Uri.https('wa.me', '/$phone', {'text': message})),
                  child: const Text('WhatsApp')),
            TextButton(
                onPressed: () => open(Uri.parse(
                    'mailto:${l['email']}?subject=${Uri.encodeComponent('Pengingat Pengembalian Buku')}&body=${Uri.encodeComponent(message)}')),
                child: const Text('Email')),
            TextButton(
                onPressed: () async {
                  await Clipboard.setData(ClipboardData(text: message));
                  if (mounted) notify(context, 'Pesan tersalin.');
                },
                child: const Text('Salin')),
          ],
          FilledButton(
              onPressed: busy
                  ? null
                  : () => waiting
                      ? update(l, 'pickup', 'Buku "$title" sudah diambil?')
                      : update(l, 'return', 'Kembalikan "$title"?'),
              child: Text(waiting ? 'Konfirmasi diambil' : 'Kembalikan')),
        ]),
        const SizedBox(height: 8),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        if (!widget.overdueOnly)
          Wrap(spacing: 8, children: [
            for (final f in ['Semua', 'Terlambat', 'Segera', 'Menunggu diambil'])
              ChoiceChip(
                  label: Text(f),
                  selected: filter == f,
                  onSelected: (_) {
                    filter = f;
                    reload();
                  }),
          ]),
        TextField(
            decoration: const InputDecoration(
                hintText: 'Cari peminjam, buku, atau kartu',
                prefixIcon: Icon(Icons.search)),
            onChanged: (v) => setState(() => query = v.toLowerCase())),
        Expanded(
          child: FutureBuilder(
            future: data,
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snap.hasError) return Center(child: Text('${snap.error}'));
              final list = snap.data!.where((l) => matches(l)).toList();
              return list.isEmpty
                  ? const Center(child: Text('Tidak ada data.'))
                  : ListView(children: [for (final l in list) card(l)]);
            },
          ),
        ),
      ]);
}