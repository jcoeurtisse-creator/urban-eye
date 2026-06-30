import {Image, Pressable, StyleSheet, View, TouchableOpacity} from 'react-native';
import React from 'react';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';

interface SecondTypeProps {
  onReportPress?: () => void;
}

const SecondType = ({ onReportPress }: SecondTypeProps) => {
  const router = useRouter();
  const firstValue = useSharedValue(30);
  const firstWidth = useSharedValue(60);
  const isOpen = useSharedValue(false);
  const opacity = useSharedValue(0);
  const progress = useDerivedValue(() =>
    isOpen.value ? withTiming(1) : withTiming(0),
  );

  const handlePress = () => {
    const config = {
      easing: Easing.bezier(0.68, -0.6, 0.32, 1.6),
      duration: 500,
    };
    if (isOpen.value) {
      firstWidth.value = withTiming(60, {duration: 100}, finish => {
        if (finish) {
          firstValue.value = withTiming(30, config);
        }
      });
      opacity.value = withTiming(0, {duration: 100});
    } else {
      firstValue.value = withDelay(50, withSpring(130));
      firstWidth.value = withDelay(300, withSpring(180));
      opacity.value = withDelay(300, withSpring(1));
    }
    isOpen.value = !isOpen.value;
  };

  const handleSubPress = () => {
    handlePress(); // close FAB
    if (onReportPress) {
      onReportPress();
    } else {
      router.push('/(tabs)/report');
    }
  };

  const opacityText = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  const firstWidthStyle = useAnimatedStyle(() => {
    return {
      width: firstWidth.value,
    };
  });

  const firstIcon = useAnimatedStyle(() => {
    const scale = interpolate(
      firstValue.value,
      [30, 130],
      [0, 1],
      Extrapolation.CLAMP,
    );

    return {
      bottom: firstValue.value,
      transform: [{scale: scale}],
    };
  });

  const plusIcon = useAnimatedStyle(() => {
    return {
      transform: [{rotate: `${progress.value * 45}deg`}],
    };
  });

  return (
    <View style={styles.container} pointerEvents="box-none">
      <Animated.View
        style={[styles.contentContainer, firstIcon, firstWidthStyle]}>
        <Pressable style={styles.subButtonPressable} onPress={handleSubPress}>
          <View style={styles.iconContainer}>
            <Image
              source={require('../assets/PenIcon.png')}
              style={styles.icon}
            />
          </View>
          <Animated.Text style={[styles.text, opacityText]} numberOfLines={1}>
            Signaler
          </Animated.Text>
        </Pressable>
      </Animated.View>
      <Pressable
        style={styles.contentContainer}
        onPress={handlePress}>
        <Animated.View style={[styles.iconContainer, plusIcon]}>
          <Image
            source={require('../assets/PlusIcon.png')}
            style={styles.icon}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
};

export default SecondType;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    top: 0,
    left: 0,
    zIndex: 100,
  },
  contentContainer: {
    backgroundColor: '#2e7d32', // Use the app's green theme
    position: 'absolute',
    bottom: 40,
    right: 24,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  subButtonPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  iconContainer: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    width: 26,
    height: 26,
    tintColor: 'white', // Ensure icon is visible
  },
  text: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 4,
  },
});
