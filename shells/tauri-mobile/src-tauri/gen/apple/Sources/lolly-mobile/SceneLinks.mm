// SPDX-License-Identifier: MPL-2.0
// Tao 0.37.1 forwards scene:openURLContexts: while running, but drops the
// first scene's connection URL contexts. Keep the original scene setup and
// deliver that first batch through Tao's existing URL handler after setup.
// Revisit this adapter when Tao forwards initial connection URLs itself.

#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <objc/message.h>
#import <objc/runtime.h>

extern "C" void lolly_ios_attach_os_ai_config(void *configPtr);
extern "C" void lolly_ios_attach_os_ai_webview(void *webViewPtr);
extern "C" void lolly_ios_attach_output_webview(void *webViewPtr);

using SceneConnect = void (*)(id, SEL, UIScene *, UISceneSession *, UISceneConnectionOptions *);
using SceneOpen = void (*)(id, SEL, UIScene *, NSSet<UIOpenURLContext *> *);
using WebViewInit = WKWebView *(*)(id, SEL, CGRect, WKWebViewConfiguration *);

static SceneConnect originalConnect = nullptr;
static WebViewInit originalWebViewInit = nullptr;
static BOOL initialConnection = YES;

static WKWebView *lollyInitWebView(id self, SEL selector, CGRect frame,
                                   WKWebViewConfiguration *configuration) {
  if (configuration) {
    lolly_ios_attach_os_ai_config((__bridge void *)configuration);
  }
  WKWebView *wv = originalWebViewInit(self, selector, frame, configuration);
  if (wv) {
    lolly_ios_attach_os_ai_webview((__bridge void *)wv);
    if (configuration.websiteDataStore.isPersistent) {
      lolly_ios_attach_output_webview((__bridge void *)wv);
    }
  }
  return wv;
}

static void lollyConnectScene(id delegate, SEL selector, UIScene *scene,
                              UISceneSession *session, UISceneConnectionOptions *options) {
  const BOOL first = initialConnection;
  initialConnection = NO;
  originalConnect(delegate, selector, scene, session, options);

  NSSet<UIOpenURLContext *> *contexts = options.URLContexts;
  if (!first || contexts.count == 0) return;
  SEL open = @selector(scene:openURLContexts:);
  if ([delegate respondsToSelector:open]) {
    ((SceneOpen)objc_msgSend)(delegate, open, scene, contexts);
  }
}

__attribute__((constructor))
static void lollySceneLinksInit(void) {
  Method wvInit = class_getInstanceMethod([WKWebView class], @selector(initWithFrame:configuration:));
  if (wvInit && !originalWebViewInit) {
    originalWebViewInit = (WebViewInit)method_setImplementation(wvInit, (IMP)lollyInitWebView);
  }
  [NSNotificationCenter.defaultCenter
      addObserverForName:UIApplicationDidFinishLaunchingNotification
                  object:nil
                   queue:NSOperationQueue.mainQueue
              usingBlock:^(__unused NSNotification *note) {
    Class sceneClass = NSClassFromString(@"TaoSceneDelegate");
    Method connect = class_getInstanceMethod(sceneClass, @selector(scene:willConnectToSession:options:));
    if (!connect || originalConnect) return;
    originalConnect = (SceneConnect)method_setImplementation(connect, (IMP)lollyConnectScene);
  }];
}
