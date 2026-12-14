import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:pdfrx/pdfrx.dart';
import '../services/api.dart';

class ReaderPage extends StatefulWidget {
  const ReaderPage({super.key, required this.id, required this.title});
  final int id;
  final String title;
  @override
  State<ReaderPage> createState() => _ReaderPageState();
}

class _ReaderPageState extends State<ReaderPage> {
  late final Future<(Uint8List, int)> data = load();
  Timer? timer;
  int page = 1, total = 0;

  Future<(Uint8List, int)> load() async {
    final bytes = await Api.getBytes('/api/books/${widget.id}/pdf');
    final result = await Api.send('/api/user/reading-progress');
    for (final p in result['progress']) {
      if (p['bookId'] == widget.id) page = p['currentPage'];
    }
    return (bytes, page);
  }

  Future<void> save() async {
    if (total == 0) return;
    try {
      await Api.send('/api/user/reading-progress/${widget.id}',
          method: 'PUT', body: {'currentPage': page, 'totalPages': total});
    } catch (e) {
      debugPrint('Gagal menyimpan progres: $e');
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    save();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: FutureBuilder(
          future: data,
          builder: (context, snap) {
            if (snap.hasError) return Center(child: Text('${snap.error}'));
            if (!snap.hasData) {
              return const Center(child: CircularProgressIndicator());
            }
            final (bytes, start) = snap.data!;
            return PdfViewer.data(
              bytes,
              sourceName: 'ebook-${widget.id}',
              initialPageNumber: start,
              params: PdfViewerParams(
                onViewerReady: (document, controller) {
                  total = document.pages.length;
                  save();
                },
                onPageChanged: (number) {
                  if (number == null) return;
                  page = number;
                  timer?.cancel();
                  timer = Timer(const Duration(seconds: 1), save);
                },
              ),
            );
          },
        ),
      );
}