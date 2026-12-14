import 'package:flutter/material.dart';
import 'pages/home_page.dart';

void main() => runApp(MaterialApp(
      title: 'SmartLib UNS',
      theme: ThemeData(colorSchemeSeed: const Color(0xFF0F4C81)),
      home: const HomePage(),
    ));