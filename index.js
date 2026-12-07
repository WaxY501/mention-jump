(function () {
  // "mention" = jump to your latest mention, falls back to bottom
  // "bottom"  = always jump to newest message (best for pokemon spawns)
  const MODE = "bottom";

  const { metro, patcher, ui } = vendetta;
  const { findByProps, findByStoreName, findByName } = metro;
  const { React, ReactNative: RN } = metro.common;
  const h = React.createElement;

  const SelectedChannelStore = findByStoreName("SelectedChannelStore");
  const MessageStore = findByStoreName("MessageStore");
  const MessageActions = findByProps("jumpToMessage") || {};
  const PresentActions = findByProps("jumpToPresent") || {};

  function focusInput() {
    // Verify on your build: one of these should exist
    const mod = findByProps("focusInput") || findByProps("focusChatInput");
    try {
      if (mod?.focusInput) return mod.focusInput();
      if (mod?.focusChatInput) return mod.focusChatInput();
      RN.TextInput.State.currentlyFocusedInput?.()?.focus?.();
    } catch (e) {
      console.log("[QuickJump] focus failed", e);
    }
  }

  function jump() {
    try {
      const channelId = SelectedChannelStore.getChannelId();
      if (!channelId) return;

      let target;
      if (MODE === "mention") {
        const msgs = MessageStore.getMessages(channelId)?.toArray?.() ?? [];
        target = [...msgs].reverse().find((m) => m.mentioned);
      }

      if (target && MessageActions.jumpToMessage) {
        MessageActions.jumpToMessage({
          channelId,
          messageId: target.id,
          flash: true,
          jumpType: "ANIMATED",
        });
      } else {
        (PresentActions.jumpToPresent || MessageActions.jumpToPresent)?.(channelId, 50);
      }
      setTimeout(focusInput, 150);
    } catch (e) {
      console.log("[QuickJump] jump failed", e);
    }
  }

  function JumpButton() {
    const pos = React.useRef(new RN.Animated.ValueXY({ x: 12, y: 300 })).current;
    const pan = React.useRef(
      RN.PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          pos.setOffset({ x: pos.x._value, y: pos.y._value });
          pos.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: RN.Animated.event([null, { dx: pos.x, dy: pos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: () => pos.flattenOffset(),
      })
    ).current;

    return h(
      RN.Animated.View,
      {
        ...pan.panHandlers,
        style: {
          position: "absolute",
          left: 0,
          top: 0,
          zIndex: 999,
          transform: pos.getTranslateTransform(),
        },
      },
      h(
        RN.Pressable,
        {
          onPress: jump,
          style: {
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: "#5865F2",
            alignItems: "center",
            justifyContent: "center",
            opacity: 0.9,
            elevation: 6,
          },
        },
        h(RN.Text, { style: { fontSize: 22 } }, "⚡")
      )
    );
  }

  const unpatches = [];

  return {
    onLoad() {
      // Verify on your build: this is the chat message-list wrapper we attach the button to
      const Wrapper = findByName("MessagesWrapperConnected", false);
      if (!Wrapper) {
        console.log("[QuickJump] wrapper not found");
        return;
      }
      unpatches.push(
        patcher.after("default", Wrapper, (_, ret) =>
          h(React.Fragment, null, ret, h(JumpButton))
        )
      );
    },
    onUnload() {
      unpatches.forEach((u) => u());
    },
  };
})();
