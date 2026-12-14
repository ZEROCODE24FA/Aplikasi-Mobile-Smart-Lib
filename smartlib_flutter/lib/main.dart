import 'package:flutter/material.dart';
import 'pages/home_page.dart';
import 'theme.dart';

void main() => runApp(MaterialApp(
      title: 'SmartLib UNS',
      theme: appTheme,
      home: const HomePage(),
    ));