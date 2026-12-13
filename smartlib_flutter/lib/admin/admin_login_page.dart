import 'package:flutter/material.dart';
import '../services/api.dart';
import 'admin_home_page.dart';

class AdminLoginPage extends StatefulWidget {
  const AdminLoginPage({super.key});
  @override
  State<AdminLoginPage> createState() => _AdminLoginPageState();
}

class _AdminLoginPageState extends State<AdminLoginPage> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool busy = false, hidden = true;
  String error = '';

  @override
  void initState() {
    super.initState();
    checkSession();
  }

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  void openHome(Map admin) => Navigator.pushReplacement(context,
      MaterialPageRoute(builder: (_) => AdminHomePage(admin: admin)));

  Future<void> checkSession() async {
    if (await Api.storage.read(key: 'admin_token') == null) return;
    try {
      final data = await Api.send('/api/admin/me');
      if (mounted) openHome(data['admin']);
    } catch (e) {
      debugPrint('Sesi admin tidak dipakai: $e');
    }
  }

  Future<void> submit() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      final data = await Api.send('/api/admin/login',
          body: {'email': email.text.trim(), 'password': password.text});
      await Api.storage.write(key: 'admin_token', value: data['token']);
      if (mounted) openHome(data['admin']);
    } catch (e) {
      if (mounted) {
        setState(() => error =
            e is ApiException ? e.message : 'Tidak dapat menghubungi server.');
      }
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Login Admin')),
        body: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.all(16),
                children: [
                  TextField(
                      controller: email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(labelText: 'Email admin')),
                  TextField(
                    controller: password,
                    obscureText: hidden,
                    onSubmitted: (_) => submit(),
                    decoration: InputDecoration(
                        labelText: 'Kata sandi',
                        suffixIcon: IconButton(
                            icon: Icon(hidden
                                ? Icons.visibility
                                : Icons.visibility_off),
                            onPressed: () => setState(() => hidden = !hidden))),
                  ),
                  const SizedBox(height: 16),
                  if (error.isNotEmpty)
                    Text(error, style: const TextStyle(color: Colors.red)),
                  FilledButton(
                      onPressed: busy ? null : submit,
                      child: Text(busy ? 'Memeriksa...' : 'Masuk')),
                ]),
          ),
        ),
      );
}