import 'dart:convert';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'dart:typed_data';

class ApiException implements Exception {
  ApiException(this.message, [this.retryAfter = 0]);
  final String message;
  final int retryAfter;
  @override
  String toString() => message;
}

class Api {
  static const baseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: kIsWeb ? 'http://localhost:3001' : 'http://10.0.2.2:3001',
  );
  static const storage = FlutterSecureStorage();

  static Future<Map<String, dynamic>> send(
    String path, {
    Map? body,
    String? method,
  }) async {
    final request = http.Request(
      method ?? (body == null ? 'GET' : 'POST'),
      Uri.parse('$baseUrl$path'),
    );
    final tokenKey = path.startsWith('/api/admin') ? 'admin_token' : 'token';
    final token = await storage.read(key: tokenKey);
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    final res = await http.Response.fromStream(
      await request.send().timeout(const Duration(seconds: 20)),
    );
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      if ((res.statusCode == 401 || res.statusCode == 403) &&
          (path.startsWith('/api/user') || path.startsWith('/api/admin'))) {
        await storage.delete(key: tokenKey);
      }
      throw ApiException(
        data['message'] ?? 'Permintaan gagal.',
        (data['retryAfterSeconds'] as num?)?.ceil() ?? 0,
      );
    }
    return data;
  }

  static Future<Uint8List> getBytes(String path) async {
    final token = await storage.read(key: 'token');
    final res = await http.get(
      Uri.parse('$baseUrl$path'),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (res.statusCode >= 400) {
      throw ApiException(
        jsonDecode(res.body)['message'] ?? 'Gagal memuat PDF.',
      );
    }
    return res.bodyBytes;
  }

  static Future<void> uploadPdf(int bookId, Uint8List bytes) async {
    final token = await storage.read(key: 'admin_token');
    final res = await http
        .put(
          Uri.parse('$baseUrl/api/admin/books/$bookId/pdf'),
          headers: {
            'Authorization': 'Bearer $token',
            'Content-Type': 'application/pdf',
          },
          body: bytes,
        )
        .timeout(const Duration(minutes: 2));
    if (res.statusCode >= 400) {
      throw ApiException(
        jsonDecode(res.body)['message'] ?? 'Gagal mengunggah PDF.',
      );
    }
  }
}
