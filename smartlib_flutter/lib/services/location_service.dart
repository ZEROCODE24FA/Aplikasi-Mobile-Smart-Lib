import 'dart:convert';
import 'package:geolocator/geolocator.dart';
import 'api.dart';

const _key = 'last_location';

/// Meminta izin, membaca lokasi, lalu menyimpannya di perangkat.
Future<String> saveCurrentLocation() async {
  if (!await Geolocator.isLocationServiceEnabled()) {
    return 'Aktifkan GPS atau layanan lokasi terlebih dahulu.';
  }
  var permission = await Geolocator.checkPermission();
  if (permission == LocationPermission.denied) {
    permission = await Geolocator.requestPermission();
  }
  if (permission == LocationPermission.denied ||
      permission == LocationPermission.deniedForever) {
    return 'Izin lokasi ditolak.';
  }
  try {
    final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.high,
            timeLimit: Duration(seconds: 20)));
    await Api.storage.write(
        key: _key,
        value: jsonEncode({
          'latitude': position.latitude,
          'longitude': position.longitude,
          'savedAt': DateTime.now().toIso8601String(),
        }));
    return 'Lokasi tersimpan.';
  } catch (e) {
    return 'Lokasi belum bisa dibaca. Coba lagi.';
  }
}

Future<String> savedLocationText() async {
  final raw = await Api.storage.read(key: _key);
  if (raw == null) return 'Belum ada lokasi tersimpan.';
  final data = jsonDecode(raw);
  return 'Latitude: ${data['latitude']}\nLongitude: ${data['longitude']}\nDisimpan: ${'${data['savedAt']}'.substring(0, 16).replaceAll('T', ' ')}';
}

Future<void> deleteLocation() => Api.storage.delete(key: _key);