import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'fuel_qr_confirmation_screen.dart';

class FuelQrScannerScreen extends StatefulWidget {
  const FuelQrScannerScreen({super.key});

  @override
  State<FuelQrScannerScreen> createState() => _FuelQrScannerScreenState();
}

class _FuelQrScannerScreenState extends State<FuelQrScannerScreen> {
  bool hasScanned = false;

  void handleQr(String? value) {
    if (value == null || value.isEmpty || hasScanned) return;

    setState(() {
      hasScanned = true;
    });

    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (_) => FuelQrConfirmationScreen(
          fuelRequestId: value.trim(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Scan Fuel QR"),
      ),

      // CHANGED: Replaced plain MobileScanner with a Stack to add overlay
      body: Stack(
        children: [
          // ⭐ Camera feed (unchanged)
          MobileScanner(
            onDetect: (capture) {
              final barcode = capture.barcodes.first;
              handleQr(barcode.rawValue);
            },
          ),

          // ⭐ NEW: Dimmed background + scanning frame overlay
          const QRScannerOverlay(),

          // ⭐ NEW: Instruction text
          Positioned(
            bottom: 40,
            left: 0,
            right: 0,
            child: Text(
              "Align QR code inside the frame",
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Colors.white,
                fontSize: 16,
                shadows: [
                  Shadow(
                    blurRadius: 4,
                    color: Colors.black,
                  )
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

///  NEW WIDGET: Overlay that draws the frame + dim background
class QRScannerOverlay extends StatelessWidget {
  const QRScannerOverlay({super.key});

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: QRScannerOverlayPainter(),
      child: Container(),
    );
  }
}

///  NEW PAINTER: Draws the white frame box
class QRScannerOverlayPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    // Dim the background
    final backgroundPaint = Paint()
      ..color = Colors.black.withOpacity(0.5);

    canvas.drawRect(
      Rect.fromLTWH(0, 0, size.width, size.height),
      backgroundPaint,
    );

    // Frame rectangle
    final frameWidth = size.width * 0.70;
    final frameHeight = size.height * 0.35;

    final left = (size.width - frameWidth) / 2;
    final top = (size.height - frameHeight) / 2;

    final rect = Rect.fromLTWH(left, top, frameWidth, frameHeight);

    // Clear the inside of the frame (transparent)
    canvas.drawRect(
      rect,
      Paint()..blendMode = BlendMode.clear,
    );

    // Draw white border
    final borderPaint = Paint()
      ..color = Colors.white
      ..strokeWidth = 4
      ..style = PaintingStyle.stroke;

    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, const Radius.circular(12)),
      borderPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
