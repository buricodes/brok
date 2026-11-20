#include <node_api.h>
#include <ApplicationServices/ApplicationServices.h>
#include <unistd.h>

// Key events are posted from inside this process so they run under the app's own Accessibility grant.
static void PressCmd(CGKeyCode key) {
  CGEventSourceRef src = CGEventSourceCreate(kCGEventSourceStateCombinedSessionState);
  CGEventRef down = CGEventCreateKeyboardEvent(src, key, true);
  CGEventRef up = CGEventCreateKeyboardEvent(src, key, false);
  CGEventSetFlags(down, kCGEventFlagMaskCommand);
  CGEventSetFlags(up, kCGEventFlagMaskCommand);
  CGEventPost(kCGHIDEventTap, down);
  usleep(16000);
  CGEventPost(kCGHIDEventTap, up);
  if (down) CFRelease(down);
  if (up) CFRelease(up);
  if (src) CFRelease(src);
}
static napi_value PressCmdV(napi_env env, napi_callback_info info) { PressCmd(9); napi_value r; napi_get_boolean(env, true, &r); return r; }
static napi_value PressCmdC(napi_env env, napi_callback_info info) { PressCmd(8); napi_value r; napi_get_boolean(env, true, &r); return r; }

static napi_value Trusted(napi_env env, napi_callback_info info) {
  napi_value r; napi_get_boolean(env, AXIsProcessTrusted(), &r); return r;
}

static bool KeyDown(CGKeyCode k) { return CGEventSourceKeyState(kCGEventSourceStateHIDSystemState, k); }

static napi_value Mods(napi_env env, napi_callback_info info) {
  int m = 0;
  if (KeyDown(59) || KeyDown(62)) m |= 1;
  if (KeyDown(55) || KeyDown(54)) m |= 2;
  if (KeyDown(58) || KeyDown(61)) m |= 4;
  napi_value r; napi_create_int32(env, m, &r); return r;
}

static bool Copy(AXUIElementRef e, CFStringRef attr, CFTypeRef *out) {
  *out = NULL;
  return AXUIElementCopyAttributeValue(e, attr, out) == kAXErrorSuccess && *out;
}

static void PutStr(napi_env env, napi_value obj, const char *key, CFStringRef s, CFIndex from, CFIndex len) {
  UniChar *buf = (UniChar *)malloc((len + 1) * sizeof(UniChar));
  if (!buf) return;
  CFStringGetCharacters(s, CFRangeMake(from, len), buf);
  napi_value v;
  napi_create_string_utf16(env, (const char16_t *)buf, len, &v);
  napi_set_named_property(env, obj, key, v);
  free(buf);
}

static bool IsStr(CFTypeRef t) { return t && CFGetTypeID(t) == CFStringGetTypeID(); }

static napi_value FocusContext(napi_env env, napi_callback_info info) {
  napi_value out; napi_create_object(env, &out);
  AXUIElementRef sys = AXUIElementCreateSystemWide();
  AXUIElementSetMessagingTimeout(sys, 0.1);
  CFTypeRef app = NULL, win = NULL, el = NULL, title = NULL, role = NULL, sel = NULL, val = NULL, range = NULL;
  if (Copy(sys, kAXFocusedApplicationAttribute, &app)) {
    AXUIElementSetMessagingTimeout((AXUIElementRef)app, 0.1);
    AXUIElementSetAttributeValue((AXUIElementRef)app, CFSTR("AXManualAccessibility"), kCFBooleanTrue);
    if (Copy((AXUIElementRef)app, kAXFocusedWindowAttribute, &win) && Copy((AXUIElementRef)win, kAXTitleAttribute, &title) && IsStr(title))
      PutStr(env, out, "title", title, 0, CFStringGetLength(title) > 300 ? 300 : CFStringGetLength(title));
    if (Copy((AXUIElementRef)app, kAXFocusedUIElementAttribute, &el)) {
      Copy((AXUIElementRef)el, kAXRoleAttribute, &role);
      bool secure = IsStr(role) && CFStringCompare(role, CFSTR("AXSecureTextField"), 0) == kCFCompareEqualTo;
      if (!secure) {
        if (Copy((AXUIElementRef)el, kAXSelectedTextAttribute, &sel) && IsStr(sel) && CFStringGetLength(sel) > 0)
          PutStr(env, out, "selected", sel, 0, CFStringGetLength(sel) > 8000 ? 8000 : CFStringGetLength(sel));
        CFRange r;
        if (Copy((AXUIElementRef)el, kAXValueAttribute, &val) && IsStr(val) &&
            Copy((AXUIElementRef)el, kAXSelectedTextRangeAttribute, &range) && AXValueGetValue((AXValueRef)range, kAXValueCFRangeType, &r)) {
          CFIndex end = r.location > CFStringGetLength(val) ? CFStringGetLength(val) : r.location;
          CFIndex start = end > 1500 ? end - 1500 : 0;
          PutStr(env, out, "before", val, start, end - start);
        }
      }
    }
  }
  CFTypeRef all[] = { app, win, el, title, role, sel, val, range };
  for (int i = 0; i < 8; i++) if (all[i]) CFRelease(all[i]);
  CFRelease(sys);
  return out;
}

// Type a unicode string into the focused app as synthetic key events with no modifiers, so a physically
// held modifier (e.g. the dictation chord) can't turn the characters into shortcuts. Chunked for reliability.
static napi_value TypeText(napi_env env, napi_callback_info info) {
  size_t argc = 1; napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  napi_value undef; napi_get_undefined(env, &undef);
  if (argc < 1) return undef;
  size_t len = 0;
  if (napi_get_value_string_utf16(env, argv[0], NULL, 0, &len) != napi_ok || len == 0) return undef;
  uint16_t *buf = (uint16_t *)malloc((len + 1) * sizeof(uint16_t));
  if (!buf) return undef;
  napi_get_value_string_utf16(env, argv[0], (char16_t *)buf, len + 1, &len);
  CGEventSourceRef src = CGEventSourceCreate(kCGEventSourceStateCombinedSessionState);
  for (size_t off = 0; off < len; off += 16) {
    UniCharCount n = (len - off) < 16 ? (len - off) : 16;
    CGEventRef d = CGEventCreateKeyboardEvent(src, 0, true);
    CGEventSetFlags(d, 0);
    CGEventKeyboardSetUnicodeString(d, n, (const UniChar *)(buf + off));
    CGEventPost(kCGHIDEventTap, d);
    CGEventRef u = CGEventCreateKeyboardEvent(src, 0, false);
    CGEventSetFlags(u, 0);
    CGEventKeyboardSetUnicodeString(u, n, (const UniChar *)(buf + off));
    CGEventPost(kCGHIDEventTap, u);
    CFRelease(d); CFRelease(u);
  }
  if (src) CFRelease(src);
  free(buf);
  return undef;
}

static napi_value Backspace(napi_env env, napi_callback_info info) {
  size_t argc = 1; napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  int32_t n = 0; if (argc >= 1) napi_get_value_int32(env, argv[0], &n);
  if (n > 2000) n = 2000;
  CGEventSourceRef src = CGEventSourceCreate(kCGEventSourceStateCombinedSessionState);
  for (int32_t i = 0; i < n; i++) {
    CGEventRef d = CGEventCreateKeyboardEvent(src, 51, true); CGEventSetFlags(d, 0); CGEventPost(kCGHIDEventTap, d); CFRelease(d);
    CGEventRef u = CGEventCreateKeyboardEvent(src, 51, false); CGEventSetFlags(u, 0); CGEventPost(kCGHIDEventTap, u); CFRelease(u);
  }
  if (src) CFRelease(src);
  napi_value undef; napi_get_undefined(env, &undef); return undef;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value fn;
  napi_create_function(env, NULL, 0, PressCmdV, NULL, &fn);
  napi_set_named_property(env, exports, "pressCmdV", fn);
  napi_create_function(env, NULL, 0, Trusted, NULL, &fn);
  napi_set_named_property(env, exports, "trusted", fn);
  napi_create_function(env, NULL, 0, PressCmdC, NULL, &fn);
  napi_set_named_property(env, exports, "pressCmdC", fn);
  napi_create_function(env, NULL, 0, Mods, NULL, &fn);
  napi_set_named_property(env, exports, "mods", fn);
  napi_create_function(env, NULL, 0, FocusContext, NULL, &fn);
  napi_set_named_property(env, exports, "focusContext", fn);
  napi_create_function(env, NULL, 0, TypeText, NULL, &fn);
  napi_set_named_property(env, exports, "typeText", fn);
  napi_create_function(env, NULL, 0, Backspace, NULL, &fn);
  napi_set_named_property(env, exports, "backspace", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
