import 'dart:convert';
import 'package:flutter/material.dart';
import '../services/api.dart';

const types = {
  '': 'Semua jenis',
  'AUTH_SUCCESS': 'Login/registrasi berhasil',
  'AUTH_FAILURE': 'Gagal autentikasi',
  'ACCESS_DENIED': 'Akses ditolak',
  'RATE_LIMITED': 'Rate limit',
  'SUSPICIOUS_REQUEST': 'Request mencurigakan',
  'ADMIN_ACTION': 'Aksi admin',
  'SERVER_ERROR': 'Error sistem',
};

class LogsPage extends StatefulWidget {
  const LogsPage({super.key});
  @override
  State<LogsPage> createState() => _LogsPageState();
}

class _LogsPageState extends State<LogsPage> {
  String level = '', type = '', query = '';
  int page = 1;
  late Future<List<Map<String, dynamic>>> data = load();

  Future<List<Map<String, dynamic>>> load() {
    final params = Uri(queryParameters: {
      'page': '$page',
      'pageSize': '25',
      'level': level,
      'type': type,
      'q': query,
    }).query;
    return Future.wait([
      Api.send('/api/admin/logs?$params'),
      Api.send('/api/admin/logs/stats'),
    ]);
  }

  void reload([int toPage = 1]) => setState(() {
        page = toPage;
        data = load();
      });

  Widget pick(String value, Map<String, String> items,
          ValueChanged<String> set) =>
      DropdownButton<String>(
        value: value,
        items: [
          for (final e in items.entries)
            DropdownMenuItem(value: e.key, child: Text(e.value))
        ],
        onChanged: (v) {
          set(v!);
          reload();
        },
      );

  Widget entry(Map log) => ExpansionTile(
        leading: Icon(
            log['level'] == 'error'
                ? Icons.error
                : log['level'] == 'warn'
                    ? Icons.warning
                    : Icons.info,
            color: log['level'] == 'error'
                ? Colors.red
                : log['level'] == 'warn'
                    ? Colors.orange
                    : Colors.blue),
        title: Text('${log['message']}'),
        subtitle: Text(
            '${DateTime.parse(log['createdAt']).toLocal().toString().substring(0, 19)}\n${types[log['type']] ?? log['type']} · ${log['actorEmail'] ?? log['actorType']} · ${log['ip'] ?? '-'}'),
        childrenPadding: const EdgeInsets.all(16),
        children: [
          SelectableText(
              '${log['method'] ?? '-'} ${log['path'] ?? ''} → ${log['status'] ?? '-'}\n${log['userAgent'] ?? '-'}\n${log['details'] == null ? '' : const JsonEncoder.withIndent('  ').convert(log['details'])}'),
        ],
      );

  @override
  Widget build(BuildContext context) => FutureBuilder(
        future: data,
        builder: (context, snap) {
          final ready = snap.connectionState == ConnectionState.done;
          final logs = ready && snap.hasData ? snap.data![0] : null;
          final stats = ready && snap.hasData ? snap.data![1]['stats'] : null;
          final pages = logs == null
              ? 1
              : ((logs['total'] as int) / 25).ceil().clamp(1, 1 << 30);
          return ListView(children: [
            Wrap(spacing: 12, alignment: WrapAlignment.center, children: [
              pick(level, const {
                '': 'Semua level',
                'info': 'Info',
                'warn': 'Warn',
                'error': 'Error'
              }, (v) => level = v),
              pick(type, types, (v) => type = v),
              IconButton(
                  onPressed: () => reload(page),
                  icon: const Icon(Icons.refresh)),
            ]),
            TextFormField(
                initialValue: query,
                decoration: const InputDecoration(
                    hintText: 'Cari pesan, email, IP, atau path (Enter)',
                    prefixIcon: Icon(Icons.search)),
                onFieldSubmitted: (v) {
                  query = v.trim();
                  reload();
                }),
            if (!ready) const LinearProgressIndicator(),
            if (ready && snap.hasError)
              Center(child: Text('${snap.error}')),
            if (stats != null) ...[
              ListTile(
                  title: Text(
                      '24 jam: ${stats['last24h']} log · Gagal login: ${stats['byType']['AUTH_FAILURE'] ?? 0} · Mencurigakan: ${stats['byType']['SUSPICIOUS_REQUEST'] ?? 0} · Error: ${stats['byLevel']['error'] ?? 0}')),
              if ((stats['topFailedIps'] as List).isNotEmpty)
                ListTile(
                    title: const Text('IP gagal login terbanyak'),
                    subtitle: Text([
                      for (final ip in stats['topFailedIps'])
                        '${ip['ip']} (${ip['total']}x)'
                    ].join(', '))),
            ],
            if (logs != null) ...[
              for (final log in logs['logs']) entry(log),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                IconButton(
                    onPressed: page > 1 ? () => reload(page - 1) : null,
                    icon: const Icon(Icons.chevron_left)),
                Text('Halaman $page dari $pages'),
                IconButton(
                    onPressed: page < pages ? () => reload(page + 1) : null,
                    icon: const Icon(Icons.chevron_right)),
              ]),
            ],
          ]);
        },
      );
}