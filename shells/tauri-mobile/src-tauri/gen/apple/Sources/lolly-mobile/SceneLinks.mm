// SPDX-License-Identifier: MPL-2.0
// Tao 0.37.1 forwards scene:openURLContexts: while running, but drops the
// first scene's connection URL contexts. Keep the original scene setup and
// deliver that first batch through Tao's existing URL handler after setup.
// Revisit this adapter when Tao forwards initial connection URLs itself.

#import <UIKit/UIKit.h>
#import <objc/message.h>
#import <objc/runtime.h>

using SceneConnect = void (*)(id, SEL, UIScene *, UISceneSession *, UISceneConnectionOptions *);
using SceneOpen = void (*)(id, SEL, UIScene *, NSSet<UIOpenURLContext *> *);

static SceneConnect originalConnect = nullptr;
static BOOL initialConnection = YES;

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
