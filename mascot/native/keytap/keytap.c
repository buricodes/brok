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

static napi_value Init(napi_env env, napi_value exports) {
  napi_value fn;
  napi_create_function(env, NULL, 0, PressCmdV, NULL, &fn);
  napi_set_named_property(env, exports, "pressCmdV", fn);
  napi_create_function(env, NULL, 0, Trusted, NULL, &fn);
  napi_set_named_property(env, exports, "trusted", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
