import React from 'react';
import { Modal, StyleSheet, TouchableWithoutFeedback, View, useWindowDimensions } from 'react-native';
import AuthedImage from '@components/AuthedImage';
import useCircleTheme from '@hooks/useCircleTheme';

interface Props {
  image: string;
  onClose: () => void;
}

/**
 * Full-screen look at an evidence screenshot — zena opens the image in a new
 * tab. Tapping anywhere dismisses it (no close button, per the dialog rule).
 */
function ImagePreview({ image, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const theme = useCircleTheme();
  const c = theme.circle;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { backgroundColor: theme.common.overlayDark }]}>
          <AuthedImage
            data={image}
            style={{ width: width - 32, height: height * 0.8 }}
            resizeMode="contain"
            loaderColor={c.loader}
          />
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

export default ImagePreview;
