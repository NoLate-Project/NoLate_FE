/* global jest */

jest.mock('expo/virtual/env', () => ({ env: process.env }));

jest.mock('@react-native-async-storage/async-storage', () => (
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
));

jest.mock('expo-device', () => ({ isDevice: false }));

jest.mock('expo-secure-store', () => {
  const items = new Map();
  return {
    getItemAsync: jest.fn(async key => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => { items.set(key, value); }),
    deleteItemAsync: jest.fn(async key => { items.delete(key); }),
  };
});

jest.mock('expo-crypto', () => {
  const nodeCrypto = require('crypto');

  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    CryptoEncoding: { HEX: 'hex' },
    digestStringAsync: jest.fn(async (_algorithm, value) => (
      nodeCrypto.createHash('sha256').update(value, 'utf8').digest('hex')
    )),
    randomUUID: jest.fn(() => nodeCrypto.randomUUID()),
  };
});

jest.mock('expo-image-picker', () => ({
  UIImagePickerPreferredAssetRepresentationMode: {
    Current: 'current',
  },
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchCameraAsync: jest.fn().mockResolvedValue({ canceled: true, assets: null }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: null }),
}));

jest.mock('expo-tracking-transparency', () => ({
  PermissionStatus: {
    DENIED: 'denied',
    GRANTED: 'granted',
    UNDETERMINED: 'undetermined',
  },
  getTrackingPermissionsAsync: jest.fn().mockResolvedValue({
    canAskAgain: false,
    expires: 'never',
    granted: true,
    status: 'granted',
  }),
  requestTrackingPermissionsAsync: jest.fn().mockResolvedValue({
    canAskAgain: false,
    expires: 'never',
    granted: true,
    status: 'granted',
  }),
}));

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');
  const createGesture = () => {
    const callbacks = {};
    const config = {};
    const gesture = {
      __mockCallbacks: callbacks,
      __mockConfig: config,
    };

    [
      'enabled',
      'minDistance',
      'maxDistance',
      'activeOffsetY',
      'failOffsetX',
      'maxDuration',
      'minPointers',
      'maxPointers',
      'cancelsTouchesInView',
    ].forEach((method) => {
      gesture[method] = (value) => {
        config[method] = value;
        return gesture;
      };
    });
    gesture.withTestId = (testID) => {
      config.testID = testID;
      return gesture;
    };
    [
      'onTouchesDown',
      'onBegin',
      'onStart',
      'onUpdate',
      'onEnd',
      'onFinalize',
    ].forEach((method) => {
      gesture[method] = (callback) => {
        callbacks[method] = callback;
        return gesture;
      };
    });

    return gesture;
  };
  const createExclusiveGesture = (...gestures) => ({
    __mockComposition: 'exclusive',
    __mockGestures: gestures,
    // Preserve the existing pan-oriented test surface while also exposing
    // every child recognizer through mockGestures below.
    __mockCallbacks: gestures[0]?.__mockCallbacks,
    __mockConfig: gestures[0]?.__mockConfig,
  });
  const GestureDetector = ({ gesture, children }) => React.createElement(
    View,
    {
      testID: gesture?.__mockConfig?.testID,
      mockGestureCallbacks: gesture?.__mockCallbacks,
      mockGestureConfig: gesture?.__mockConfig,
      mockGestureComposition: gesture?.__mockComposition,
      mockGestures: gesture?.__mockGestures,
    },
    children
  );

  return {
    Gesture: {
      Pan: createGesture,
      Tap: createGesture,
      Exclusive: createExclusiveGesture,
    },
    GestureDetector,
    GestureHandlerRootView: View,
    PanGestureHandler: View,
    State: {
      UNDETERMINED: 0,
      FAILED: 1,
      BEGAN: 2,
      CANCELLED: 3,
      ACTIVE: 4,
      END: 5,
    },
  };
});

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const { View } = require('react-native');
  const ReanimatedSwipeable = React.forwardRef(({
    children,
    ...props
  }, ref) => {
    const methods = React.useMemo(() => ({
      close: jest.fn(),
      openLeft: jest.fn(),
      openRight: jest.fn(),
      reset: jest.fn(),
    }), []);
    React.useImperativeHandle(ref, () => methods, [methods]);
    return React.createElement(
      View,
      { ...props, mockSwipeableMethods: methods },
      children,
    );
  });
  ReanimatedSwipeable.displayName = 'MockReanimatedSwipeable';

  return {
    __esModule: true,
    default: ReanimatedSwipeable,
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View } = require('react-native');
  const createAnimatedComponent = (Component) => Component;
  const identity = (value) => value;
  const easingIdentity = (value) => value;
  const pendingTimingCallbacks = [];
  const pendingRunOnJSCallbacks = [];
  let deferTimingCallbacks = false;
  let deferRunOnJSCallbacks = false;
  const withTiming = jest.fn((value, _config, callback) => {
    if (callback) {
      if (deferTimingCallbacks) {
        pendingTimingCallbacks.push(callback);
      } else {
        callback(true);
      }
    }
    return value;
  });
  const runOnJS = (callback) => (...args) => {
    if (deferRunOnJSCallbacks) {
      pendingRunOnJSCallbacks.push(() => callback(...args));
      return undefined;
    }
    return callback(...args);
  };
  const runOnUI = (callback) => (...args) => callback(...args);

  return {
    __esModule: true,
    default: { View, Text: require('react-native').Text, ScrollView: require('react-native').ScrollView, createAnimatedComponent },
    createAnimatedComponent,
    cancelAnimation: jest.fn(),
    FadeIn: {
      duration: (duration) => ({ reduceMotion: (reduceMotion) => ({ duration, reduceMotion }) }),
    },
    FadeOut: {
      duration: (duration) => ({ reduceMotion: (reduceMotion) => ({ duration, reduceMotion }) }),
    },
    LinearTransition: {
      duration: (duration) => ({
        easing: (easing) => ({ reduceMotion: (reduceMotion) => ({ duration, easing, reduceMotion }) }),
      }),
    },
    Keyframe: class Keyframe {
      constructor(frames) { this.frames = frames; }
      duration(duration) {
        return { reduceMotion: (reduceMotion) => ({ frames: this.frames, duration, reduceMotion }) };
      }
    },
    FadeInDown: {
      duration: (duration) => {
        const build = (delay) => ({
          withInitialValues: (initialValues) => ({ reduceMotion: (reduceMotion) => ({ duration, initialValues, reduceMotion }) }),
          easing: (easing) => ({
            withInitialValues: (initialValues) => ({
              reduceMotion: (reduceMotion) => ({ duration, easing, initialValues, reduceMotion,
                ...(delay === undefined ? {} : { delay }) }),
            }),
          }),
        });
        return { ...build(), delay: build };
      },
    },
    Easing: {
      bezier: () => easingIdentity,
      cubic: easingIdentity,
      in: () => easingIdentity,
      inOut: () => easingIdentity,
      linear: easingIdentity,
      out: () => easingIdentity,
    },
    Extrapolation: {
      CLAMP: 'clamp',
      EXTEND: 'extend',
      IDENTITY: 'identity',
    },
    // Test animations settle immediately. Return the matching color stop.
    interpolateColor: (value, inputRange, outputRange) => {
      const index = inputRange.findIndex(input => input >= value);
      return outputRange[index === -1 ? outputRange.length - 1 : index];
    },
    interpolate: (value, inputRange, outputRange) => {
      if (value <= inputRange[0]) {
        return outputRange[0];
      }
      if (value >= inputRange[inputRange.length - 1]) {
        return outputRange[outputRange.length - 1];
      }

      const upperIndex = inputRange.findIndex((input) => input >= value);
      const lowerIndex = Math.max(0, upperIndex - 1);
      const inputSpan = inputRange[upperIndex] - inputRange[lowerIndex];
      const progress = inputSpan === 0
        ? 0
        : (value - inputRange[lowerIndex]) / inputSpan;

      return outputRange[lowerIndex]
        + (outputRange[upperIndex] - outputRange[lowerIndex]) * progress;
    },
    ReduceMotion: {
      Always: 'always',
      Never: 'never',
      System: 'system',
    },
    runOnJS,
    runOnUI,
    useAnimatedReaction: jest.fn(),
    useAnimatedProps: (factory) => {
      const props = factory();
      Object.defineProperty(props, '__mockFactory', {
        configurable: true,
        enumerable: false,
        value: factory,
      });
      return props;
    },
    useAnimatedStyle: (factory) => {
      const style = factory();
      Object.defineProperty(style, '__mockFactory', {
        configurable: true,
        enumerable: false,
        value: factory,
      });
      return style;
    },
    useReducedMotion: jest.fn(() => false),
    useSharedValue: (initialValue) => React.useRef({ value: initialValue }).current,
    withDelay: (_delay, animation) => animation,
    withRepeat: identity,
    withSpring: (value, _config, callback) => {
      callback?.(true);
      return value;
    },
    withTiming,
    __setTimingCallbacksDeferred: (deferred) => {
      deferTimingCallbacks = deferred;
    },
    __flushTimingCallbacks: (finished = true) => {
      const callbacks = pendingTimingCallbacks.splice(
        0,
        pendingTimingCallbacks.length
      );
      callbacks.forEach((callback) => callback(finished));
    },
    __resetTimingCallbacks: () => {
      deferTimingCallbacks = false;
      pendingTimingCallbacks.splice(0, pendingTimingCallbacks.length);
      deferRunOnJSCallbacks = false;
      pendingRunOnJSCallbacks.splice(0, pendingRunOnJSCallbacks.length);
    },
    __getPendingTimingCallbackCount: () => pendingTimingCallbacks.length,
    __setRunOnJSCallbacksDeferred: (deferred) => {
      deferRunOnJSCallbacks = deferred;
    },
    __flushRunOnJSCallbacks: () => {
      const callbacks = pendingRunOnJSCallbacks.splice(
        0,
        pendingRunOnJSCallbacks.length
      );
      callbacks.forEach((callback) => callback());
    },
    __getPendingRunOnJSCallbackCount: () => pendingRunOnJSCallbacks.length,
  };
});
