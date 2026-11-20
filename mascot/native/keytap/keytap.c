#include <node_api.h>
#include <ApplicationServices/ApplicationServices.h>
#include <unistd.h>

// Posts Cmd+V from within this process. When loaded into the granted app (Brok), the event is
// trusted under the app's own Accessibility grant, with no child process to be re-attributed.
static napi_value PressCmdV(napi_env env, napi_callback_info info) {
  CGEventSourceRef src = CGEventSourceCreate(kCGEventSourceStateCombinedSessionState);
  CGKeyCode v = 9; // 'v'
  CGEventRef down = CGEventCreateKeyboardEvent(src, v, true);
  CGEventRef up = CGEventCreateKeyboardEvent(src, v, false);
  CGEventSetFlags(down, kCGEventFlagMaskCommand);
  CGEventSetFlags(up, kCGEventFlagMaskCommand);
  CGEventPost(kCGHIDEventTap, down);
  usleep(16000);
  CGEventPost(kCGHIDEventTap, up);
  if (down) CFRelease(down);
  if (up) CFRelease(up);
  if (src) CFRelease(src);
  napi_value r; napi_get_boolean(env, true, &r); return r;
}

static napi_value Trusted(napi_env env, napi_callback_info info) {
  napi_value r; napi_get_boolean(env, AXIsProcessTrusted(), &r); return r;
}

// Current global modifier flags. A state query (not an event tap), so it needs no Input Monitoring grant.
static napi_value Flags(napi_env env, napi_callback_info info) {
  CGEventFlags f = CGEventSourceFlagsState(kCGEventSourceStateCombinedSessionState);
  napi_value r; napi_create_double(env, (double)f, &r); return r;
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

// Delete backwards n times (for live self-correction).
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
  napi_create_function(env, NULL, 0, Flags, NULL, &fn);
  napi_set_named_property(env, exports, "flags", fn);
  napi_create_function(env, NULL, 0, TypeText, NULL, &fn);
  napi_set_named_property(env, exports, "typeText", fn);
  napi_create_function(env, NULL, 0, Backspace, NULL, &fn);
  napi_set_named_property(env, exports, "backspace", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
