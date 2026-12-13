import 'package:flutter/material.dart';

const navy = Color(0xFF0F4C81);
const blue = Color(0xFF0288CB);
const yellow = Color(0xFFFACC15);

const brandGradient = LinearGradient(colors: [navy, blue]);

Color coverColor(String? name) => switch (name) {
      'cover-midnight' => const Color(0xFF1F2447),
      'cover-creative' => const Color(0xFFB3D1E6),
      'cover-grass' || 'cover-green' => const Color(0xFF2E6352),
      'cover-vanish' || 'cover-red' => const Color(0xFFE8837A),
      'cover-tomorrow' => const Color(0xFF85B9C4),
      'cover-purple' => const Color(0xFF51326E),
      'cover-orange' => const Color(0xFFBC542E),
      'cover-dark' => const Color(0xFF4A5165),
      _ => navy,
    };

final appTheme = ThemeData(
  colorScheme: ColorScheme.fromSeed(seedColor: navy).copyWith(
      primary: navy, secondaryContainer: const Color(0xFFD6ECFA)),
  scaffoldBackgroundColor: const Color(0xFFF4F7FB),
  appBarTheme: const AppBarTheme(
      backgroundColor: navy, foregroundColor: Colors.white),
  tabBarTheme: const TabBarThemeData(
      labelColor: Colors.white,
      unselectedLabelColor: Colors.white70,
      indicatorColor: yellow),
  cardTheme: const CardThemeData(color: Colors.white, elevation: 1),
  inputDecorationTheme: const InputDecorationTheme(
      filled: true, fillColor: Colors.white),
  chipTheme: const ChipThemeData(selectedColor: Color(0xFFD6ECFA)),
  floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: blue, foregroundColor: Colors.white),
);