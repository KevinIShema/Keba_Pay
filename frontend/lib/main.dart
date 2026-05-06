import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'features/home/home_screen.dart';

void main() {
  runApp(
    const ProviderScope(
      child: KebaPayApp(),
    ),
  );
}

class KebaPayApp extends StatelessWidget {
  const KebaPayApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Keba Pay',
      home: const HomeScreen(),
    );
  }
}