# Scrappy Dog keeps WebView + ads symbols for debug clarity.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
