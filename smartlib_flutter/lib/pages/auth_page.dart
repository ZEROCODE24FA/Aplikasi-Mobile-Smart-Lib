import 'dart:async';

import 'package:flutter/material.dart';

import '../services/api.dart';
import '../widgets/captcha_field.dart';
import '../admin/admin_login_page.dart';

class AuthPage extends StatefulWidget {
  const AuthPage({super.key});
  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> {
  final fields = {
    for (final k in [
      'firstName',
      'lastName',
      'phone',
      'email',
      'password',
      'code',
    ])
      k: TextEditingController(),
  };
  bool register = false, busy = false;
  String captcha = '', error = '';
  String? challengeId;
  int captchaVersion = 0, locked = 0;
  Timer? timer;

  @override
  void dispose() {
    timer?.cancel();
    for (final c in fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  void startLock(int seconds) {
    timer?.cancel();
    locked = seconds;
    timer = Timer.periodic(const Duration(seconds: 1), (t) {
      setState(() => locked--);
      if (locked <= 0) t.cancel();
    });
  }

  void resetCaptcha() {
    captcha = '';
    captchaVersion++;
  }

  Future<void> submit() async {
    if (challengeId == null && captcha.isEmpty) {
      setState(() => error = 'Centang reCAPTCHA terlebih dahulu.');
      return;
    }
    setState(() {
      busy = true;
      error = '';
    });
    try {
      if (challengeId == null) {
        final keys = register
            ? ['firstName', 'lastName', 'phone', 'email', 'password']
            : ['email', 'password'];
        final data = await Api.send(
          '/api/auth/${register ? 'register' : 'login'}',
          body: {
            for (final k in keys) k: fields[k]!.text,
            'captchaToken': captcha,
          },
        );
        challengeId = data['challengeId'];
        resetCaptcha();
      } else {
        final data = await Api.send(
          '/api/auth/login/verify-otp',
          body: {'challengeId': challengeId, 'code': fields['code']!.text},
        );
        await Api.storage.write(key: 'token', value: data['token']);
        if (mounted) Navigator.pop(context);
      }
    } catch (e) {
      error = e is ApiException ? e.message : 'Tidak dapat menghubungi server.';
      if (e is ApiException && e.retryAfter > 0) startLock(e.retryAfter);
      if (challengeId == null) resetCaptcha();
    }
    if (mounted) setState(() => busy = false);
  }

  Widget input(String key, String label, {bool secret = false}) => TextField(
    controller: fields[key],
    obscureText: secret,
    decoration: InputDecoration(labelText: label),
  );

  @override
  Widget build(BuildContext context) {
    final otp = challengeId != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          otp
              ? 'Verifikasi OTP'
              : register
              ? 'Daftar'
              : 'Masuk',
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            if (otp)
              input('code', 'Kode 6 digit')
            else ...[
              if (register) ...[
                input('firstName', 'Nama depan'),
                input('lastName', 'Nama belakang'),
                input('phone', 'Nomor telepon'),
              ],
              input('email', 'Email'),
              input('password', 'Kata sandi', secret: true),
              CaptchaField(
                key: ValueKey(captchaVersion),
                onToken: (t) => captcha = t,
              ),
            ],
            if (error.isNotEmpty)
              Text(error, style: const TextStyle(color: Colors.red)),
            FilledButton(
              onPressed: busy || (!register && locked > 0) ? null : submit,
              child: Text(
                locked > 0 && !register
                    ? 'Terkunci $locked detik'
                    : otp
                    ? 'Verifikasi'
                    : 'Lanjut',
              ),
            ),
            TextButton(
              onPressed: busy
                  ? null
                  : () => setState(() {
                      if (!otp) register = !register;
                      challengeId = null;
                      error = '';
                      resetCaptcha();
                    }),
              child: Text(
                otp
                    ? 'Kembali'
                    : register
                    ? 'Sudah punya akun'
                    : 'Buat akun',
              ),
            ),
            if (!otp)
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const AdminLoginPage()),
                ),
                child: const Text('Masuk sebagai admin'),
              ),
          ],
        ),
      ),
    );
  }
}
