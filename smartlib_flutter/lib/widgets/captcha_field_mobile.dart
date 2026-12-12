import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

class CaptchaField extends StatefulWidget {
  const CaptchaField({super.key, required this.onToken});
  final ValueChanged<String> onToken;
  @override
  State<CaptchaField> createState() => _CaptchaFieldState();
}

class _CaptchaFieldState extends State<CaptchaField> {
  static const siteKey = String.fromEnvironment('RECAPTCHA_SITE_KEY');
  late final WebViewController controller = WebViewController()
    ..setJavaScriptMode(JavaScriptMode.unrestricted)
    ..addJavaScriptChannel('Captcha',
        onMessageReceived: (m) => widget.onToken(m.message))
    ..loadHtmlString('''
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://www.google.com/recaptcha/api.js" async defer></script>
<script>
function ok(t){Captcha.postMessage(t)}
function expired(){Captcha.postMessage('')}
</script>
<div class="g-recaptcha" data-sitekey="$siteKey"
  data-callback="ok" data-expired-callback="expired"></div>
''', baseUrl: 'http://localhost');

  @override
  Widget build(BuildContext context) =>
      SizedBox(height: 480, child: WebViewWidget(controller: controller));
}