# Capacitor rules
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.NativePlugin public class *
-keep @com.getcapacitor.annotation.CapacitorPlugin public class *
-keepclassmembers class * {
  @com.getcapacitor.PluginMethod public *;
}

# Firebase rules
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }

# Preserve line numbers for better stack traces in release
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
