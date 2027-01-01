#import "hands.h"
#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#import <Carbon/Carbon.h>
#include <atomic>
#include <mutex>
#include <unistd.h>

static const int64_t kBrokTag = 0x42524f4b;
static const NSUInteger kMaxNodes = 7000, kMaxItems = 450;
static const double kTreeSeconds = 1.8;

static std::mutex gLock;
static NSArray *gElements = nil;
static NSArray *gSpots = nil;
static std::atomic<int> gClicks{0}, gKeys{0}, gEscapes{0};
static std::atomic<double> gLastMove{0};
static std::atomic<double> gLastUser{0}, gClickX{0}, gClickY{0};
static std::atomic<int> gClickSeq{0};
static std::atomic<double> gScrollX{0}, gScrollY{0}, gScrollAtX{0}, gScrollAtY{0};
static std::atomic<int> gRoughScrolls{0};
static id gMonitor = nil;
static BOOL interrupted() { return gEscapes.load() || gClicks.load() || gKeys.load(); }

static NSString *text(id v) { return [v isKindOfClass:[NSString class]] ? v : @""; }
static NSString *clipped(NSString *s, NSUInteger n) {
  s = [[s componentsSeparatedByCharactersInSet:NSCharacterSet.newlineCharacterSet] componentsJoinedByString:@" "];
  s = [s stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
  return s.length > n ? [[s substringToIndex:[s rangeOfComposedCharacterSequenceAtIndex:n].location] stringByAppendingString:@"…"] : s;
}

#pragma mark reading the window

static NSArray *attributes() {
  static NSArray *list = @[ @"AXRole", @"AXSubrole", @"AXTitle", @"AXDescription", @"AXValue", @"AXPosition", @"AXSize", @"AXChildren", @"AXEnabled", @"AXFocused", @"AXPlaceholderValue", @"AXSelected" ];
  return list;
}

static NSArray *readAll(AXUIElementRef el) {
  CFArrayRef out = NULL;
  if (AXUIElementCopyMultipleAttributeValues(el, (__bridge CFArrayRef)attributes(), (AXCopyMultipleAttributeOptions)0, &out) != kAXErrorSuccess || !out) return nil;
  return CFBridgingRelease(out);
}

static id attribute(AXUIElementRef el, NSString *name) {
  CFTypeRef v = NULL;
  return AXUIElementCopyAttributeValue(el, (__bridge CFStringRef)name, &v) == kAXErrorSuccess && v ? CFBridgingRelease(v) : nil;
}

static BOOL frameFrom(id position, id size, CGRect *out) {
  CGPoint p; CGSize s;
  if (!position || !size || CFGetTypeID((__bridge CFTypeRef)position) != AXValueGetTypeID() || CFGetTypeID((__bridge CFTypeRef)size) != AXValueGetTypeID()) return NO;
  if (!AXValueGetValue((__bridge AXValueRef)position, kAXValueTypeCGPoint, &p) || !AXValueGetValue((__bridge AXValueRef)size, kAXValueTypeCGSize, &s)) return NO;
  if (!isfinite(p.x) || !isfinite(p.y) || !isfinite(s.width) || !isfinite(s.height)) return NO;
  *out = CGRectMake(p.x, p.y, s.width, s.height);
  return YES;
}

static BOOL frameOf(AXUIElementRef el, CGRect *r) { return frameFrom(attribute(el, @"AXPosition"), attribute(el, @"AXSize"), r); }

static id gOwn = nil, gOwnField = nil, gUserWindow = nil;
static pid_t gOwnPid = 0;
static NSArray *gKnownWindows = @[];

static BOOL isAlive(id win) { return win && text(attribute((__bridge AXUIElementRef)win, @"AXRole")).length > 0; }
static BOOL isSame(id one, id other) { return one && other && CFEqual((__bridge CFTypeRef)one, (__bridge CFTypeRef)other); }
static BOOL isPage(id win) {
  NSString *kind = text(attribute((__bridge AXUIElementRef)win, @"AXSubrole"));
  return [kind isEqualToString:@"AXStandardWindow"] || [kind isEqualToString:@"AXDialog"];
}
static CGDirectDisplayID displayUnder(id win) {
  CGRect r; CGDirectDisplayID found = 0; uint32_t count = 0;
  if (frameOf((__bridge AXUIElementRef)win, &r)) CGGetDisplaysWithPoint(CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r)), 1, &found, &count);
  return count ? found : 0;
}
static id ownWindow(AXUIElementRef app, pid_t pid) {
  if (!gOwn || pid != gOwnPid) return nil;
  CGDirectDisplayID place = displayUnder(gOwn);
  for (id win in attribute(app, @"AXWindows") ?: @[]) {
    if ([gKnownWindows containsObject:win]) continue;
    gKnownWindows = [gKnownWindows arrayByAddingObject:win];
    if (place && isPage(win) && displayUnder(win) == place) { gOwn = win; gOwnField = nil; }
  }
  return isAlive(gOwn) ? gOwn : nil;
}
static id windowOf(AXUIElementRef app, pid_t pid) {
  return ownWindow(app, pid) ?: attribute(app, @"AXFocusedWindow") ?: attribute(app, @"AXMainWindow") ?: [attribute(app, @"AXWindows") firstObject];
}
static BOOL isAside(AXUIElementRef app, pid_t pid) {
  id own = ownWindow(app, pid);
  return own && !isSame(own, attribute(app, @"AXFocusedWindow"));
}

static NSSet *controlRoles() {
  static NSSet *roles = [NSSet setWithArray:@[ @"AXButton", @"AXLink", @"AXTextField", @"AXTextArea", @"AXSearchField", @"AXCheckBox", @"AXRadioButton", @"AXPopUpButton", @"AXMenuButton", @"AXComboBox", @"AXSlider", @"AXMenuItem", @"AXMenuBarItem", @"AXDisclosureTriangle", @"AXIncrementor", @"AXRow", @"AXTab", @"AXSwitch" ]];
  return roles;
}
static NSSet *clipRoles() {
  static NSSet *roles = [NSSet setWithArray:@[ @"AXScrollArea", @"AXWebArea", @"AXWindow", @"AXSheet" ]];
  return roles;
}

static BOOL pressable(AXUIElementRef el) {
  CFArrayRef names = NULL;
  if (AXUIElementCopyActionNames(el, &names) != kAXErrorSuccess || !names) return NO;
  return [(NSArray *)CFBridgingRelease(names) containsObject:(__bridge NSString *)kAXPressAction];
}

static void gatherText(AXUIElementRef el, NSMutableArray *parts, int depth, int *budget) {
  if (depth > 7 || --*budget < 0 || parts.count > 8) return;
  NSArray *a = readAll(el);
  if (!a) return;
  NSString *own = [text(a[0]) isEqualToString:@"AXStaticText"] ? text(a[4]) : (text(a[2]).length ? text(a[2]) : text(a[3]));
  if (own.length) { if (![parts containsObject:own]) [parts addObject:own]; return; }
  if ([a[7] isKindOfClass:[NSArray class]]) for (id kid in a[7]) gatherText((__bridge AXUIElementRef)kid, parts, depth + 1, budget);
}

static NSString *valueOf(NSArray *a) {
  if ([text(a[1]) isEqualToString:@"AXSecureTextField"]) return @"";
  return [a[4] isKindOfClass:[NSNumber class]] ? [a[4] stringValue] : text(a[4]);
}

static NSMutableSet<NSNumber *> *awake() {
  static NSMutableSet *pids = [NSMutableSet set];
  return pids;
}

static void wake(AXUIElementRef app, pid_t pid) {
  @synchronized (awake()) {
    if ([awake() containsObject:@(pid)]) return;
    [awake() addObject:@(pid)];
  }
  AXUIElementSetAttributeValue(app, CFSTR("AXManualAccessibility"), kCFBooleanTrue);
  AXUIElementSetAttributeValue(app, CFSTR("AXEnhancedUserInterface"), kCFBooleanTrue);
}

static id opWake(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  if (pid <= 0) return @{ @"error": @"No app." };
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 1.0);
  wake((__bridge AXUIElementRef)app, pid);
  return @{ @"ok": @YES };
}

static NSString *windowButton(NSString *subrole) {
  static NSDictionary *names = @{ @"AXCloseButton": @"Close this window", @"AXMinimizeButton": @"Minimise this window", @"AXFullScreenButton": @"Make this window full screen", @"AXZoomButton": @"Zoom this window" };
  return names[subrole];
}

static NSString *labelOf(NSArray *a) {
  NSString *known = windowButton(text(a[1]));
  if (known) return known;
  NSString *label = text(a[2]).length ? text(a[2]) : text(a[3]).length ? text(a[3]) : text(a[10]);
  if (!label.length && !valueOf(a).length && [a[7] isKindOfClass:[NSArray class]]) {
    NSMutableArray *parts = [NSMutableArray array]; int budget = 40;
    for (id kid in a[7]) gatherText((__bridge AXUIElementRef)kid, parts, 0, &budget);
    label = [parts componentsJoinedByString:@" · "];
  }
  return clipped(label, 160);
}

static const NSUInteger kMaxEmptyCells = 200;

static BOOL isNamedCell(NSArray *a) { return [text(a[0]) isEqualToString:@"AXCell"] && (text(a[2]).length || text(a[3]).length); }

static BOOL hasNamedCells(NSArray *a) {
  NSArray *kids = [a[7] isKindOfClass:[NSArray class]] ? a[7] : @[];
  for (NSUInteger i = 0; i < MIN(kids.count, (NSUInteger)3); i++) {
    NSArray *kid = readAll((__bridge AXUIElementRef)kids[i]);
    if (kid && isNamedCell(kid)) return YES;
  }
  return NO;
}

static BOOL isOption(AXUIElementRef el, NSArray *a) { return [text(a[0]) isEqualToString:@"AXStaticText"] && [a[11] isKindOfClass:[NSNumber class]] && pressable(el); }

typedef struct { NSUInteger nodes; NSUInteger hidden; CFAbsoluteTime until; __unsafe_unretained NSMutableArray *elements; __unsafe_unretained NSMutableArray *spots; __unsafe_unretained NSMutableDictionary *page; NSUInteger emptyCells; } Walk;

static void walk(AXUIElementRef el, CGRect clip, BOOL named, int depth, Walk *w, NSMutableArray *items) {
  if (depth > 90 || ++w->nodes > kMaxNodes || items.count >= kMaxItems || CFAbsoluteTimeGetCurrent() > w->until) return;
  NSArray *a = readAll(el);
  if (!a) return;
  NSString *role = text(a[0]), *subrole = text(a[1]);
  CGRect r = CGRectZero;
  BOOL framed = frameFrom(a[5], a[6], &r);
  BOOL seen = framed && r.size.width > 1 && r.size.height > 1 && CGRectIntersectsRect(r, clip);
  BOOL cell = isNamedCell(a);
  BOOL option = seen && isOption(el, a);
  BOOL control = cell || option || [controlRoles() containsObject:role];
  if (seen && [role isEqualToString:@"AXRow"] && hasNamedCells(a)) control = NO;
  if (cell && seen && !valueOf(a).length && ++w->emptyCells > kMaxEmptyCells) return;
  if (!control && seen && ([role isEqualToString:@"AXGroup"] || [role isEqualToString:@"AXImage"])) control = pressable(el) && r.size.height < 400;
  if (control && framed && !seen) w->hidden++;
  BOOL isText = [role isEqualToString:@"AXStaticText"] || [role isEqualToString:@"AXHeading"];
  if (seen && (control || (isText && !named))) {
    BOOL secure = [subrole isEqualToString:@"AXSecureTextField"];
    NSString *label = labelOf(a), *value = isText ? @"" : valueOf(a);
    if (isText && text(a[4]).length) label = clipped(text(a[4]), option ? 160 : 600);
    if (label.length || value.length || (control && ![role isEqualToString:@"AXGroup"] && ![role isEqualToString:@"AXImage"])) {
      CGRect v = CGRectIntersection(r, clip);
      NSMutableDictionary *item = [@{ @"role": option ? @"Option" : [role hasPrefix:@"AX"] ? [role substringFromIndex:2] : role, @"label": label, @"x": @(round(CGRectGetMidX(v))), @"y": @(round(CGRectGetMidY(v))), @"w": @(round(v.size.width)), @"h": @(round(v.size.height)) } mutableCopy];
      if (value.length) item[@"value"] = clipped(value, 400);
      if (secure) item[@"secure"] = @YES;
      if (control) { item[@"n"] = @(w->elements.count); [w->elements addObject:(__bridge id)el]; [w->spots addObject:@[ [NSValue valueWithRect:NSRectFromCGRect(r)], [NSValue valueWithRect:NSRectFromCGRect(v)] ]]; }
      if ([a[8] isKindOfClass:[NSNumber class]] && ![a[8] boolValue]) item[@"off"] = @YES;
      if ([a[9] isKindOfClass:[NSNumber class]] && [a[9] boolValue]) item[@"focused"] = @YES;
      if ([a[11] isKindOfClass:[NSNumber class]] && [a[11] boolValue]) item[@"selected"] = @YES;
      [items addObject:item];
      if (control && label.length) named = YES;
    }
  }
  if (isText || [role isEqualToString:@"AXMenuBar"]) return;
  if (seen && w->page && !w->page.count && [role isEqualToString:@"AXWebArea"]) {
    id url = attribute(el, @"AXURL"), loaded = attribute(el, @"AXLoaded");
    w->page[@"url"] = [url isKindOfClass:[NSURL class]] ? [url absoluteString] : text(url);
    if ([loaded isKindOfClass:[NSNumber class]]) w->page[@"loaded"] = @([loaded boolValue]);
  }
  if (framed && [clipRoles() containsObject:role]) clip = CGRectIntersection(clip, r);
  if (![a[7] isKindOfClass:[NSArray class]]) return;
  for (id kid in a[7]) walk((__bridge AXUIElementRef)kid, clip, named, depth + 1, w, items);
}

static NSArray *placed(NSArray *items, NSString *place) {
  for (NSMutableDictionary *i in items) i[@"place"] = place;
  return items;
}

static NSArray *systemItems(pid_t front, NSMutableArray *elements, NSMutableArray *spots) {
  NSMutableArray *panel = [NSMutableArray array], *bar = [NSMutableArray array];
  for (NSString *bundle in @[ @"com.apple.controlcenter", @"com.apple.systemuiserver" ]) {
    NSRunningApplication *owner = [NSRunningApplication runningApplicationsWithBundleIdentifier:bundle].firstObject;
    if (!owner || owner.processIdentifier == front) continue;
    id sys = CFBridgingRelease(AXUIElementCreateApplication(owner.processIdentifier));
    AXUIElementRef sx = (__bridge AXUIElementRef)sys;
    AXUIElementSetMessagingTimeout(sx, 0.5);
    Walk w = { 0, 0, CFAbsoluteTimeGetCurrent() + 0.6, elements, spots, nil };
    for (id win in attribute(sx, @"AXWindows") ?: @[]) walk((__bridge AXUIElementRef)win, CGRectInfinite, NO, 0, &w, panel);
    id extras = attribute(sx, @"AXExtrasMenuBar");
    if (extras) for (id kid in attribute((__bridge AXUIElementRef)extras, @"AXChildren") ?: @[]) walk((__bridge AXUIElementRef)kid, CGRectInfinite, NO, 0, &w, bar);
  }
  return [placed(panel, @"panel") arrayByAddingObjectsFromArray:placed(bar, @"menu bar")];
}

static id opTree(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  if (pid <= 0) return @{ @"error": @"No app." };
  if (!AXIsProcessTrusted()) return @{ @"error": @"accessibility" };
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementRef ax = (__bridge AXUIElementRef)app;
  AXUIElementSetMessagingTimeout(ax, 1.0);
  wake(ax, pid);
  NSMutableArray *items = [NSMutableArray array], *elements = [NSMutableArray array], *spots = [NSMutableArray array];
  NSMutableDictionary *page = [NSMutableDictionary dictionary];
  Walk w = { 0, 0, CFAbsoluteTimeGetCurrent() + kTreeSeconds, elements, spots, page };
  NSMutableDictionary *out = [NSMutableDictionary dictionary];
  for (id kid in attribute(ax, @"AXChildren") ?: @[]) if ([text(attribute((__bridge AXUIElementRef)kid, @"AXRole")) isEqualToString:@"AXMenu"]) walk((__bridge AXUIElementRef)kid, CGRectInfinite, NO, 0, &w, items);
  id win = windowOf(ax, pid);
  if (win) {
    AXUIElementRef wx = (__bridge AXUIElementRef)win;
    CGRect r;
    if (frameFrom(attribute(wx, @"AXPosition"), attribute(wx, @"AXSize"), &r)) {
      out[@"window"] = @{ @"x": @(r.origin.x), @"y": @(r.origin.y), @"w": @(r.size.width), @"h": @(r.size.height) };
      walk(wx, r, NO, 0, &w, items);
    }
    out[@"title"] = text(attribute(wx, @"AXTitle"));
  }
  NSMutableArray *menus = [NSMutableArray array];
  id bar = attribute(ax, @"AXMenuBar");
  if (bar) for (id m in attribute((__bridge AXUIElementRef)bar, @"AXChildren") ?: @[]) { NSString *t = text(attribute((__bridge AXUIElementRef)m, @"AXTitle")); if (t.length && ![t isEqualToString:@"Apple"]) [menus addObject:t]; }
  [items addObjectsFromArray:systemItems(pid, elements, spots)];
  if (![a[@"glance"] boolValue]) { gElements = elements; gSpots = spots; }
  if (page.count) out[@"page"] = page;
  out[@"menus"] = menus; out[@"items"] = items; out[@"hidden"] = @(w.hidden); out[@"nodes"] = @(w.nodes);
  return out;
}

static const int kMostPageNodes = 60000, kDeepestPage = 120;
static const double kPageSeconds = 12;

typedef struct { int nodes; CFAbsoluteTime until; BOOL cut; } PageWalk;

static id openState(AXUIElementRef el) {
  CFArrayRef names = NULL;
  if (AXUIElementCopyAttributeNames(el, &names) != kAXErrorSuccess || !names) return nil;
  return [(NSArray *)CFBridgingRelease(names) containsObject:@"AXExpanded"] ? attribute(el, @"AXExpanded") : nil;
}

static id pageNode(AXUIElementRef el, int depth, PageWalk *w) {
  static NSArray *wanted = @[ @"AXRole", @"AXSubrole", @"AXTitle", @"AXDescription", @"AXValue", @"AXURL", @"AXChildren", @"AXPosition", @"AXSize" ];
  static NSSet *placed = [NSSet setWithArray:@[ @"AXStaticText", @"AXLink", @"AXGroup", @"AXImage" ]];
  static NSSet *opens = [NSSet setWithArray:@[ @"AXButton", @"AXDisclosureTriangle" ]];
  static NSSet *skipped = [NSSet setWithArray:@[ @"AXColumn", @"AXScrollBar", @"AXMenuBar", @"AXMenu", @"AXToolbar", @"AXTabGroup" ]];
  if (depth > kDeepestPage || ++w->nodes > kMostPageNodes || CFAbsoluteTimeGetCurrent() > w->until) { w->cut = YES; return nil; }
  CFArrayRef read = NULL;
  if (AXUIElementCopyMultipleAttributeValues(el, (__bridge CFArrayRef)wanted, (AXCopyMultipleAttributeOptions)0, &read) != kAXErrorSuccess || !read) return nil;
  NSArray *a = CFBridgingRelease(read);
  NSString *role = text(a[0]), *subrole = text(a[1]);
  if (!role.length || [skipped containsObject:role] || [subrole isEqualToString:@"AXSecureTextField"]) return nil;
  NSMutableDictionary *node = [NSMutableDictionary dictionaryWithObject:[role hasPrefix:@"AX"] ? [role substringFromIndex:2] : role forKey:@"role"];
  if (subrole.length) node[@"kind"] = [subrole hasPrefix:@"AX"] ? [subrole substringFromIndex:2] : subrole;
  if (text(a[2]).length) node[@"title"] = a[2];
  if (text(a[3]).length) node[@"about"] = a[3];
  if (text(a[4]).length) node[@"text"] = a[4];
  else if ([a[4] isKindOfClass:[NSNumber class]]) node[@"level"] = a[4];
  if ([a[5] isKindOfClass:[NSURL class]]) node[@"url"] = [(NSURL *)a[5] absoluteString];
  CGRect r;
  if ([placed containsObject:role] && frameFrom(a[7], a[8], &r)) node[@"box"] = @[ @(round(r.origin.x)), @(round(r.origin.y)), @(round(r.size.width)), @(round(r.size.height)) ];
  if ([opens containsObject:role]) {
    id open = openState(el);
    if (open) node[@"open"] = open;
  }
  if ([role isEqualToString:@"AXStaticText"] || ![a[6] isKindOfClass:[NSArray class]]) return node;
  NSMutableArray *kids = [NSMutableArray array];
  for (id kid in a[6]) {
    id made = pageNode((__bridge AXUIElementRef)kid, depth + 1, w);
    if (made) [kids addObject:made];
  }
  if (kids.count) node[@"kids"] = kids;
  return node;
}

static id webAreaIn(AXUIElementRef el, int depth, int *budget) {
  if (depth > 40 || --*budget < 0) return nil;
  NSArray *a = readAll(el);
  if (!a) return nil;
  if ([text(a[0]) isEqualToString:@"AXWebArea"]) return (__bridge id)el;
  if ([a[7] isKindOfClass:[NSArray class]]) for (id kid in a[7]) {
    id found = webAreaIn((__bridge AXUIElementRef)kid, depth + 1, budget);
    if (found) return found;
  }
  return nil;
}

id workingWindow(pid_t pid) {
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  return windowOf((__bridge AXUIElementRef)app, pid);
}

NSString *addressIn(id window) {
  int budget = 4000;
  id area = webAreaIn((__bridge AXUIElementRef)window, 0, &budget);
  id url = area ? attribute((__bridge AXUIElementRef)area, @"AXURL") : nil;
  return [url isKindOfClass:[NSURL class]] ? [(NSURL *)url absoluteString] : @"";
}

static id opPage(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  if (pid <= 0) return @{ @"error": @"No app." };
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementRef ax = (__bridge AXUIElementRef)app;
  AXUIElementSetMessagingTimeout(ax, 2.0);
  wake(ax, pid);
  id win = windowOf(ax, pid);
  if (!win) return @{ @"error": @"That app has no window open." };
  int budget = 4000;
  id area = webAreaIn((__bridge AXUIElementRef)win, 0, &budget);
  PageWalk w = { 0, CFAbsoluteTimeGetCurrent() + kPageSeconds, NO };
  id root = pageNode((__bridge AXUIElementRef)(area ?: win), 0, &w);
  NSMutableDictionary *out = [NSMutableDictionary dictionaryWithDictionary:@{ @"title": text(attribute((__bridge AXUIElementRef)win, @"AXTitle")), @"cut": @(w.cut), @"nodes": @(w.nodes) }];
  if (area) {
    id url = attribute((__bridge AXUIElementRef)area, @"AXURL"), loaded = attribute((__bridge AXUIElementRef)area, @"AXLoaded");
    if ([url isKindOfClass:[NSURL class]]) out[@"url"] = [(NSURL *)url absoluteString];
    if ([loaded isKindOfClass:[NSNumber class]]) out[@"loaded"] = loaded;
    NSString *name = text(attribute((__bridge AXUIElementRef)area, @"AXTitle"));
    if (name.length) out[@"title"] = name;
  }
  if (root) out[@"root"] = root;
  return out;
}

static id opRelease(NSDictionary *a) {
  for (id pid in [a[@"pids"] isKindOfClass:[NSArray class]] ? a[@"pids"] : @[]) {
    @synchronized (awake()) { [awake() removeObject:@([pid intValue])]; }
    id app = CFBridgingRelease(AXUIElementCreateApplication([pid intValue]));
    AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 1.0);
    AXUIElementSetAttributeValue((__bridge AXUIElementRef)app, CFSTR("AXEnhancedUserInterface"), kCFBooleanFalse);
  }
  gElements = nil; gSpots = nil;
  return @{ @"ok": @YES };
}

static id opOnScreen(NSDictionary *a) {
  NSMutableSet *out = [NSMutableSet set];
  for (NSDictionary *w in (NSArray *)CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID))) {
    CGRect r;
    if (![w[(id)kCGWindowAlpha] doubleValue] || !CGRectMakeWithDictionaryRepresentation((CFDictionaryRef)w[(id)kCGWindowBounds], &r) || r.size.width < 120 || r.size.height < 80) continue;
    NSString *bundle = [NSRunningApplication runningApplicationWithProcessIdentifier:[w[(id)kCGWindowOwnerPID] intValue]].bundleIdentifier;
    if (bundle) [out addObject:bundle];
  }
  return @{ @"bundles": out.allObjects };
}

static id opBarItems(NSDictionary *a) {
  if (!AXIsProcessTrusted()) return @{ @"items": @[] };
  static std::mutex lock;
  static NSArray *owners = nil;
  static CFAbsoluteTime looked = 0;
  std::lock_guard<std::mutex> hold(lock);
  BOOL all = !owners || CFAbsoluteTimeGetCurrent() - looked > 60;
  NSArray *apps = all ? NSWorkspace.sharedWorkspace.runningApplications : owners;
  NSMutableArray *items = [NSMutableArray array], *found = [NSMutableArray array];
  for (NSRunningApplication *app in apps) {
    if (app.terminated || app.processIdentifier <= 0 || app.processIdentifier == getpid()) continue;
    id ax = CFBridgingRelease(AXUIElementCreateApplication(app.processIdentifier));
    AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)ax, 0.15);
    id extras = attribute((__bridge AXUIElementRef)ax, @"AXExtrasMenuBar");
    if (!extras) continue;
    [found addObject:app];
    for (id kid in attribute((__bridge AXUIElementRef)extras, @"AXChildren") ?: @[]) {
      AXUIElementRef el = (__bridge AXUIElementRef)kid;
      CGPoint p = CGPointZero; CGSize s = CGSizeZero;
      id at = attribute(el, @"AXPosition"), size = attribute(el, @"AXSize");
      if (at) AXValueGetValue((__bridge AXValueRef)at, (AXValueType)kAXValueCGPointType, &p);
      if (size) AXValueGetValue((__bridge AXValueRef)size, (AXValueType)kAXValueCGSizeType, &s);
      if (s.width < 4 || s.height < 4) continue;
      NSMutableDictionary *one = [@{ @"x": @(p.x), @"w": @(s.width), @"app": app.localizedName ?: @"" } mutableCopy];
      for (NSString *k in @[ @"AXIdentifier", @"AXDescription", @"AXTitle", @"AXValue" ]) {
        id v = attribute(el, k);
        if ([v isKindOfClass:NSString.class] && [v length]) one[[k substringFromIndex:2].lowercaseString] = [v length] > 200 ? [v substringToIndex:200] : v;
      }
      [items addObject:one];
    }
  }
  owners = found;
  if (all) looked = CFAbsoluteTimeGetCurrent();
  NSMutableArray *menus = [NSMutableArray array];
  NSRunningApplication *front = NSWorkspace.sharedWorkspace.frontmostApplication;
  void (^readMenus)(void) = ^{
    id ax = CFBridgingRelease(AXUIElementCreateApplication(front.processIdentifier));
    AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)ax, 0.15);
    id bar = attribute((__bridge AXUIElementRef)ax, @"AXMenuBar");
    for (id kid in bar ? attribute((__bridge AXUIElementRef)bar, @"AXChildren") : @[]) {
      CGRect r;
      if (frameOf((__bridge AXUIElementRef)kid, &r) && r.size.width >= 4) [menus addObject:@{ @"x": @(r.origin.x), @"w": @(r.size.width) }];
    }
  };
  BOOL isUs = front.processIdentifier == getpid();
  if (front && isUs && !NSThread.isMainThread) dispatch_sync(dispatch_get_main_queue(), readMenus);
  else if (front) readMenus();
  return @{ @"items": items, @"menus": menus };
}

static id opRunning(NSDictionary *a) {
  NSMutableArray *out = [NSMutableArray array];
  for (NSRunningApplication *r in NSWorkspace.sharedWorkspace.runningApplications)
    if (r.activationPolicy == NSApplicationActivationPolicyRegular && r.processIdentifier != getpid()) [out addObject:@{ @"name": r.localizedName ?: @"", @"pid": @(r.processIdentifier), @"bundleId": r.bundleIdentifier ?: @"" }];
  return out;
}

#pragma mark acting

static CGEventSourceRef brokSource() {
  CGEventSourceRef s = CGEventSourceCreate(kCGEventSourceStatePrivate);
  if (s) CGEventSourceSetUserData(s, kBrokTag);
  return s;
}
static void postTo(pid_t pid, CGEventRef e) { if (!e) return; CGEventSetIntegerValueField(e, kCGEventSourceUserData, kBrokTag); CGEventPostToPid(pid, e); CFRelease(e); }
static void post(CGEventRef e) { if (!e) return; CGEventSetIntegerValueField(e, kCGEventSourceUserData, kBrokTag); CGEventPost(kCGHIDEventTap, e); CFRelease(e); }

static void mouseTo(CGEventSourceRef s, CGPoint p) { post(CGEventCreateMouseEvent(s, kCGEventMouseMoved, p, kCGMouseButtonLeft)); usleep(25000); }

static void clickAt(CGPoint p, int count, BOOL right) {
  CGEventSourceRef s = brokSource();
  CGMouseButton b = right ? kCGMouseButtonRight : kCGMouseButtonLeft;
  mouseTo(s, p);
  for (int i = 1; i <= count; i++) {
    CGEventRef down = CGEventCreateMouseEvent(s, right ? kCGEventRightMouseDown : kCGEventLeftMouseDown, p, b);
    CGEventSetIntegerValueField(down, kCGMouseEventClickState, i); post(down);
    usleep(30000);
    CGEventRef up = CGEventCreateMouseEvent(s, right ? kCGEventRightMouseUp : kCGEventLeftMouseUp, p, b);
    CGEventSetIntegerValueField(up, kCGMouseEventClickState, i); post(up);
    usleep(40000);
  }
  if (s) CFRelease(s);
}

static AXUIElementRef elementNumbered(NSDictionary *a) {
  NSInteger n = a[@"n"] ? [a[@"n"] integerValue] : -1;
  return n >= 0 && n < (NSInteger)gElements.count ? (__bridge AXUIElementRef)gElements[n] : NULL;
}

static BOOL isSecure(AXUIElementRef el) { return el && [text(attribute(el, @"AXSubrole")) isEqualToString:@"AXSecureTextField"]; }

static BOOL isTaken(AXUIElementRef el) {
  for (int i = 0; i < 5; i++) {
    usleep(30000);
    for (NSString *state in @[ @"AXFocused", @"AXSelected" ]) {
      id v = attribute(el, state);
      if ([v isKindOfClass:[NSNumber class]] && [v boolValue]) return YES;
    }
  }
  return NO;
}

static BOOL isCell(AXUIElementRef el) { return [text(attribute(el, @"AXRole")) isEqualToString:@"AXCell"]; }

static id ancestor(AXUIElementRef el, NSSet *roles) {
  id at = (__bridge id)el;
  for (int i = 0; i < 40 && at; i++) {
    at = attribute((__bridge AXUIElementRef)at, @"AXParent");
    if (at && [roles containsObject:text(attribute((__bridge AXUIElementRef)at, @"AXRole")) ?: @""]) return at;
  }
  return nil;
}

static BOOL isInPage(AXUIElementRef el) { return ancestor(el, [NSSet setWithObject:@"AXWebArea"]) != nil; }

static BOOL hasKeyboard(AXUIElementRef table) {
  pid_t pid = 0;
  if (AXUIElementGetPid(table, &pid) != kAXErrorSuccess) return NO;
  AXUIElementRef app = AXUIElementCreateApplication(pid);
  id at = attribute(app, @"AXFocusedUIElement");
  CFRelease(app);
  for (int i = 0; i < 12 && at; i++) {
    if (CFEqual((__bridge CFTypeRef)at, table)) return YES;
    at = attribute((__bridge AXUIElementRef)at, @"AXParent");
  }
  return NO;
}

static BOOL selectCell(AXUIElementRef el) {
  id table = ancestor(el, [NSSet setWithArray:@[ @"AXTable", @"AXGrid", @"AXOutline" ]]);
  if (!table) return NO;
  AXUIElementSetAttributeValue((__bridge AXUIElementRef)table, kAXFocusedAttribute, kCFBooleanTrue);
  usleep(30000);
  if (!hasKeyboard((__bridge AXUIElementRef)table)) return NO;
  AXUIElementSetAttributeValue(el, CFSTR("AXSelected"), kCFBooleanTrue);
  if (isTaken(el)) return YES;
  AXUIElementSetAttributeValue((__bridge AXUIElementRef)table, CFSTR("AXSelectedCells"), (__bridge CFArrayRef)@[ (__bridge id)el ]);
  return isTaken(el);
}

static id opTaken(NSDictionary *a) {
  AXUIElementRef el = elementNumbered(a);
  if (!el) return @{ @"error": @"That number is not on the screen any more." };
  return @{ @"ok": @(isTaken(el)), @"tells": @(!isInPage(el) && [attribute(el, @"AXSelected") isKindOfClass:[NSNumber class]]) };
}

static id opPress(NSDictionary *a) {
  AXUIElementRef el = elementNumbered(a);
  if (!el) return @{ @"error": @"That number is not on the screen any more." };
  if (isCell(el) && !isInPage(el)) return @{ @"ok": @(selectCell(el)) };
  AXError e = AXUIElementPerformAction(el, kAXPressAction);
  if (e != kAXErrorSuccess) return @{ @"ok": @NO, @"code": @(e) };
  return @{ @"ok": @(!isCell(el) || isTaken(el)) };
}

static BOOL isLineOfEditor(AXUIElementRef el) {
  if (!el || ![text(attribute(el, @"AXRole")) isEqualToString:@"AXTextArea"]) return NO;
  return ancestor(el, [NSSet setWithObject:@"AXTextArea"]) != nil && isInPage(el);
}

static id endOfLine(AXUIElementRef el) {
  CGRect r;
  if (!frameFrom(attribute(el, @"AXPosition"), attribute(el, @"AXSize"), &r)) return @{ @"error": @"That number is not on the screen any more." };
  return @{ @"ok": @NO, @"line": @{ @"x": @(CGRectGetMaxX(r) - MIN(6, r.size.width / 2)), @"y": @(CGRectGetMaxY(r) - MIN(12, r.size.height / 2)), @"text": clipped(text(attribute(el, @"AXValue")), 160) ?: @"" } };
}

static id opFocusField(NSDictionary *a) {
  AXUIElementRef el = elementNumbered(a);
  if (!el) return @{ @"error": @"That number is not on the screen any more." };
  if (isSecure(el)) return @{ @"error": @"secure" };
  if (isLineOfEditor(el)) return endOfLine(el);
  AXUIElementSetAttributeValue(el, kAXFocusedAttribute, kCFBooleanTrue);
  usleep(60000);
  gOwnField = (__bridge id)el;
  id f = attribute(el, @"AXFocused");
  return @{ @"ok": @([f isKindOfClass:[NSNumber class]] && [f boolValue]) };
}

static id describe(AXUIElementRef el) {
  NSArray *v = el ? readAll(el) : nil;
  if (!v) return @{};
  BOOL option = isOption(el, v);
  NSString *label = option && text(v[4]).length ? @"" : labelOf(v);
  if (!label.length && [text(v[0]) isEqualToString:@"AXStaticText"]) label = clipped(text(v[4]), 160);
  return @{ @"role": option ? @"Option" : [text(v[0]) hasPrefix:@"AX"] ? [text(v[0]) substringFromIndex:2] : @"", @"label": label, @"secure": @([text(v[1]) isEqualToString:@"AXSecureTextField"]) };
}

static id opWhere(NSDictionary *a) {
  AXUIElementRef el = elementNumbered(a);
  CGRect r;
  if (!el || !frameFrom(attribute(el, @"AXPosition"), attribute(el, @"AXSize"), &r)) return @{ @"error": @"That number is not on the screen any more." };
  NSArray *spot = gSpots[[a[@"n"] integerValue]];
  CGRect before = NSRectToCGRect([spot[0] rectValue]), visible = NSRectToCGRect([spot[1] rectValue]);
  CGRect v = CGRectEqualToRect(before, r) ? visible : r;
  NSMutableDictionary *out = [describe(el) mutableCopy];
  out[@"x"] = @(CGRectGetMidX(v)); out[@"y"] = @(CGRectGetMidY(v));
  return out;
}

static id spotWithFrame(AXUIElementRef el) {
  NSMutableDictionary *d = [describe(el) mutableCopy];
  CGRect r;
  if (el && frameFrom(attribute(el, @"AXPosition"), attribute(el, @"AXSize"), &r)) d[@"frame"] = @[ @(r.origin.x), @(r.origin.y), @(r.size.width), @(r.size.height) ];
  return d;
}

static id describeSpot(AXUIElementRef hit) {
  id at = (__bridge id)hit;
  for (int up = 0; at && up < 6; up++) {
    AXUIElementRef el = (__bridge AXUIElementRef)at;
    NSString *role = text(attribute(el, @"AXRole"));
    NSArray *all = [role isEqualToString:@"AXCell"] ? readAll(el) : nil;
    if ((all && isNamedCell(all)) || [controlRoles() containsObject:role] || (([role isEqualToString:@"AXGroup"] || [role isEqualToString:@"AXImage"]) && pressable(el))) return spotWithFrame(el);
    if ([clipRoles() containsObject:role]) break;
    at = attribute(el, @"AXParent");
  }
  return spotWithFrame(hit);
}

static id opFocused(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  BOOL mine = [a[@"mine"] boolValue];
  id f = mine && isAside((__bridge AXUIElementRef)app, pid) ? gOwnField : attribute((__bridge AXUIElementRef)app, @"AXFocusedUIElement");
  NSMutableDictionary *out = [describe((__bridge AXUIElementRef)f) mutableCopy];
  id win = mine ? windowOf((__bridge AXUIElementRef)app, pid) : attribute((__bridge AXUIElementRef)app, @"AXFocusedWindow"), button = win ? attribute((__bridge AXUIElementRef)win, @"AXDefaultButton") : nil;
  if (button) out[@"defaultButton"] = describe((__bridge AXUIElementRef)button)[@"label"] ?: @"";
  out[@"secureInput"] = @(IsSecureEventInputEnabled());
  NSString *whole = [out[@"secure"] boolValue] || IsSecureEventInputEnabled() ? nil : text(attribute((__bridge AXUIElementRef)f, @"AXValue"));
  if (whole.length) out[@"tail"] = whole.length > 400 ? [whole substringFromIndex:[whole rangeOfComposedCharacterSequenceAtIndex:whole.length - 400].location] : whole;
  CGRect fr;
  if (f && frameFrom(attribute((__bridge AXUIElementRef)f, @"AXPosition"), attribute((__bridge AXUIElementRef)f, @"AXSize"), &fr)) out[@"frame"] = @{ @"x": @(fr.origin.x), @"y": @(fr.origin.y), @"w": @(fr.size.width), @"h": @(fr.size.height) };
  NSString *picked = text(attribute((__bridge AXUIElementRef)f, @"AXSelectedText"));
  if (picked.length && ![out[@"secure"] boolValue] && !IsSecureEventInputEnabled()) out[@"selected"] = picked.length > 3000 ? [picked substringToIndex:[picked rangeOfComposedCharacterSequenceAtIndex:3000].location] : picked;
  return out;
}

static NSDictionary *windowNumbered(NSInteger number) {
  return [(NSArray *)CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionIncludingWindow, (CGWindowID)number)) firstObject];
}
static BOOL isOwnOverlay(NSDictionary *w) { return [w[(id)kCGWindowOwnerPID] intValue] == getpid() && [w[(id)kCGWindowLayer] intValue] > 0; }

static pid_t clickOwnerAt(CGPoint p) {
  NSPoint flipped = NSMakePoint(p.x, CGDisplayBounds(CGMainDisplayID()).size.height - p.y);
  NSInteger below = 0;
  for (int i = 0; i < 6; i++) {
    NSInteger number = [NSWindow windowNumberAtPoint:flipped belowWindowWithWindowNumber:below];
    NSDictionary *w = number > 0 ? windowNumbered(number) : nil;
    if (!w) return 0;
    if (!isOwnOverlay(w)) return [w[(id)kCGWindowOwnerPID] intValue];
    below = number;
  }
  return 0;
}

static pid_t listedOwnerAt(CGPoint p) {
  for (NSDictionary *w in (NSArray *)CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID))) {
    CGRect r;
    if (![w[(id)kCGWindowAlpha] doubleValue] || !CGRectMakeWithDictionaryRepresentation((CFDictionaryRef)w[(id)kCGWindowBounds], &r) || !CGRectContainsPoint(r, p)) continue;
    if (isOwnOverlay(w) || [w[(id)kCGWindowOwnerName] isEqual:@"Window Server"]) continue;
    return [w[(id)kCGWindowOwnerPID] intValue];
  }
  return 0;
}

static pid_t topOwnerAt(CGPoint p) { return clickOwnerAt(p) ?: listedOwnerAt(p); }

static id opAt(NSDictionary *a) {
  CGPoint p = CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]);
  pid_t owner = [a[@"pid"] intValue] ?: topOwnerAt(p);
  if (!owner) return @{ @"pid": @0 };
  if (owner == getpid()) return @{ @"pid": @(owner), @"own": @YES, @"role": @"", @"label": @"" };
  id app = CFBridgingRelease(AXUIElementCreateApplication(owner));
  AXUIElementRef hit = NULL;
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 0.5);
  AXUIElementCopyElementAtPosition((__bridge AXUIElementRef)app, p.x, p.y, &hit);
  NSMutableDictionary *out = [describeSpot(hit) mutableCopy];
  if (hit) CFRelease(hit);
  out[@"pid"] = @(owner); out[@"own"] = @(owner == getpid());
  return out;
}

static id opClick(NSDictionary *a) {
  clickAt(CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]), MAX(1, MIN(3, [a[@"count"] intValue])), [a[@"right"] boolValue]);
  return @{ @"ok": @YES };
}

static NSUInteger windowsOf(pid_t pid) {
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 0.5);
  return [attribute((__bridge AXUIElementRef)app, @"AXWindows") count];
}

static BOOL opened(pid_t owner, NSUInteger before) {
  for (int i = 0; i < 8; i++) { usleep(80000); if (windowsOf(owner) > before) return YES; }
  return NO;
}

static id opBarClick(NSDictionary *a) {
  AXUIElementRef el = elementNumbered(a);
  CGRect r;
  if (!el || !frameOf(el, &r)) return @{ @"error": @"That number is not on the screen any more." };
  pid_t owner = 0;
  AXUIElementGetPid(el, &owner);
  CGEventSourceRef s = brokSource();
  for (int i = 0; i < 25 && r.origin.y < 0 && !interrupted(); i++) {
    mouseTo(s, CGPointMake(CGRectGetMidX(r) + (i % 2), i % 2));
    usleep(70000);
    if (!frameOf(el, &r)) break;
  }
  for (int i = 0; i < 10; i++) {
    CGRect last = r;
    mouseTo(s, CGPointMake(CGRectGetMidX(r), 1));
    usleep(60000);
    if (!frameOf(el, &r) || CGRectEqualToRect(r, last)) break;
  }
  if (s) CFRelease(s);
  if (r.origin.y < 0) return @{ @"error": @"The menu bar did not come down." };
  NSUInteger before = windowsOf(owner);
  if (AXUIElementPerformAction(el, kAXPressAction) == kAXErrorSuccess && opened(owner, before)) return @{ @"ok": @YES };
  CGPoint c = CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r));
  if (topOwnerAt(c) != owner) return @{ @"error": @"Something covers that menu bar icon." };
  clickAt(c, 1, NO);
  return opened(owner, before) ? @{ @"ok": @YES } : @{ @"ok": @YES, @"note": @"No panel opened." };
}

static id opDrag(NSDictionary *a) {
  CGPoint from = CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]), to = CGPointMake([a[@"toX"] doubleValue], [a[@"toY"] doubleValue]);
  CGEventSourceRef s = brokSource();
  mouseTo(s, from);
  post(CGEventCreateMouseEvent(s, kCGEventLeftMouseDown, from, kCGMouseButtonLeft)); usleep(120000);
  CGPoint at = from; int i = 1;
  for (; i <= 20 && !interrupted(); i++) { at = CGPointMake(from.x + (to.x - from.x) * i / 20, from.y + (to.y - from.y) * i / 20); post(CGEventCreateMouseEvent(s, kCGEventLeftMouseDragged, at, kCGMouseButtonLeft)); usleep(14000); }
  usleep(120000);
  post(CGEventCreateMouseEvent(s, kCGEventLeftMouseUp, at, kCGMouseButtonLeft));
  if (s) CFRelease(s);
  return @{ @"ok": @YES, @"cut": @(i <= 20) };
}

static id opScroll(NSDictionary *a) {
  CGEventSourceRef s = brokSource();
  mouseTo(s, CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]));
  int left = MAX(-5000, MIN(5000, [a[@"dy"] intValue]));
  while (left != 0 && !interrupted()) {
    int step = abs(left) > 120 ? (left > 0 ? 120 : -120) : left;
    post(CGEventCreateScrollWheelEvent(s, kCGScrollEventUnitPixel, 1, -step));
    left -= step; usleep(12000);
  }
  if (s) CFRelease(s);
  return @{ @"ok": @YES, @"cut": @(left != 0) };
}

static NSDictionary *keyCodes() {
  static NSDictionary *codes = @{ @"a":@0,@"s":@1,@"d":@2,@"f":@3,@"h":@4,@"g":@5,@"z":@6,@"x":@7,@"c":@8,@"v":@9,@"b":@11,@"q":@12,@"w":@13,@"e":@14,@"r":@15,@"y":@16,@"t":@17,@"1":@18,@"2":@19,@"3":@20,@"4":@21,@"6":@22,@"5":@23,@"=":@24,@"+":@24,@"9":@25,@"7":@26,@"-":@27,@"8":@28,@"0":@29,@"]":@30,@"o":@31,@"u":@32,@"[":@33,@"i":@34,@"p":@35,@"l":@37,@"j":@38,@"'":@39,@"k":@40,@";":@41,@"\\":@42,@",":@43,@"/":@44,@"n":@45,@"m":@46,@".":@47,@"`":@50,
    @"return":@36,@"enter":@36,@"tab":@48,@"space":@49,@"backspace":@51,@"delete":@51,@"escape":@53,@"esc":@53,@"forwarddelete":@117,@"home":@115,@"end":@119,@"pageup":@116,@"pagedown":@121,@"left":@123,@"right":@124,@"down":@125,@"up":@126,@"f5":@96 };
  return codes;
}

static const CGKeyCode kKeypadMinus = 78;

static CGKeyCode codeFor(const UniChar *characters, NSUInteger length) {
  if (length != 1 || characters[0] == '+') return 0;
  if (characters[0] == '-') return kKeypadMinus;
  if (characters[0] == ' ') return 49;
  NSNumber *code = keyCodes()[[NSString stringWithCharacters:characters length:1].lowercaseString];
  return code ? code.unsignedShortValue : 0;
}

static const NSUInteger kTypedUnseen = 180, kKeysTogether = 16;
static const double kSmallestBox = 8;

static void keysTo(pid_t pid, NSString *str, NSUInteger together) {
  CGEventSourceRef s = brokSource();
  NSUInteger at = 0;
  while (at < str.length && !gEscapes.load()) {
    NSUInteger end = MIN(at + together, str.length);
    if (end < str.length) { NSRange r = [str rangeOfComposedCharacterSequenceAtIndex:end]; if (r.location < end) end = r.location > at ? r.location : MIN(NSMaxRange(r), at + 16); }
    UniChar buf[16]; NSRange part = NSMakeRange(at, end - at);
    [str getCharacters:buf range:part];
    for (int down = 1; down >= 0; down--) { CGEventRef e = CGEventCreateKeyboardEvent(s, codeFor(buf, part.length), down); CGEventSetFlags(e, (CGEventFlags)0); CGEventKeyboardSetUnicodeString(e, part.length, buf); postTo(pid, e); }
    at = end; usleep(6000);
  }
  if (s) CFRelease(s);
}

static BOOL isTextBox(AXUIElementRef el) {
  static NSSet *roles = [NSSet setWithArray:@[@"AXTextField", @"AXTextArea", @"AXComboBox", @"AXSearchField"]];
  CGRect r;
  return el && [roles containsObject:text(attribute(el, @"AXRole"))] && frameOf(el, &r) && r.size.width > kSmallestBox && r.size.height > kSmallestBox;
}

static id opType(NSDictionary *a) {
  if (IsSecureEventInputEnabled()) return @{ @"error": @"secure" };
  NSString *str = text(a[@"text"]);
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  id field = attribute((__bridge AXUIElementRef)app, @"AXFocusedUIElement");
  NSUInteger together = isTextBox((__bridge AXUIElementRef)field) ? kKeysTogether : 1;
  CGEventSourceRef s = brokSource();
  NSUInteger at = 0;
  while (at < str.length && !interrupted()) {
    NSUInteger end = MIN(at + together, str.length);
    if (end < str.length) { NSRange r = [str rangeOfComposedCharacterSequenceAtIndex:end]; if (r.location < end) end = r.location > at ? r.location : MIN(NSMaxRange(r), at + 16); }
    UniChar buf[16]; NSRange part = NSMakeRange(at, end - at);
    [str getCharacters:buf range:part];
    for (int down = 1; down >= 0; down--) { CGEventRef e = CGEventCreateKeyboardEvent(s, codeFor(buf, part.length), down); CGEventSetFlags(e, (CGEventFlags)0); CGEventKeyboardSetUnicodeString(e, part.length, buf); post(e); }
    at = end; usleep(6000);
  }
  if (s) CFRelease(s);
  return @{ @"ok": @YES, @"typed": @(at), @"cut": @(at < str.length) };
}

static void holdModifiers(CGEventSourceRef s, uint64_t flags, BOOL down) {
  static const struct { uint64_t flag; CGKeyCode code; } keys[] = { { kCGEventFlagMaskControl, 59 }, { kCGEventFlagMaskAlternate, 58 }, { kCGEventFlagMaskShift, 56 }, { kCGEventFlagMaskCommand, 55 } };
  uint64_t held = down ? 0 : flags;
  for (int i = 0; i < 4; i++) {
    const auto &key = keys[down ? i : 3 - i];
    if (!(flags & key.flag)) continue;
    held = down ? held | key.flag : held & ~key.flag;
    CGEventRef e = CGEventCreateKeyboardEvent(s, key.code, down);
    CGEventSetFlags(e, (CGEventFlags)held);
    post(e);
    usleep(4000);
  }
}

static id opKey(NSDictionary *a) {
  NSDictionary *codes = keyCodes();
  static NSDictionary *mods = @{ @"cmd":@(kCGEventFlagMaskCommand),@"command":@(kCGEventFlagMaskCommand),@"shift":@(kCGEventFlagMaskShift),@"alt":@(kCGEventFlagMaskAlternate),@"option":@(kCGEventFlagMaskAlternate),@"ctrl":@(kCGEventFlagMaskControl),@"control":@(kCGEventFlagMaskControl) };
  uint64_t flags = 0; NSNumber *code = nil;
  for (NSString *part in [[text(a[@"keys"]) lowercaseString] componentsSeparatedByString:@"+"]) {
    NSString *k = [part stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
    if (mods[k]) flags |= [mods[k] unsignedLongLongValue]; else if (codes[k]) code = codes[k]; else if (k.length) return @{ @"error": [@"Unknown key " stringByAppendingString:k] };
  }
  if (!code) return @{ @"error": @"No key given." };
  pid_t pid = [a[@"pid"] intValue];
  CGEventSourceRef s = brokSource();
  NSString *only = text(a[@"only"]);
  BOOL holds = pid <= 0 && !only.length;
  if (holds) holdModifiers(s, flags, YES);
  for (int down = 1; down >= 0; down--) { if (only.length && [only isEqualToString:@"down"] != (down == 1)) continue; CGEventRef e = CGEventCreateKeyboardEvent(s, [code unsignedShortValue], down); CGEventSetFlags(e, (CGEventFlags)flags); if (pid > 0) postTo(pid, e); else post(e); usleep(16000); }
  if (holds) holdModifiers(s, flags, NO);
  if (s) CFRelease(s);
  return @{ @"ok": @YES };
}

static NSString *stringValue(AXUIElementRef el) { id v = attribute(el, @"AXValue"); return [v isKindOfClass:[NSString class]] ? v : nil; }

static BOOL setValue(AXUIElementRef el, NSString *want) {
  if (AXUIElementSetAttributeValue(el, kAXValueAttribute, (__bridge CFStringRef)want) != kAXErrorSuccess) return NO;
  usleep(60000);
  return [stringValue(el) isEqualToString:want];
}

static BOOL changedTo(AXUIElementRef el, NSString *before, NSString *str) {
  for (int i = 0; i < 4; i++) {
    usleep(60000);
    NSString *after = stringValue(el);
    if (after && ![after isEqualToString:before] && [after containsString:str]) return YES;
  }
  return NO;
}

static BOOL isLongOrHasBreaks(NSString *str) {
  return str.length > kTypedUnseen || [str rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"\n\t"]].location != NSNotFound;
}

static id opTypeInto(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  NSString *str = text(a[@"text"]);
  BOOL replace = [a[@"replace"] boolValue];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 1.0);
  BOOL aside = isAside((__bridge AXUIElementRef)app, pid);
  id focused = aside ? gOwnField : attribute((__bridge AXUIElementRef)app, @"AXFocusedUIElement");
  AXUIElementRef el = a[@"n"] ? elementNumbered(a) : (__bridge AXUIElementRef)focused;
  if (!el) return @{ @"error": a[@"n"] ? @"That number is not on the screen any more." : @"front", @"isUnsure": @(!a[@"n"]) };
  if (isSecure(el)) return @{ @"error": @"secure" };
  if (isLineOfEditor(el)) return @{ @"error": @"front", @"isLine": @YES };
  BOOL isFocused = !aside && focused && CFEqual((__bridge CFTypeRef)focused, el);
  NSString *before = isTextBox(el) ? stringValue(el) : nil;
  if (before && !replace && AXUIElementSetAttributeValue(el, kAXSelectedTextAttribute, (__bridge CFStringRef)str) == kAXErrorSuccess && changedTo(el, before, str)) return @{ @"ok": @YES, @"how": @"insert" };
  if (isFocused) {
    if (replace && before.length) { CFRange all = CFRangeMake(0, before.length); id v = CFBridgingRelease(AXValueCreate(kAXValueTypeCFRange, &all)); AXUIElementSetAttributeValue(el, kAXSelectedTextRangeAttribute, (__bridge CFTypeRef)v); }
    if (!before && isLongOrHasBreaks(str)) return @{ @"error": @"front" };
    keysTo(pid, str, before ? kKeysTogether : 1);
    if (!before || changedTo(el, before, str) || [stringValue(el) isEqualToString:str]) return @{ @"ok": @YES, @"how": @"keys" };
  }
  if (before) {
    CFRange r = CFRangeMake(0, 0);
    id range = attribute(el, @"AXSelectedTextRange");
    BOOL atEnd = !before.length || (range && AXValueGetValue((__bridge AXValueRef)range, kAXValueTypeCFRange, &r) && r.length == 0 && (NSUInteger)r.location == before.length);
    if ((replace || atEnd) && setValue(el, replace ? str : [before stringByAppendingString:str])) return @{ @"ok": @YES, @"how": @"value" };
  }
  return @{ @"error": @"front" };
}

static BOOL hasAction(AXUIElementRef el, NSString *name) {
  CFArrayRef names = NULL;
  if (AXUIElementCopyActionNames(el, &names) != kAXErrorSuccess || !names) return NO;
  return [(NSArray *)CFBridgingRelease(names) containsObject:name];
}

static BOOL isOutside(AXUIElementRef el, CGRect area) {
  CGRect r;
  return !frameOf(el, &r) || r.size.height <= 1 || CGRectGetMaxY(r) <= CGRectGetMinY(area) + 1 || CGRectGetMinY(r) >= CGRectGetMaxY(area) - 1;
}

static BOOL comesIntoView(AXUIElementRef el, CGRect area) {
  if (AXUIElementPerformAction(el, CFSTR("AXScrollToVisible")) != kAXErrorSuccess) return NO;
  for (int i = 0; i < 8; i++) { usleep(60000); if (!isOutside(el, area)) return YES; }
  return NO;
}

static BOOL scrollPanel(AXUIElementRef panel, double dy) {
  CGRect area;
  NSArray *rows = attribute(panel, @"AXChildren");
  if (rows.count < 2 || rows.count > 2000 || !frameOf(panel, &area) || area.size.height < 60) return NO;
  NSInteger first = -1, last = -1;
  for (NSInteger i = 0, from = -1; i < (NSInteger)rows.count; i++) {
    if (isOutside((__bridge AXUIElementRef)rows[i], area)) { from = -1; continue; }
    if (from < 0) from = i;
    if (first < 0 || i - from > last - first) { first = from; last = i; }
  }
  if (first < 0) return NO;
  double perPoint = (last - first + 1) / area.size.height, distance = MIN(fabs(dy), area.size.height * 0.85) - area.size.height / 2;
  NSInteger further = MAX(1, (NSInteger)lround(distance * perPoint));
  NSInteger target = dy > 0 ? MIN((NSInteger)rows.count - 1, last + further) : MAX(0, first - further);
  if (target >= first && target <= last) return NO;
  AXUIElementRef row = (__bridge AXUIElementRef)rows[target];
  return hasAction(row, @"AXScrollToVisible") && comesIntoView(row, area);
}

static id opScrollIn(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  double dy = [a[@"dy"] doubleValue];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 1.0);
  AXUIElementRef hit = NULL;
  AXUIElementCopyElementAtPosition((__bridge AXUIElementRef)app, [a[@"x"] doubleValue], [a[@"y"] doubleValue], &hit);
  id at = hit ? CFBridgingRelease(hit) : nil;
  for (int up = 0; at && up < 30; up++) {
    AXUIElementRef el = (__bridge AXUIElementRef)at;
    if ([text(attribute(el, @"AXRole")) isEqualToString:@"AXScrollArea"]) {
      CGRect area, content;
      id bar = attribute(el, @"AXVerticalScrollBar"), kid = [attribute(el, @"AXChildren") firstObject];
      if (bar && kid && frameOf(el, &area) && frameOf((__bridge AXUIElementRef)kid, &content) && content.size.height > area.size.height + 1) {
        id v = attribute((__bridge AXUIElementRef)bar, @"AXValue");
        double next = MAX(0, MIN(1, ([v isKindOfClass:[NSNumber class]] ? [v doubleValue] : 0) + dy / (content.size.height - area.size.height)));
        if (AXUIElementSetAttributeValue((__bridge AXUIElementRef)bar, kAXValueAttribute, (__bridge CFTypeRef)@(next)) == kAXErrorSuccess) return @{ @"ok": @YES };
      }
      NSString *action = dy > 0 ? @"AXScrollDownByPage" : @"AXScrollUpByPage";
      if (hasAction(el, action) && frameOf(el, &area)) {
        int pages = MAX(1, (int)lround(fabs(dy) / MAX(200, area.size.height)));
        for (int i = 0; i < pages; i++) AXUIElementPerformAction(el, (__bridge CFStringRef)action);
        return @{ @"ok": @YES };
      }
    } else if (scrollPanel(el, dy)) return @{ @"ok": @YES };
    at = attribute(el, @"AXParent");
  }
  return @{ @"error": @"front" };
}

#pragma mark finding text

static NSString *plainLabel(NSArray *a) {
  if ([text(a[1]) isEqualToString:@"AXSecureTextField"]) return @"";
  NSString *role = text(a[0]);
  if ([role isEqualToString:@"AXStaticText"]) return text(a[4]);
  return text(a[2]).length ? text(a[2]) : text(a[3]).length ? text(a[3]) : text(a[10]);
}

static int matches(NSString *label, NSString *wanted) {
  NSString *plain = [[label lowercaseString] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
  if ([plain isEqualToString:wanted]) return 6;
  if ([plain hasPrefix:wanted]) return 4;
  return [plain containsString:wanted] ? 2 : 0;
}

typedef struct { NSUInteger nodes; CFAbsoluteTime until; int best; } Search;
static void search(AXUIElementRef el, NSString *wanted, int depth, Search *s, id __strong *found) {
  if (depth > 90 || s->best >= 7 || ++s->nodes > kMaxNodes || CFAbsoluteTimeGetCurrent() > s->until) return;
  NSArray *a = readAll(el);
  if (!a) return;
  NSString *role = text(a[0]);
  if ([role isEqualToString:@"AXMenuBar"]) return;
  BOOL isBox = [clipRoles() containsObject:role];
  int score = isBox ? 0 : matches(plainLabel(a), wanted);
  if (score && [controlRoles() containsObject:role]) score++;
  if (score > s->best) { s->best = score; *found = (__bridge id)el; }
  if ([a[7] isKindOfClass:[NSArray class]]) for (id kid in a[7]) search((__bridge AXUIElementRef)kid, wanted, depth + 1, s, found);
}

static CGRect areaAround(AXUIElementRef el, id __strong *scroller) {
  CGRect area = CGRectInfinite, r;
  id at = attribute(el, @"AXParent");
  for (int up = 0; at && up < 90; up++) {
    AXUIElementRef box = (__bridge AXUIElementRef)at;
    NSString *role = text(attribute(box, @"AXRole"));
    if ([clipRoles() containsObject:role] && frameOf(box, &r)) {
      area = CGRectIntersection(area, r);
      if (!*scroller && [role isEqualToString:@"AXScrollArea"]) *scroller = at;
    }
    if ([role isEqualToString:@"AXWindow"]) break;
    at = attribute(box, @"AXParent");
  }
  return area;
}

static BOOL slideTo(AXUIElementRef el, id scroller) {
  if (!scroller) return NO;
  CGRect area, content, r;
  id bar = attribute((__bridge AXUIElementRef)scroller, @"AXVerticalScrollBar"), kid = [attribute((__bridge AXUIElementRef)scroller, @"AXChildren") firstObject];
  if (!bar || !kid || !frameOf(el, &r) || !frameOf((__bridge AXUIElementRef)scroller, &area) || !frameOf((__bridge AXUIElementRef)kid, &content)) return NO;
  double room = content.size.height - area.size.height;
  if (room <= 1) return NO;
  double next = MAX(0, MIN(1, (CGRectGetMidY(r) - content.origin.y - area.size.height / 2) / room));
  if (AXUIElementSetAttributeValue((__bridge AXUIElementRef)bar, kAXValueAttribute, (__bridge CFTypeRef)@(next)) != kAXErrorSuccess) return NO;
  usleep(120000);
  return !isOutside(el, area);
}

static id opReveal(NSDictionary *a) {
  NSString *wanted = [[text(a[@"text"]) lowercaseString] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
  if (!wanted.length) return @{ @"error": @"Say which text to find." };
  pid_t pid = [a[@"pid"] intValue];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementRef ax = (__bridge AXUIElementRef)app;
  AXUIElementSetMessagingTimeout(ax, 1.0);
  id win = windowOf(ax, pid);
  id found = nil;
  Search s = { 0, CFAbsoluteTimeGetCurrent() + kTreeSeconds, 0 };
  if (win) search((__bridge AXUIElementRef)win, wanted, 0, &s, &found);
  if (!found) return @{ @"error": @"none" };
  AXUIElementRef el = (__bridge AXUIElementRef)found;
  id scroller = nil;
  CGRect area = areaAround(el, &scroller);
  if (!isOutside(el, area) || (hasAction(el, @"AXScrollToVisible") && comesIntoView(el, area)) || slideTo(el, scroller)) return @{ @"ok": @YES };
  return @{ @"error": @"stuck" };
}

static id opHover(NSDictionary *a) {
  CGEventSourceRef s = brokSource();
  mouseTo(s, CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]));
  if (s) CFRelease(s);
  return @{ @"ok": @YES };
}

static id opWarp(NSDictionary *a) {
  CGWarpMouseCursorPosition(CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]));
  CGAssociateMouseAndMouseCursorPosition(true);
  return @{ @"ok": @YES };
}

extern "C" AXError _AXUIElementGetWindow(AXUIElementRef, CGWindowID *);

static double apart(CGRect one, CGRect other) {
  return fabs(one.origin.x - other.origin.x) + fabs(one.origin.y - other.origin.y) + fabs(one.size.width - other.size.width) + fabs(one.size.height - other.size.height);
}

static id opWindowId(NSDictionary *a) {
  CGRect want = CGRectMake([a[@"x"] doubleValue], [a[@"y"] doubleValue], [a[@"w"] doubleValue], [a[@"h"] doubleValue]);
  if ([a[@"mine"] boolValue]) {
    id mine = workingWindow([a[@"pid"] intValue]);
    CGRect r; CGWindowID number = 0;
    if (mine && frameOf((__bridge AXUIElementRef)mine, &r) && apart(r, want) < 40 && _AXUIElementGetWindow((__bridge AXUIElementRef)mine, &number) == kAXErrorSuccess && number) return @{ @"id": @(number) };
  }
  double best = INFINITY; NSNumber *found = nil;
  for (NSDictionary *w in (NSArray *)CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionAll | kCGWindowListExcludeDesktopElements, kCGNullWindowID))) {
    CGRect r;
    if ([w[(id)kCGWindowOwnerPID] intValue] != [a[@"pid"] intValue] || [w[(id)kCGWindowLayer] intValue] != 0 || !CGRectMakeWithDictionaryRepresentation((CFDictionaryRef)w[(id)kCGWindowBounds], &r)) continue;
    double d = apart(r, want);
    if (d < best) { best = d; found = w[(id)kCGWindowNumber]; }
  }
  return found && best < 40 ? @{ @"id": found } : @{ @"error": @"none" };
}

static id opHandler(NSDictionary *a) {
  NSURL *url = [NSURL URLWithString:text(a[@"url"])];
  NSURL *app = url ? [NSWorkspace.sharedWorkspace URLForApplicationToOpenURL:url] : nil;
  return @{ @"bundleId": (app ? [NSBundle bundleWithURL:app].bundleIdentifier : nil) ?: @"" };
}

static NSString *plainTitle(NSString *s) { return [[[s lowercaseString] stringByReplacingOccurrencesOfString:@"…" withString:@""] stringByReplacingOccurrencesOfString:@"..." withString:@""]; }
static id opMenu(NSDictionary *a) {
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  id at = attribute((__bridge AXUIElementRef)app, @"AXMenuBar");
  NSArray *path = [a[@"path"] isKindOfClass:[NSArray class]] ? a[@"path"] : @[];
  if (!at || !path.count) return @{ @"error": @"This app has no such menu." };
  for (NSString *want in path) {
    NSArray *kids = attribute((__bridge AXUIElementRef)at, @"AXChildren") ?: @[];
    if (kids.count == 1 && [text(attribute((__bridge AXUIElementRef)kids[0], @"AXRole")) isEqualToString:@"AXMenu"]) kids = attribute((__bridge AXUIElementRef)kids[0], @"AXChildren") ?: @[];
    id next = nil; NSMutableArray *names = [NSMutableArray array];
    for (id k in kids) { NSString *t = text(attribute((__bridge AXUIElementRef)k, @"AXTitle")); if (t.length) [names addObject:t]; if ([plainTitle(t) isEqualToString:plainTitle(text(want))]) { next = k; break; } }
    if (!next) return @{ @"error": [NSString stringWithFormat:@"No menu item “%@”. Here there is: %@", want, [names componentsJoinedByString:@", "]] };
    at = next;
  }
  AXError e = AXUIElementPerformAction((__bridge AXUIElementRef)at, kAXPressAction);
  return e == kAXErrorSuccess || e == kAXErrorCannotComplete ? @{ @"ok": @YES } : @{ @"error": @"That menu item is switched off right now." };
}

static id opActivate(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  NSRunningApplication *r = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
  if (!r) return @{ @"error": @"That app is not running." };
  if (r.isHidden) [r unhide];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementRef ax = (__bridge AXUIElementRef)app;
  AXUIElementSetMessagingTimeout(ax, 1.0);
  id win = windowOf(ax, pid);
  if (win) {
    id small = attribute((__bridge AXUIElementRef)win, @"AXMinimized");
    if ([small isKindOfClass:[NSNumber class]] && [small boolValue]) AXUIElementSetAttributeValue((__bridge AXUIElementRef)win, kAXMinimizedAttribute, kCFBooleanFalse);
    AXUIElementPerformAction((__bridge AXUIElementRef)win, kAXRaiseAction);
  }
  BOOL forward = AXUIElementSetAttributeValue(ax, kAXFrontmostAttribute, kCFBooleanTrue) == kAXErrorSuccess;
  BOOL asked = [r activateWithOptions:isSame(win, gOwn) ? 0 : NSApplicationActivateAllWindows];
  return @{ @"ok": @(forward || asked) };
}

static id opKeepWindow(NSDictionary *a) {
  gOwn = nil; gOwnField = nil; gOwnPid = 0; gKnownWindows = @[];
  pid_t pid = [a[@"pid"] intValue];
  if (pid <= 0) return @{ @"ok": @YES };
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 1.0);
  CGRect want = CGRectMake([a[@"x"] doubleValue], [a[@"y"] doubleValue], [a[@"w"] doubleValue], [a[@"h"] doubleValue]);
  NSArray *windows = attribute((__bridge AXUIElementRef)app, @"AXWindows") ?: @[];
  double best = 60;
  for (id win in windows) {
    CGRect r;
    if (!frameOf((__bridge AXUIElementRef)win, &r)) continue;
    double off = fabs(r.origin.x - want.origin.x) + fabs(r.origin.y - want.origin.y) + fabs(r.size.width - want.size.width) + fabs(r.size.height - want.size.height);
    if (off < best) { best = off; gOwn = win; }
  }
  if (!gOwn) return @{ @"error": @"none" };
  gOwnPid = pid; gKnownWindows = windows;
  return @{ @"ok": @YES };
}

static id opAside(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  return @{ @"own": @(ownWindow((__bridge AXUIElementRef)app, pid) != nil), @"aside": @(isAside((__bridge AXUIElementRef)app, pid)) };
}

static id opUserWindow(NSDictionary *a) {
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  gUserWindow = attribute((__bridge AXUIElementRef)app, @"AXFocusedWindow");
  return @{ @"ok": @(gUserWindow != nil) };
}

static BOOL bringUp(id win) {
  if (!isAlive(win)) return NO;
  AXUIElementPerformAction((__bridge AXUIElementRef)win, kAXRaiseAction);
  return AXUIElementSetAttributeValue((__bridge AXUIElementRef)win, kAXMainAttribute, kCFBooleanTrue) == kAXErrorSuccess;
}

static id opTakeWindow(NSDictionary *a) { return @{ @"ok": @(bringUp(gOwn)) }; }

static id opGiveWindowBack(NSDictionary *a) {
  id win = gUserWindow;
  gUserWindow = nil;
  return @{ @"ok": @(bringUp(win)) };
}

static id opWindows(NSDictionary *a) {
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 0.5);
  int count = 0;
  for (id win in attribute((__bridge AXUIElementRef)app, @"AXWindows") ?: @[]) if (isPage(win)) count++;
  return @{ @"count": @(count) };
}

static void moveTo(AXUIElementRef win, CGPoint p) {
  id value = CFBridgingRelease(AXValueCreate(kAXValueTypeCGPoint, &p));
  AXUIElementSetAttributeValue(win, kAXPositionAttribute, (__bridge CFTypeRef)value);
}

static void sizeTo(AXUIElementRef win, CGSize s) {
  id value = CFBridgingRelease(AXValueCreate(kAXValueTypeCGSize, &s));
  AXUIElementSetAttributeValue(win, kAXSizeAttribute, (__bridge CFTypeRef)value);
}

static CGPoint centred(CGSize s, CGRect area) {
  return CGPointMake(round(CGRectGetMidX(area) - s.width / 2), round(CGRectGetMidY(area) - s.height / 2));
}

static id opPlace(NSDictionary *a) {
  pid_t pid = [a[@"pid"] intValue];
  CGRect area = CGRectMake([a[@"x"] doubleValue], [a[@"y"] doubleValue], [a[@"w"] doubleValue], [a[@"h"] doubleValue]), now;
  id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
  AXUIElementRef ax = (__bridge AXUIElementRef)app;
  AXUIElementSetMessagingTimeout(ax, 1.0);
  id found = windowOf(ax, pid);
  AXUIElementRef win = (__bridge AXUIElementRef)found;
  if (!found || !frameOf(win, &now)) return @{ @"error": @"none" };
  id full = attribute(win, @"AXFullScreen"), small = attribute(win, @"AXMinimized"), enhanced = attribute(ax, @"AXEnhancedUserInterface");
  if ([full isKindOfClass:[NSNumber class]] && [full boolValue]) return @{ @"error": @"full" };
  if ([small isKindOfClass:[NSNumber class]] && [small boolValue]) AXUIElementSetAttributeValue(win, kAXMinimizedAttribute, kCFBooleanFalse);
  BOOL wasEnhanced = [enhanced isKindOfClass:[NSNumber class]] && [enhanced boolValue];
  if (wasEnhanced) AXUIElementSetAttributeValue(ax, CFSTR("AXEnhancedUserInterface"), kCFBooleanFalse);
  CGSize size = [a[@"fill"] boolValue] ? area.size : CGSizeMake(MIN(now.size.width, area.size.width), MIN(now.size.height, area.size.height));
  moveTo(win, centred(size, area));
  if (!CGSizeEqualToSize(size, now.size)) sizeTo(win, size);
  if (frameOf(win, &now)) moveTo(win, centred(now.size, area));
  if (wasEnhanced) AXUIElementSetAttributeValue(ax, CFSTR("AXEnhancedUserInterface"), kCFBooleanTrue);
  if (!frameOf(win, &now) || !CGRectContainsPoint(area, CGPointMake(CGRectGetMidX(now), CGRectGetMidY(now)))) return @{ @"error": @"stuck" };
  AXUIElementPerformAction(win, kAXRaiseAction);
  return @{ @"ok": @YES };
}

static id opQuit(NSDictionary *a) {
  NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:[a[@"pid"] intValue]];
  if (!app || app.processIdentifier == getpid()) return @{ @"error": @"That app is not running." };
  if (![app terminate]) return @{ @"error": @"It would not quit." };
  pid_t pid = app.processIdentifier;
  for (int i = 0; i < 30; i++) { if (kill(pid, 0) != 0) return @{ @"ok": @YES }; usleep(100000); }
  return @{ @"error": @"It is still open. It may be asking the user something, for example to save. Look at it." };
}

#pragma mark right click anywhere

static std::atomic<int> gRightSeq{0};
static std::atomic<double> gRightX{0}, gRightY{0};
static CFMachPortRef gRightTap = NULL;
static CGEventRef onRight(CGEventTapProxy proxy, CGEventType type, CGEventRef e, void *info) {
  static bool swallowing = false;
  if (type == kCGEventTapDisabledByTimeout || type == kCGEventTapDisabledByUserInput) { swallowing = false; if (gRightTap) CGEventTapEnable(gRightTap, true); return e; }
  if (CGEventGetIntegerValueField(e, kCGEventSourceUserData) == kBrokTag) return e;
  if (type == kCGEventRightMouseDown) {
    CGEventFlags held = CGEventGetFlags(e) & (kCGEventFlagMaskCommand | kCGEventFlagMaskShift | kCGEventFlagMaskControl | kCGEventFlagMaskAlternate);
    swallowing = held == kCGEventFlagMaskCommand && !NSRunningApplication.currentApplication.active;
    if (!swallowing) return e;
    CGPoint at = CGEventGetLocation(e); gRightX = at.x; gRightY = at.y; gRightSeq++;
    return NULL;
  }
  if (!swallowing) return e;
  if (type == kCGEventRightMouseUp) swallowing = false;
  return NULL;
}

static id opRightTap(NSDictionary *a) {
  bool on = [a[@"on"] boolValue];
  if (gRightTap) { CGEventTapEnable(gRightTap, on); return @{ @"ok": @YES }; }
  if (!on) return @{ @"ok": @YES };
  CGEventMask mask = CGEventMaskBit(kCGEventRightMouseDown) | CGEventMaskBit(kCGEventRightMouseUp) | CGEventMaskBit(kCGEventRightMouseDragged);
  gRightTap = CGEventTapCreate(kCGSessionEventTap, kCGHeadInsertEventTap, kCGEventTapOptionDefault, mask, onRight, NULL);
  if (!gRightTap) return @{ @"ok": @NO };
  NSThread *t = [[NSThread alloc] initWithBlock:^{
    CFRunLoopSourceRef src = CFMachPortCreateRunLoopSource(NULL, gRightTap, 0);
    CFRunLoopAddSource(CFRunLoopGetCurrent(), src, kCFRunLoopCommonModes);
    CFRelease(src);
    CGEventTapEnable(gRightTap, true);
    CFRunLoopRun();
  }];
  t.name = @"brok.rightclick"; t.qualityOfService = NSQualityOfServiceUserInteractive;
  [t start];
  return @{ @"ok": @YES };
}
static id opRightHit(NSDictionary *a) { return @{ @"seq": @(gRightSeq.load()), @"x": @(gRightX.load()), @"y": @(gRightY.load()) }; }

static id opSelection(NSDictionary *a) {
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  id f = attribute((__bridge AXUIElementRef)app, @"AXFocusedUIElement");
  if (!f) return @{ @"known": @NO };
  AXUIElementRef el = (__bridge AXUIElementRef)f;
  NSString *role = text(attribute(el, @"AXRole"));
  Boolean value = false, picked = false;
  AXUIElementIsAttributeSettable(el, kAXValueAttribute, &value);
  AXUIElementIsAttributeSettable(el, kAXSelectedTextAttribute, &picked);
  bool field = [@[ @"AXTextArea", @"AXTextField", @"AXComboBox", @"AXSearchField" ] containsObject:role];
  NSMutableDictionary *out = [@{ @"known": @YES, @"role": role, @"secure": @([text(attribute(el, @"AXSubrole")) isEqualToString:@"AXSecureTextField"] || IsSecureEventInputEnabled()), @"editable": @(field && (value || picked)) } mutableCopy];
  if ([out[@"secure"] boolValue]) return out;
  NSString *sel = text(attribute(el, @"AXSelectedText"));
  if (sel.length) out[@"text"] = sel.length > 12000 ? [sel substringToIndex:[sel rangeOfComposedCharacterSequenceAtIndex:12000].location] : sel;
  id range = attribute(el, @"AXSelectedTextRange");
  CFTypeRef box = NULL; CGRect r;
  if (sel.length && range && AXUIElementCopyParameterizedAttributeValue(el, kAXBoundsForRangeParameterizedAttribute, (__bridge CFTypeRef)range, &box) == kAXErrorSuccess && box) {
    if (CFGetTypeID(box) == AXValueGetTypeID() && AXValueGetValue((AXValueRef)box, kAXValueTypeCGRect, &r) && r.size.width > 2 && r.size.height > 2) out[@"box"] = @{ @"x": @(r.origin.x), @"y": @(r.origin.y), @"w": @(r.size.width), @"h": @(r.size.height) };
  }
  if (box) CFRelease(box);
  return out;
}

#pragma mark sending things to a Bot

static NSString *linkText(id v) { return [v isKindOfClass:[NSURL class]] ? [(NSURL *)v absoluteString] : text(v); }

static id opUnder(NSDictionary *a) {
  CGPoint p = CGPointMake([a[@"x"] doubleValue], [a[@"y"] doubleValue]);
  pid_t owner = topOwnerAt(p);
  if (!owner || owner == getpid()) return @{};
  id app = CFBridgingRelease(AXUIElementCreateApplication(owner));
  AXUIElementRef ax = (__bridge AXUIElementRef)app, hit = NULL;
  AXUIElementSetMessagingTimeout(ax, 0.5);
  if ([a[@"wake"] boolValue]) wake(ax, owner);
  AXUIElementCopyElementAtPosition(ax, p.x, p.y, &hit);
  NSMutableDictionary *out = [@{ @"pid": @(owner) } mutableCopy];
  id at = hit ? CFBridgingRelease(hit) : nil;
  for (int depth = 0; at && depth < 40; depth++) {
    AXUIElementRef el = (__bridge AXUIElementRef)at;
    NSString *role = text(attribute(el, @"AXRole")), *url = linkText(attribute(el, @"AXURL"));
    if (isSecure(el)) return @{ @"pid": @(owner), @"secure": @YES };
    if ([role isEqualToString:@"AXApplication"]) break;
    if ([role isEqualToString:@"AXWindow"]) {
      CGRect r;
      if (frameOf(el, &r)) out[@"window"] = @{ @"x": @(r.origin.x), @"y": @(r.origin.y), @"w": @(r.size.width), @"h": @(r.size.height) };
      break;
    }
    if ([role isEqualToString:@"AXWebArea"]) out[@"page"] = @{ @"url": url, @"title": clipped(text(attribute(el, @"AXTitle")), 200) };
    else if ([url hasPrefix:@"file:"]) { if (!out[@"file"]) out[@"file"] = [NSURL URLWithString:url].path ?: @""; }
    else if ([role isEqualToString:@"AXLink"] && !out[@"link"] && url.length) out[@"link"] = @{ @"url": url, @"name": describe(el)[@"label"] ?: @"" };
    else if ([role isEqualToString:@"AXImage"] && !out[@"picture"]) {
      NSMutableDictionary *picture = [@{ @"url": url, @"name": describe(el)[@"label"] ?: @"" } mutableCopy];
      CGRect r;
      if (frameOf(el, &r)) picture[@"frame"] = @{ @"x": @(r.origin.x), @"y": @(r.origin.y), @"w": @(r.size.width), @"h": @(r.size.height) };
      out[@"picture"] = picture;
    }
    at = attribute(el, @"AXParent");
  }
  return out;
}

static NSString *fileIn(AXUIElementRef el, int depth) {
  NSString *url = linkText(attribute(el, @"AXURL"));
  if ([url hasPrefix:@"file:"]) return [NSURL URLWithString:url].path;
  if (depth > 3) return nil;
  for (id kid in attribute(el, @"AXChildren") ?: @[]) { NSString *found = fileIn((__bridge AXUIElementRef)kid, depth + 1); if (found) return found; }
  return nil;
}

static id opChosenFiles(NSDictionary *a) {
  id app = CFBridgingRelease(AXUIElementCreateApplication([a[@"pid"] intValue]));
  AXUIElementSetMessagingTimeout((__bridge AXUIElementRef)app, 0.5);
  id at = attribute((__bridge AXUIElementRef)app, @"AXFocusedUIElement");
  NSMutableArray *files = [NSMutableArray array];
  NSArray *chosen = at ? attribute((__bridge AXUIElementRef)at, @"AXSelectedRows") ?: attribute((__bridge AXUIElementRef)at, @"AXSelectedChildren") : nil;
  for (id one in chosen) { NSString *file = fileIn((__bridge AXUIElementRef)one, 0); if (file && files.count < 60) [files addObject:file]; }
  return @{ @"files": files };
}

static id opDragState(NSDictionary *a) {
  bool down = CGEventSourceButtonState(kCGEventSourceStateCombinedSessionState, kCGMouseButtonLeft);
  if (!down && ![a[@"count"] boolValue]) return @{ @"down": @NO };
  NSPasteboard *board = [NSPasteboard pasteboardWithName:NSPasteboardNameDrag];
  NSArray *kinds = @[ NSPasteboardTypeFileURL, NSPasteboardTypeURL, NSPasteboardTypeString, NSPasteboardTypePNG, NSPasteboardTypeTIFF, @"com.apple.pasteboard.promised-file-url" ];
  return @{ @"down": @(down), @"count": @(board.changeCount), @"useful": @([board availableTypeFromArray:kinds] != nil) };
}

#pragma mark noticing the user

static id opWatch(NSDictionary *a) {
  if (gMonitor) { [NSEvent removeMonitor:gMonitor]; gMonitor = nil; }
  gClicks = 0; gKeys = 0; gEscapes = 0;
  if (![a[@"on"] boolValue]) return @{ @"ok": @YES };
  NSEventMask mask = NSEventMaskLeftMouseDown | NSEventMaskRightMouseDown | NSEventMaskOtherMouseDown | NSEventMaskKeyDown | NSEventMaskFlagsChanged | NSEventMaskScrollWheel | NSEventMaskLeftMouseDragged | NSEventMaskRightMouseDragged | NSEventMaskMouseMoved;
  gMonitor = [NSEvent addGlobalMonitorForEventsMatchingMask:mask handler:^(NSEvent *e) {
    CGEventRef c = e.CGEvent;
    if (c && CGEventGetIntegerValueField(c, kCGEventSourceUserData) == kBrokTag) return;
    double now = CFAbsoluteTimeGetCurrent();
    gLastMove = now;
    if (e.type == NSEventTypeMouseMoved) return;
    gLastUser = now;
    if (e.type == NSEventTypeScrollWheel) {
      CGPoint at = c ? CGEventGetLocation(c) : CGPointZero; gScrollAtX = at.x; gScrollAtY = at.y;
      if (e.hasPreciseScrollingDeltas) { gScrollX = gScrollX.load() + e.scrollingDeltaX; gScrollY = gScrollY.load() + e.scrollingDeltaY; }
      else gRoughScrolls++;
      return;
    }
    if (e.type == NSEventTypeFlagsChanged || e.type == NSEventTypeLeftMouseDragged || e.type == NSEventTypeRightMouseDragged) return;
    if (e.type != NSEventTypeKeyDown) { CGPoint at = c ? CGEventGetLocation(c) : CGPointZero; gClickX = at.x; gClickY = at.y; gClickSeq++; gClicks++; }
    else if (e.keyCode == 53) { static double lastEsc = 0; double t = CFAbsoluteTimeGetCurrent(); if (t - lastEsc < 0.7) gEscapes++; else gKeys++; lastEsc = t; }
    else gKeys++;
  }];
  return @{ @"ok": @(gMonitor != nil) };
}

static id opScrolled(NSDictionary *a) {
  NSDictionary *out = @{ @"dx": @(gScrollX.load()), @"dy": @(gScrollY.load()), @"rough": @(gRoughScrolls.load()), @"x": @(gScrollAtX.load()), @"y": @(gScrollAtY.load()) };
  gScrollX = 0; gScrollY = 0; gRoughScrolls = 0;
  return out;
}

static id opTouched(NSDictionary *a) {
  double last = gLastUser.load(), idle = last ? (CFAbsoluteTimeGetCurrent() - last) * 1000 : 1e9, moved = gLastMove.load(), still = moved ? (CFAbsoluteTimeGetCurrent() - moved) * 1000 : 1e9;
  NSDictionary *out = @{ @"stillMs": @((long long)still), @"clicks": @(gClicks.load()), @"keys": @(gKeys.load()), @"escapes": @(gEscapes.load()), @"idleMs": @((long long)idle), @"click": @{ @"seq": @(gClickSeq.load()), @"x": @(gClickX.load()), @"y": @(gClickY.load()) } };
  if ([a[@"reset"] boolValue]) { gClicks = 0; gKeys = 0; gEscapes = 0; }
  return out;
}

id handsOp(NSString *op, NSDictionary *args) {
  static NSDictionary *ops = @{
    @"rightTap": [NSValue valueWithPointer:(void *)opRightTap], @"rightHit": [NSValue valueWithPointer:(void *)opRightHit], @"selection": [NSValue valueWithPointer:(void *)opSelection],
    @"under": [NSValue valueWithPointer:(void *)opUnder], @"chosenFiles": [NSValue valueWithPointer:(void *)opChosenFiles], @"dragState": [NSValue valueWithPointer:(void *)opDragState],
    @"release": [NSValue valueWithPointer:(void *)opRelease], @"onScreen": [NSValue valueWithPointer:(void *)opOnScreen],
    @"tree": [NSValue valueWithPointer:(void *)opTree], @"page": [NSValue valueWithPointer:(void *)opPage], @"running": [NSValue valueWithPointer:(void *)opRunning], @"barItems": [NSValue valueWithPointer:(void *)opBarItems], @"press": [NSValue valueWithPointer:(void *)opPress], @"taken": [NSValue valueWithPointer:(void *)opTaken],
    @"focusField": [NSValue valueWithPointer:(void *)opFocusField], @"where": [NSValue valueWithPointer:(void *)opWhere], @"focused": [NSValue valueWithPointer:(void *)opFocused],
    @"at": [NSValue valueWithPointer:(void *)opAt], @"click": [NSValue valueWithPointer:(void *)opClick], @"barClick": [NSValue valueWithPointer:(void *)opBarClick], @"drag": [NSValue valueWithPointer:(void *)opDrag],
    @"scroll": [NSValue valueWithPointer:(void *)opScroll], @"type": [NSValue valueWithPointer:(void *)opType], @"key": [NSValue valueWithPointer:(void *)opKey], @"typeInto": [NSValue valueWithPointer:(void *)opTypeInto], @"scrollIn": [NSValue valueWithPointer:(void *)opScrollIn], @"reveal": [NSValue valueWithPointer:(void *)opReveal], @"wake": [NSValue valueWithPointer:(void *)opWake], @"hover": [NSValue valueWithPointer:(void *)opHover], @"warp": [NSValue valueWithPointer:(void *)opWarp], @"handler": [NSValue valueWithPointer:(void *)opHandler], @"windowId": [NSValue valueWithPointer:(void *)opWindowId],
    @"keepWindow": [NSValue valueWithPointer:(void *)opKeepWindow], @"aside": [NSValue valueWithPointer:(void *)opAside], @"userWindow": [NSValue valueWithPointer:(void *)opUserWindow], @"takeWindow": [NSValue valueWithPointer:(void *)opTakeWindow], @"giveWindowBack": [NSValue valueWithPointer:(void *)opGiveWindowBack],
    @"windows": [NSValue valueWithPointer:(void *)opWindows], @"place": [NSValue valueWithPointer:(void *)opPlace], @"quit": [NSValue valueWithPointer:(void *)opQuit],
    @"menu": [NSValue valueWithPointer:(void *)opMenu], @"activate": [NSValue valueWithPointer:(void *)opActivate], @"watch": [NSValue valueWithPointer:(void *)opWatch], @"touched": [NSValue valueWithPointer:(void *)opTouched], @"scrolled": [NSValue valueWithPointer:(void *)opScrolled],
  };
  static NSSet *quick = [NSSet setWithArray:@[ @"barItems", @"rightTap", @"rightHit", @"watch", @"touched", @"scrolled", @"running", @"onScreen", @"dragState", @"quit" ]];
  NSValue *f = ops[op];
  std::unique_lock<std::mutex> hold(gLock, std::defer_lock);
  if (f && ![quick containsObject:op]) hold.lock();
  return f ? ((id (*)(NSDictionary *))f.pointerValue)(args) : nil;
}
