import 'dart:io' show Platform;
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';

class DeviceEnvironment {
  static Future<Map<String, dynamic>> collect() async {
    final info = await PackageInfo.fromPlatform();
    final window = ui.PlatformDispatcher.instance.views.first;
    final size = window.physicalSize / window.devicePixelRatio;

    return {
      'platform': _platformName(),
      'os_version': Platform.operatingSystemVersion,
      'app_version': info.version,
      'app_build': info.buildNumber,
      'app_package': info.packageName,
      'screen': '${size.width.round()}x${size.height.round()}',
      'locale': ui.PlatformDispatcher.instance.locale.toString(),
    };
  }

  static String _platformName() {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    if (Platform.isMacOS) return 'macos';
    if (Platform.isLinux) return 'linux';
    if (Platform.isWindows) return 'windows';
    return 'unknown';
  }
}
