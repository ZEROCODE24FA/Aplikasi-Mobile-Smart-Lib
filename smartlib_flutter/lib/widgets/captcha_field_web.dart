import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'package:flutter/material.dart';
import 'package:web/web.dart' as web;

@JS('grecaptcha.render')
external void _render(web.HTMLElement element, JSObject options);

class CaptchaField extends StatefulWidget {
  const CaptchaField({super.key, required this.onToken});
  final ValueChanged<String> onToken;
  @override
  State<CaptchaField> createState() => _CaptchaFieldState();
}

class _CaptchaFieldState extends State<CaptchaField> {
  static const siteKey = String.fromEnvironment('RECAPTCHA_SITE_KEY');

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 304,
        height: 80,
        child: HtmlElementView.fromTagName(
          tagName: 'div',
          onElementCreated: (element) {
            final options = JSObject();
            options['sitekey'] = siteKey.toJS;
            options['callback'] =
                ((JSString token) => widget.onToken(token.toDart)).toJS;
            options['expired-callback'] = (() => widget.onToken('')).toJS;
            _render(element as web.HTMLElement, options);
          },
        ),
      );
}